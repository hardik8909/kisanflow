// -----------------------------------------------------------------------------
// My status — the farmer's live view of a booking: the token, where they stand
// in line right now, and the full procurement journey from registration to
// money in the bank. `/app/status` shows the active booking plus a switcher for
// past ones; `/app/status/:bookingId` deep-links to a specific booking. Every
// number here is driven by the backend and updates over the realtime stream.
// -----------------------------------------------------------------------------

import { Link, useParams } from 'react-router-dom';
import {
  BadgeCheck,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  Clock4,
  IndianRupee,
  Loader2,
  MapPin,
  Ticket,
  Users,
} from 'lucide-react';
import { useFarmerSession } from '../../lib/session';
import { useBookingStatus, useFarmerStatus } from '../../lib/hooks';
import {
  EmptyState,
  ErrorState,
  LoadingBlock,
  QueueStatusBadge,
  Token,
  cn,
} from '../../components/ui';
import { AnimatedNumber } from '../../components/AnimatedNumber';
import { CROP_MSP, STAGE_HINT } from '../../lib/constants';
import { formatDate, formatRupees, formatSlotRange, formatTime, formatWait, formatQuintals } from '../../lib/format';
import type { BookingStatusView, BookingSummary, StageView } from '../../lib/types';

// ── Live position ─────────────────────────────────────────────────────────────

function LivePanel({ b }: { b: BookingStatusView }) {
  const live = b.live;
  if (b.status === 'completed') {
    return (
      <div className="flex items-center gap-3 rounded-card bg-forest-600 p-4 text-white">
        <BadgeCheck className="h-6 w-6 text-wheat-200" />
        <div>
          <div className="font-semibold">Procurement complete</div>
          <div className="text-sm text-forest-50/85">Your grain has been procured and payment released.</div>
        </div>
      </div>
    );
  }
  if (b.status === 'no_show') {
    return (
      <div className="rounded-card border border-line-strong bg-paper p-4 text-sm text-ink-muted">
        This booking was marked a no-show. You can book a fresh slot any time.
      </div>
    );
  }
  if (!live) {
    return (
      <div className="rounded-card border border-line bg-white p-4 text-sm text-ink-muted">
        Your slot is booked. The live queue opens when the centre starts calling your slot.
      </div>
    );
  }
  const atCounter = b.status === 'processing';
  return (
    <div className="kf-panel overflow-hidden">
      <div className="grid grid-cols-3 gap-px bg-line">
        <LiveCell
          label={atCounter ? 'At counter' : 'Your place'}
          value={
            atCounter && live.counter ? (
              <span className="font-mono text-3xl font-bold text-forest-700">#{live.counter}</span>
            ) : (
              <AnimatedNumber value={live.position} className="font-mono text-3xl font-bold text-forest-700" />
            )
          }
        />
        <LiveCell
          label="Farmers ahead"
          value={<AnimatedNumber value={live.peopleAhead} className="font-mono text-3xl font-bold text-ink" />}
        />
        <LiveCell
          label="Est. wait"
          value={<span className="font-mono text-3xl font-bold text-ink">{formatWait(live.estimatedWaitMin)}</span>}
        />
      </div>
      {live.nowServingToken ? (
        <div className="flex items-center justify-center gap-2 border-t border-line bg-white py-2.5 text-sm text-ink-muted">
          Now serving <Token value={live.nowServingToken} /> at this centre
        </div>
      ) : null}
    </div>
  );
}

function LiveCell({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="bg-white px-3 py-4 text-center">
      <div className="text-xs font-medium uppercase tracking-wide text-ink-muted">{label}</div>
      <div className="mt-1.5">{value}</div>
    </div>
  );
}

// ── Timeline ──────────────────────────────────────────────────────────────────

function Timeline({ stages }: { stages: StageView[] }) {
  return (
    <ol className="relative">
      {stages.map((stage, i) => {
        const last = i === stages.length - 1;
        const done = stage.status === 'completed';
        const active = stage.status === 'active';
        return (
          <li key={stage.stage} className="relative flex gap-4 pb-6 last:pb-0">
            {/* connector line */}
            {!last ? (
              <span
                className={cn('absolute left-[13px] top-7 h-full w-0.5', done ? 'bg-forest-400' : 'bg-line')}
                aria-hidden
              />
            ) : null}
            {/* node */}
            <span
              className={cn(
                'relative z-10 mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
                done ? 'bg-forest-600 text-white' : active ? 'bg-wheat-500 text-forest-900' : 'bg-line text-ink-faint',
              )}
            >
              {done ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : active ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <span className="h-2 w-2 rounded-full bg-current" />
              )}
            </span>
            {/* body */}
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={cn('text-sm font-semibold', active ? 'text-forest-800' : done ? 'text-ink' : 'text-ink-muted')}>
                  {stage.label}
                </span>
                {stage.at ? <span className="font-mono text-xs text-ink-muted">{formatTime(stage.at)}</span> : null}
              </div>
              <p className="mt-0.5 text-sm text-ink-muted">{stage.note ?? STAGE_HINT[stage.stage]}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// ── Booking detail ─────────────────────────────────────────────────────────────

function BookingDetail({ b }: { b: BookingStatusView }) {
  const paid = b.status === 'completed';
  const value = CROP_MSP[b.crop as keyof typeof CROP_MSP] ? CROP_MSP[b.crop as keyof typeof CROP_MSP] * b.quantity : 0;

  return (
    <div className="space-y-6">
      {/* Token header */}
      <div className="kf-panel overflow-hidden">
        <div className="flex flex-col gap-4 bg-forest-800 p-5 text-forest-50 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="rounded-card bg-white/10 p-3">
              <Ticket className="h-7 w-7 text-wheat-200" />
            </div>
            <div>
              <div className="text-xs font-medium uppercase tracking-wide text-forest-100/70">Token</div>
              <div className="font-mono text-4xl font-bold tracking-tight text-white">{b.token}</div>
            </div>
          </div>
          <div className="space-y-1 text-sm sm:text-right">
            <QueueStatusBadge status={b.status} />
            <div className="flex items-center gap-1.5 text-forest-100/85 sm:justify-end">
              <Building2 className="h-3.5 w-3.5" /> {b.centre.name}
            </div>
            <div className="flex items-center gap-1.5 text-forest-100/70 sm:justify-end">
              <CalendarClock className="h-3.5 w-3.5" /> {formatDate(b.date)} · {formatSlotRange(b.startTime, b.endTime)}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 px-5 py-3 text-sm text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5" /> {b.centre.district}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5" /> {b.centre.activeCounters} counters open
          </span>
          <span>{formatQuintals(b.quantity)} of {b.crop}</span>
        </div>
      </div>

      {/* Live position */}
      <LivePanel b={b} />

      {/* Payment summary (once completed) */}
      {paid && value > 0 ? (
        <div className="flex items-center justify-between rounded-card border border-forest-200 bg-forest-50 p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-card bg-forest-600 p-2.5 text-white">
              <IndianRupee className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-forest-900">Payment released</div>
              <div className="text-xs text-forest-700/80">
                {formatQuintals(b.quantity)} of {b.crop} at MSP — illustrative demo figure
              </div>
            </div>
          </div>
          <div className="font-mono text-2xl font-bold text-forest-800">{formatRupees(value)}</div>
        </div>
      ) : null}

      {/* Timeline */}
      <div className="kf-card p-5">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-ink">
          <Clock4 className="h-4 w-4 text-forest-500" /> Procurement journey
        </h2>
        <Timeline stages={b.timeline} />
      </div>
    </div>
  );
}

// ── Booking switcher (list) ─────────────────────────────────────────────────────

function BookingCard({ b, active }: { b: BookingSummary; active: boolean }) {
  return (
    <Link
      to={`/app/status/${b.bookingId}`}
      className={cn(
        'flex items-center justify-between gap-3 rounded-card border p-4 transition-colors',
        active ? 'border-forest-600 bg-forest-50' : 'border-line bg-white hover:border-forest-300',
      )}
    >
      <div className="flex items-center gap-3">
        <Token value={b.token} />
        <div>
          <div className="text-sm font-semibold text-ink">{b.centreName}</div>
          <div className="text-xs text-ink-muted">
            {formatDate(b.date)} · {formatQuintals(b.quantity)} of {b.crop}
          </div>
        </div>
      </div>
      <QueueStatusBadge status={b.status} />
    </Link>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function FarmerStatus() {
  const { bookingId } = useParams();
  const { farmer } = useFarmerSession();
  const { data: farmerStatus, isLoading: listLoading } = useFarmerStatus(farmer?.id);

  // When a specific booking is requested, load it directly; otherwise use the current one.
  const { data: specific, isLoading: specificLoading, isError, refetch } = useBookingStatus(bookingId);

  if (!farmer) return null;

  const detail = bookingId ? specific : farmerStatus?.current ?? null;
  const detailLoading = bookingId ? specificLoading : listLoading;
  const bookings = farmerStatus?.bookings ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-forest-900">
            {bookingId ? 'Booking status' : 'My status'}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">Live position and your procurement journey.</p>
        </div>
        {bookingId ? (
          <Link to="/app/status" className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-forest-700">
            <ChevronLeft className="h-4 w-4" /> All bookings
          </Link>
        ) : null}
      </div>

      {isError && bookingId ? (
        <ErrorState message="We couldn't load that booking." onRetry={() => refetch()} />
      ) : detailLoading ? (
        <LoadingBlock label="Loading your status…" />
      ) : detail ? (
        <BookingDetail b={detail} />
      ) : (
        <EmptyState
          title="No active booking"
          description="Book a slot to get a token and start tracking your procurement."
          icon={<Ticket className="h-8 w-8" />}
          action={
            <Link to="/app/centres" className="kf-btn-primary">
              Find a centre
            </Link>
          }
        />
      )}

      {/* Other bookings switcher (only on the summary view) */}
      {!bookingId && bookings.length > 1 ? (
        <div>
          <h2 className="mb-3 text-sm font-semibold text-ink-soft">Your bookings</h2>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {bookings.map((b) => (
              <BookingCard key={b.bookingId} b={b} active={b.bookingId === detail?.bookingId} />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
