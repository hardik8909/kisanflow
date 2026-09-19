// -----------------------------------------------------------------------------
// Official CentreDetail — the operations board for a single procurement centre.
// Shows the full queue (booked → waiting → processing → completed) with
// action buttons so an official can move a farmer through each stage. Every
// action calls the real backend and invalidates the relevant caches.
// -----------------------------------------------------------------------------

import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Clock4,
  Eye,
  SkipForward,
  Sprout,
  Trash2,
  Users,
} from 'lucide-react';
import { useOfficialQueue, useCheckIn, useStartProcessing, useComplete, useNoShow } from '../../lib/hooks';
import { useToast } from '../../components/toast';
import { ApiError } from '../../lib/api';
import {
  CentreStatusBadge,
  ErrorState,
  LiveDot,
  LoadingBlock,
  Token,
  cn,
} from '../../components/ui';
import { AnimatedNumber } from '../../components/AnimatedNumber';
import { CROP_MSP } from '../../lib/constants';
import { formatQuintals, formatRupees, formatWait } from '../../lib/format';
import type { OfficialQueueBoard, OfficialQueueRow } from '../../lib/types';

// ── Counter strip ──────────────────────────────────────────────────────────────

function CounterStrip({ board }: { board: OfficialQueueBoard }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {board.counters.map((c) => (
        <div key={c.counter} className="kf-panel overflow-hidden">
          <div className="flex items-center justify-between bg-forest-600 px-4 py-1.5 text-xs font-semibold text-white">
            <span>Counter {c.counter}</span>
            {c.token ? <LiveDot label="" className="text-white" /> : <span className="text-forest-200">Idle</span>}
          </div>
          <div className="p-4">
            {c.token ? (
              <div className="text-center">
                <Token value={c.token} />
                <div className="mt-1 truncate text-sm font-medium text-ink">{c.name}</div>
                <div className="text-xs text-ink-muted">{c.crop}</div>
              </div>
            ) : (
              <div className="text-center text-sm text-ink-muted">No token assigned</div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Single row with action button ──────────────────────────────────────────────

function QueueRow({
  row,
  actionLabel,
  actionIcon: ActionIcon,
  onAction,
  loading,
  variant,
}: {
  row: OfficialQueueRow;
  actionLabel: string;
  actionIcon: typeof CheckCircle2;
  onAction: (bookingId: string) => void;
  loading: boolean;
  variant: 'primary' | 'warn' | 'danger';
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
      <Token value={row.token} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-ink">{row.name}</div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-ink-muted">
          <span>{row.village}</span>
          <span className="inline-flex items-center gap-1">
            <Sprout className="h-3 w-3" /> {row.crop} · {formatQuintals(row.quantity)}
          </span>
          {row.estimatedWaitMin != null ? (
            <span className="inline-flex items-center gap-1">
              <Clock4 className="h-3 w-3" /> ~{formatWait(row.estimatedWaitMin)}
            </span>
          ) : null}
        </div>
      </div>
      <button
        onClick={() => onAction(row.bookingId)}
        disabled={loading}
        className={cn(
          'kf-btn kf-btn-sm shrink-0',
          variant === 'primary' && 'kf-btn-primary',
          variant === 'warn' && 'kf-btn-accent',
          variant === 'danger' && 'kf-btn-danger',
          loading && 'pointer-events-none opacity-60',
        )}
      >
        <ActionIcon className="h-3.5 w-3.5" /> {loading ? 'Working…' : actionLabel}
      </button>
    </div>
  );
}

// ── Section with count ─────────────────────────────────────────────────────────

function QueueSection({
  title,
  icon: Icon,
  count,
  rows,
  actionLabel,
  actionIcon,
  onAction,
  loadingId,
  variant,
}: {
  title: string;
  icon: typeof Users;
  count: number;
  rows: OfficialQueueRow[];
  actionLabel: string;
  actionIcon: typeof CheckCircle2;
  onAction: (bookingId: string) => void;
  loadingId: string | null;
  variant: 'primary' | 'warn' | 'danger';
}) {
  return (
    <section>
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-ink-muted">
        <Icon className="h-4 w-4" /> {title} · {count}
      </h3>
      {rows.length ? (
        <div className="kf-panel divide-y divide-line overflow-hidden">
          {rows.map((r) => (
            <QueueRow
              key={r.bookingId}
              row={r}
              actionLabel={actionLabel}
              actionIcon={actionIcon}
              onAction={onAction}
              loading={loadingId === r.bookingId}
              variant={variant}
            />
          ))}
        </div>
      ) : (
        <div className="kf-card p-5 text-center text-sm text-ink-muted">Nobody in this section.</div>
      )}
    </section>
  );
}

// ── Recently completed ─────────────────────────────────────────────────────────

function CompletedSection({ rows }: { rows: OfficialQueueRow[] }) {
  if (!rows.length) return null;
  return (
    <section>
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-ink-muted">
        <CheckCircle2 className="h-4 w-4" /> Recently completed · {rows.length}
      </h3>
      <div className="kf-card divide-y divide-line overflow-hidden">
        {rows.map((r) => (
          <div key={r.bookingId} className="flex items-center justify-between gap-3 px-4 py-2.5">
            <div className="flex items-center gap-2.5">
              <Token value={r.token} className="opacity-70" />
              <span className="truncate text-sm text-ink-soft">{r.name}</span>
            </div>
            <span className="shrink-0 text-xs font-mono text-ink-faint">
              {r.quantity > 0 ? formatRupees(Math.round((CROP_MSP[r.crop as keyof typeof CROP_MSP] ?? 2000) * r.quantity * 0.98)) : '—'}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function OfficialCentreDetail() {
  const { centreId } = useParams();
  const { push } = useToast();
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const { data: board, isLoading, isError, refetch } = useOfficialQueue(centreId);

  const checkIn = useCheckIn();
  const startProcessing = useStartProcessing();
  const complete = useComplete();
  const noShow = useNoShow();

  async function handleAction(action: typeof checkIn, bookingId: string, label: string) {
    setLoadingId(bookingId);
    try {
      await action.mutateAsync({ bookingId });
      push({ tone: 'success', title: label, message: 'Queue updated.' });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Action failed';
      push({ tone: 'error', title: 'Failed', message: msg });
    } finally {
      setLoadingId(null);
    }
  }

  if (isError) return <ErrorState message="Could not load this centre's board." onRetry={() => refetch()} />;
  if (isLoading || !board) return <LoadingBlock label="Loading operations board…" />;

  const c = board.centre;

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link to="/official/centres" className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-forest-700">
        <ArrowLeft className="h-4 w-4" /> All centres
      </Link>

      {/* Header */}
      <div className="kf-panel p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight text-forest-900">{c.name}</h1>
              <CentreStatusBadge status={c.status} />
            </div>
            <div className="mt-1 text-sm text-ink-muted">
              {c.code} · {c.district} · {c.activeCounters}/{c.totalCounters} counters open
            </div>
          </div>
          <div className="flex items-center gap-5 text-center">
            <div>
              <AnimatedNumber value={c.queueLength} className="font-mono text-xl font-semibold text-ink" />
              <div className="text-xs text-ink-muted">in queue</div>
            </div>
            <div>
              <div className="font-mono text-xl font-semibold text-ink">{c.isOpen ? formatWait(c.estimatedWaitMin) : '—'}</div>
              <div className="text-xs text-ink-muted">est. wait</div>
            </div>
            <div>
              <AnimatedNumber value={c.completedToday} className="font-mono text-xl font-semibold text-forest-600" />
              <div className="text-xs text-ink-muted">completed</div>
            </div>
          </div>
        </div>
      </div>

      {/* Counters */}
      <CounterStrip board={board} />

      {/* Action legend */}
      <div className="flex flex-wrap gap-4 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-full bg-forest-500" /> Check in moves booked → waiting</span>
        <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-full bg-wheat-500" /> Start moves waiting → processing</span>
        <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-full bg-forest-600" /> Complete finishes and releases payment</span>
      </div>

      {/* Booked → Check in */}
      <QueueSection
        title="Booked (awaiting check-in)"
        icon={Eye}
        count={board.booked.length}
        rows={board.booked}
        actionLabel="Check in"
        actionIcon={CheckCircle2}
        onAction={(id) => handleAction(checkIn, id, 'Farmer checked in')}
        loadingId={loadingId}
        variant="primary"
      />

      {/* Waiting → Start processing */}
      <QueueSection
        title="Waiting (in queue)"
        icon={Users}
        count={board.waiting.length}
        rows={board.waiting}
        actionLabel="Start"
        actionIcon={ChevronRight}
        onAction={(id) => handleAction(startProcessing, id, 'Processing started')}
        loadingId={loadingId}
        variant="warn"
      />

      {/* Processing → Complete or No-show */}
      {board.processing.length ? (
        <section>
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-ink-muted">
            <Sprout className="h-4 w-4" /> Processing · {board.processing.length}
          </h3>
          <div className="kf-panel divide-y divide-line overflow-hidden">
            {board.processing.map((r) => (
              <div key={r.bookingId} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                <Token value={r.token} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-ink">{r.name}</div>
                  <div className="text-xs text-ink-muted">
                    Counter {r.counter ?? '—'} · {r.crop} · {formatQuintals(r.quantity)}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleAction(complete, r.bookingId, 'Procurement completed')}
                    disabled={loadingId === r.bookingId}
                    className="kf-btn kf-btn-sm kf-btn-primary"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> {loadingId === r.bookingId ? 'Working…' : 'Complete'}
                  </button>
                  <button
                    onClick={() => handleAction(noShow, r.bookingId, 'Marked no-show')}
                    disabled={loadingId === r.bookingId}
                    className="kf-btn kf-btn-sm kf-btn-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Booked / waiting no-show */}
      {(board.booked.length || board.waiting.length) ? (
        <section>
          <h3 className="mb-2 text-sm font-semibold text-ink-muted">Mark no-show</h3>
          <p className="mb-3 text-xs text-ink-muted">
            No-shows free up a slot. Available for booked or waiting farmers who did not arrive.
          </p>
          <div className="flex flex-wrap gap-2">
            {[...board.booked, ...board.waiting].map((r) => (
              <button
                key={r.bookingId}
                onClick={() => handleAction(noShow, r.bookingId, `${r.token} marked no-show`)}
                disabled={loadingId === r.bookingId}
                className="kf-btn kf-btn-sm kf-btn-ghost border border-line-strong text-xs"
              >
                <SkipForward className="h-3 w-3" /> {r.token}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {/* Completed */}
      <CompletedSection rows={board.recentlyCompleted} />
    </div>
  );
}
