// -----------------------------------------------------------------------------
// Live board — a public, glance-friendly display for a single centre, the kind of
// screen you'd project at the mandi gate. Big now-serving tokens per counter, the
// waiting line in slot order, and a strip of recently completed tokens. No login,
// no controls — just the live state, refreshing over the realtime stream.
// -----------------------------------------------------------------------------

import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock4, Users } from 'lucide-react';
import { PublicShell } from '../components/layout/FarmerLayout';
import { useLiveQueue } from '../lib/hooks';
import {
  CentreStatusBadge,
  ErrorState,
  LiveDot,
  LoadingBlock,
  Token,
  cn,
} from '../components/ui';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { formatClock, formatRelative, formatWaitShort, formatTime } from '../lib/format';

export default function LiveBoard() {
  const { centreId } = useParams();
  const { data, isLoading, isError, refetch } = useLiveQueue(centreId);

  return (
    <PublicShell>
      <div className="mb-4">
        <Link to="/" className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-forest-700">
          <ArrowLeft className="h-4 w-4" /> All centres
        </Link>
      </div>

      {isError ? (
        <ErrorState message="We couldn't load this board." onRetry={() => refetch()} />
      ) : isLoading || !data ? (
        <LoadingBlock label="Loading live board…" />
      ) : (
        <div className="space-y-6">
          {/* Header */}
          <div className="kf-panel flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold tracking-tight text-forest-900">{data.centre.name}</h1>
                <CentreStatusBadge status={data.centre.status} />
              </div>
              <p className="mt-1 text-sm text-ink-muted">
                {data.centre.district} · {data.centre.code} · updated {formatRelative(data.updatedAt)}
              </p>
            </div>
            <div className="flex items-center gap-5">
              <HeaderStat label="In queue" value={<AnimatedNumber value={data.centre.queueLength} />} />
              <HeaderStat label="Wait" value={data.centre.isOpen ? formatWaitShort(data.centre.estimatedWaitMin) : '—'} />
              <HeaderStat label="Counters" value={`${data.centre.activeCounters}/${data.centre.totalCounters}`} />
              <LiveDot />
            </div>
          </div>

          {/* Now serving */}
          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">Now serving</h2>
            {data.nowServing.length ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {data.nowServing.map((s, i) => (
                  <div key={`${s.counter}-${s.token}`} className="kf-panel overflow-hidden">
                    <div className="flex items-center justify-between bg-forest-600 px-4 py-1.5 text-xs font-semibold text-white">
                      <span>Counter {s.counter ?? i + 1}</span>
                      <span className="kf-live-dot bg-white/90" />
                    </div>
                    <div className="p-4 text-center">
                      <div className="font-mono text-4xl font-bold tracking-tight text-forest-800">{s.token}</div>
                      <div className="mt-1 truncate text-sm text-ink-soft">{s.name}</div>
                      <div className="text-xs text-ink-muted">{s.crop}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="kf-card p-6 text-center text-sm text-ink-muted">
                {data.centre.isOpen ? 'No token being served at the moment.' : 'This centre is currently closed.'}
              </div>
            )}
          </section>

          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            {/* Waiting */}
            <section>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-ink-muted">
                <Users className="h-4 w-4" /> Waiting · {data.waiting.length}
              </h2>
              {data.waiting.length ? (
                <div className="kf-panel divide-y divide-line overflow-hidden">
                  {data.waiting.map((w) => (
                    <div key={w.token} className="flex items-center gap-3 px-4 py-3">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-paper font-mono text-xs font-semibold text-ink-muted">
                        {w.position}
                      </span>
                      <Token value={w.token} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-ink">{w.name}</div>
                        <div className="text-xs text-ink-muted">
                          {w.crop} · slot {formatClock(w.slotStart)}
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono text-xs text-forest-700">
                        <Clock4 className="h-3.5 w-3.5" /> {formatWaitShort(w.estimatedWaitMin)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="kf-card p-6 text-center text-sm text-ink-muted">No one waiting right now.</div>
              )}
            </section>

            {/* Recently completed */}
            <section>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-ink-muted">
                <CheckCircle2 className="h-4 w-4" /> Recently completed
              </h2>
              {data.recentlyCompleted.length ? (
                <div className="kf-card divide-y divide-line overflow-hidden">
                  {data.recentlyCompleted.map((c) => (
                    <div key={c.token} className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <Token value={c.token} className="opacity-70" />
                        <span className="truncate text-sm text-ink-soft">{c.name}</span>
                      </div>
                      <span className="shrink-0 text-xs text-ink-faint">{formatTime(c.completedAt)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="kf-card p-6 text-center text-sm text-ink-muted">Nothing completed yet today.</div>
              )}
            </section>
          </div>
        </div>
      )}
    </PublicShell>
  );
}

function HeaderStat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="text-center">
      <div className="font-mono text-xl font-semibold text-forest-800">{value}</div>
      <div className="text-xs text-ink-muted">{label}</div>
    </div>
  );
}
