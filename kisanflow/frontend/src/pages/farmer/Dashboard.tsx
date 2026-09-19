// -----------------------------------------------------------------------------
// Farmer Dashboard — the home screen. It answers the two questions a farmer
// actually has: "where does my grain stand right now?" and "if I haven't booked
// yet, where should I go?" A live tracker for the active booking sits up top;
// below it, a personalised centre recommendation (explained in plain language)
// and the live board of nearby centres.
// -----------------------------------------------------------------------------

import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarPlus,
  Clock4,
  MapPin,
  Sprout,
  Ticket,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useFarmerSession } from '../../lib/session';
import { useFarmerStatus, useRecommendations } from '../../lib/hooks';
import { LiveCentreBoard } from '../../components/LiveCentreBoard';
import {
  CentreStatusBadge,
  LoadingBlock,
  ProgressBar,
  QueueStatusBadge,
  SectionHeader,
  Token,
  cn,
} from '../../components/ui';
import { AnimatedNumber } from '../../components/AnimatedNumber';
import { formatKm, formatSlotRange, formatWait, formatDate, formatQuintals } from '../../lib/format';
import { CROP_MSP } from '../../lib/constants';
import { formatRupees } from '../../lib/format';
import type { BookingStatusView, CentreRecommendation } from '../../lib/types';

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

// ── Active booking tracker ──────────────────────────────────────────────────

function ActiveTracker({ b }: { b: BookingStatusView }) {
  const live = b.live;
  const isAtCounter = b.status === 'processing';
  return (
    <div className="kf-panel overflow-hidden">
      <div className="flex flex-col gap-4 border-b border-line bg-forest-800 p-5 text-forest-50 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="rounded-card bg-white/10 p-2.5">
            <Ticket className="h-6 w-6 text-wheat-200" />
          </div>
          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-forest-100/70">Your token</div>
            <div className="font-mono text-3xl font-bold tracking-tight text-white">{b.token}</div>
          </div>
        </div>
        <div className="text-sm text-forest-100/85 sm:text-right">
          <div className="font-semibold text-white">{b.centre.name}</div>
          <div>{b.centre.district}</div>
          <div className="mt-0.5">
            {formatDate(b.date)} · {formatSlotRange(b.startTime, b.endTime)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
        <LiveCell label="Status" value={<QueueStatusBadge status={b.status} />} />
        {live && b.status !== 'completed' ? (
          <>
            <LiveCell
              label={isAtCounter ? 'At counter' : 'Your position'}
              value={
                isAtCounter && live.counter ? (
                  <span className="font-mono text-2xl font-semibold text-forest-700">#{live.counter}</span>
                ) : (
                  <AnimatedNumber value={live.position} className="font-mono text-2xl font-semibold text-forest-700" />
                )
              }
            />
            <LiveCell
              label="Farmers ahead"
              value={<AnimatedNumber value={live.peopleAhead} className="font-mono text-2xl font-semibold text-ink" />}
            />
            <LiveCell
              label="Est. wait"
              value={<span className="font-mono text-2xl font-semibold text-ink">{formatWait(live.estimatedWaitMin)}</span>}
            />
          </>
        ) : (
          <div className="col-span-2 flex items-center bg-white px-4 py-3 text-sm text-ink-muted sm:col-span-3">
            {b.status === 'completed'
              ? 'Procurement complete — see your payment on the status page.'
              : 'Waiting for the centre to open the queue for your slot.'}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 px-5 py-3.5">
        <p className="text-sm text-ink-muted">
          {live?.nowServingToken ? (
            <>
              Now serving <Token value={live.nowServingToken} className="mx-0.5" /> at {b.centre.name}.
            </>
          ) : (
            <>{formatQuintals(b.quantity)} of {b.crop}</>
          )}
        </p>
        <Link to={`/app/status/${b.bookingId}`} className="kf-btn-primary kf-btn-sm shrink-0">
          Track my turn <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}

function LiveCell({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="bg-white px-4 py-3">
      <div className="text-xs font-medium uppercase tracking-wide text-ink-muted">{label}</div>
      <div className="mt-1">{value}</div>
    </div>
  );
}

// ── Recommendation card ─────────────────────────────────────────────────────

function RecommendedCentre({ rec }: { rec: CentreRecommendation }) {
  const c = rec.centre;
  return (
    <div className="kf-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="kf-badge bg-forest-600 text-white">Best match today</span>
            <span className="font-mono text-xs text-ink-muted">score {Math.round(rec.score)}/100</span>
          </div>
          <h3 className="mt-2 text-lg font-semibold text-ink">{c.name}</h3>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" /> {c.district}
            </span>
            {c.distanceKm !== undefined ? <span>{formatKm(c.distanceKm)} away</span> : null}
          </div>
        </div>
        <CentreStatusBadge status={c.status} short />
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        <MiniStat icon={Clock4} label="Wait now" value={c.isOpen ? formatWait(c.estimatedWaitMin) : 'Closed'} />
        <MiniStat icon={Users} label="In queue" value={String(c.queueLength)} />
        <MiniStat icon={TrendingUp} label="Load" value={`${Math.round(c.capacityUtilization)}%`} />
      </div>

      {rec.reasons.length ? (
        <ul className="mt-4 space-y-1.5">
          {rec.reasons.slice(0, 3).map((r) => (
            <li key={r} className="flex items-start gap-2 text-sm text-ink-soft">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-forest-400" />
              {r}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-5 flex gap-2">
        <Link to={`/app/book/${c.id}`} className="kf-btn-primary flex-1">
          <CalendarPlus className="h-4 w-4" /> Book a slot here
        </Link>
        <Link to="/app/centres" className="kf-btn-secondary">
          Compare
        </Link>
      </div>
    </div>
  );
}

function MiniStat({ icon: Icon, label, value }: { icon: typeof Clock4; label: string; value: string }) {
  return (
    <div className="rounded-card bg-paper px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-xs text-ink-muted">
        <Icon className="h-3.5 w-3.5" /> {label}
      </div>
      <div className="mt-0.5 font-mono text-base font-semibold text-ink">{value}</div>
    </div>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────

export default function FarmerDashboard() {
  const { farmer } = useFarmerSession();
  const ref = farmer ? { farmerId: farmer.id } : undefined;
  const { data: status, isLoading: statusLoading } = useFarmerStatus(farmer?.id);
  const { data: recs, isLoading: recsLoading } = useRecommendations(ref, 4);

  if (!farmer) return null;
  const current = status?.current ?? null;
  const topRec = recs?.find((r) => r.recommended) ?? recs?.[0];
  const estValue = CROP_MSP[farmer.crop] * farmer.quantity;

  return (
    <div className="space-y-8">
      {/* Greeting */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-forest-900">
            {greeting()}, {farmer.name.split(' ')[0]}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-ink-muted">
            <Sprout className="h-4 w-4 text-forest-400" />
            {formatQuintals(farmer.quantity)} of {farmer.crop} · {farmer.village}, {farmer.district}
            <span className="text-ink-faint">·</span>
            <span>~{formatRupees(estValue)} at MSP</span>
          </p>
        </div>
        {!current ? (
          <Link to="/app/centres" className="kf-btn-primary">
            Find the fastest centre <ArrowRight className="h-4 w-4" />
          </Link>
        ) : null}
      </div>

      {/* Active booking, or a prompt to book */}
      {statusLoading ? (
        <LoadingBlock label="Loading your status…" />
      ) : current ? (
        <ActiveTracker b={current} />
      ) : (
        <div className="kf-panel flex flex-col items-start gap-4 bg-gradient-to-br from-forest-50 to-white p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="rounded-card bg-forest-600 p-3 text-white">
              <Ticket className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-forest-900">You haven't booked a slot yet</h2>
              <p className="mt-1 max-w-md text-sm text-ink-muted">
                Reserve a time at the centre that will get you served soonest, and we'll give you a token to carry.
              </p>
            </div>
          </div>
          <Link to="/app/centres" className="kf-btn-primary shrink-0">
            Choose a centre <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      {/* Recommendation + live board */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <SectionHeader
            title="Recommended for you"
            description="Ranked by live wait, distance, capacity and open slots — updated in real time."
          />
          {recsLoading ? (
            <LoadingBlock label="Finding the best centre…" />
          ) : topRec ? (
            <RecommendedCentre rec={topRec} />
          ) : (
            <div className="kf-card p-6 text-sm text-ink-muted">No centres available right now.</div>
          )}
        </div>

        <div>
          <SectionHeader
            title="Centres near you"
            description="Every centre, moving live."
            action={
              <Link to="/app/centres" className="text-sm font-semibold text-forest-600 hover:text-forest-700">
                Compare all
              </Link>
            }
          />
          <LiveCentreBoard title="Live queues" linkBase="/app/book" />
        </div>
      </div>

      {/* A small capacity read on the top pick, if we have one */}
      {topRec ? (
        <div className="kf-card p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink">Today's load at {topRec.centre.name}</h3>
            <span className="font-mono text-sm text-ink-muted">
              {topRec.centre.completedToday}/{topRec.centre.dailyCapacity} procured
            </span>
          </div>
          <div className="mt-3">
            <ProgressBar
              value={topRec.centre.capacityUtilization}
              tone={topRec.centre.status === 'high_load' ? 'high' : topRec.centre.status === 'busy' ? 'wheat' : 'forest'}
            />
          </div>
          <p className="mt-2 text-xs text-ink-muted">
            {topRec.centre.activeCounters} of {topRec.centre.totalCounters} counters open ·{' '}
            {Math.round(topRec.centre.capacityUtilization)}% of daily capacity used
          </p>
        </div>
      ) : null}
    </div>
  );
}
