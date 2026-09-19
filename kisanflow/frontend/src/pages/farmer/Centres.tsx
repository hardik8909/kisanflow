// -----------------------------------------------------------------------------
// Find a centre — the smart comparison surface. The backend returns every centre
// ranked by a transparent weighted score (queue, distance, capacity, open slots),
// with the exact sub-scores and plain-language reasons. This page makes that
// ranking legible: the best match is featured, the rest are laid out as a genuine
// comparison a farmer can scan, and the scoring is explained rather than hidden.
// -----------------------------------------------------------------------------

import { Link } from 'react-router-dom';
import {
  CalendarPlus,
  Clock4,
  Info,
  Layers,
  MapPin,
  Navigation,
  Trophy,
  Users,
} from 'lucide-react';
import { useFarmerSession } from '../../lib/session';
import { useRecommendations } from '../../lib/hooks';
import {
  CentreStatusBadge,
  ErrorState,
  LiveDot,
  SkeletonRows,
  cn,
} from '../../components/ui';
import { AnimatedNumber } from '../../components/AnimatedNumber';
import { formatKm, formatWait } from '../../lib/format';
import type { CentreRecommendation } from '../../lib/types';

const SIGNALS: Array<{ key: keyof CentreRecommendation['breakdown']; label: string; weight: string }> = [
  { key: 'queue', label: 'Queue speed', weight: '40%' },
  { key: 'distance', label: 'Distance', weight: '30%' },
  { key: 'capacity', label: 'Capacity', weight: '15%' },
  { key: 'slots', label: 'Open slots', weight: '15%' },
];

function ScoreBars({ breakdown }: { breakdown: CentreRecommendation['breakdown'] }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
      {SIGNALS.map((s) => {
        const pct = Math.round(breakdown[s.key] * 100);
        return (
          <div key={s.key}>
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-ink-muted">{s.label}</span>
              <span className="font-mono text-ink-soft">{pct}</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-forest-400" style={{ width: `${pct}%` }} />
            </div>
            <div className="mt-0.5 text-[0.65rem] text-ink-faint">weight {s.weight}</div>
          </div>
        );
      })}
    </div>
  );
}

function Metric({ icon: Icon, label, value, accent }: { icon: typeof Clock4; label: string; value: React.ReactNode; accent?: boolean }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-xs text-ink-muted">
        <Icon className="h-3.5 w-3.5" /> {label}
      </div>
      <div className={cn('mt-0.5 font-mono text-lg font-semibold', accent ? 'text-forest-700' : 'text-ink')}>{value}</div>
    </div>
  );
}

// The featured, highest-ranked centre.
function FeaturedCentre({ rec }: { rec: CentreRecommendation }) {
  const c = rec.centre;
  return (
    <div className="kf-panel overflow-hidden ring-1 ring-forest-200">
      <div className="flex items-center gap-2 bg-forest-600 px-5 py-2 text-white">
        <Trophy className="h-4 w-4 text-wheat-200" />
        <span className="text-sm font-semibold">Best match for you today</span>
        <span className="ml-auto font-mono text-sm">
          score <span className="text-lg font-bold">{Math.round(rec.score)}</span>/100
        </span>
      </div>

      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-xl font-semibold text-ink">{c.name}</h3>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" /> {c.district}
              </span>
              {c.distanceKm !== undefined ? (
                <span className="inline-flex items-center gap-1">
                  <Navigation className="h-3.5 w-3.5" /> {formatKm(c.distanceKm)} away
                </span>
              ) : null}
              <span className="font-mono text-xs">{c.code}</span>
            </div>
          </div>
          <CentreStatusBadge status={c.status} />
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Metric icon={Clock4} label="Wait now" value={c.isOpen ? formatWait(c.estimatedWaitMin) : '—'} accent />
          <Metric icon={Users} label="In queue" value={<AnimatedNumber value={c.queueLength} />} />
          <Metric icon={Layers} label="Load" value={`${Math.round(c.capacityUtilization)}%`} />
          <Metric icon={CalendarPlus} label="Counters" value={`${c.activeCounters}/${c.totalCounters}`} />
        </div>

        {rec.reasons.length ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {rec.reasons.map((r) => (
              <span key={r} className="rounded-full bg-forest-50 px-3 py-1 text-xs font-medium text-forest-700">
                {r}
              </span>
            ))}
          </div>
        ) : null}

        <div className="mt-5 rounded-card bg-paper p-4">
          <ScoreBars breakdown={rec.breakdown} />
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <Link to={`/app/book/${c.id}`} className="kf-btn-primary kf-btn-lg flex-1">
            <CalendarPlus className="h-4 w-4" /> Book a slot here
          </Link>
          <Link to={`/live/${c.id}`} className="kf-btn-secondary kf-btn-lg">
            View live board
          </Link>
        </div>
      </div>
    </div>
  );
}

// A compact comparison row for the rest of the ranking.
function CompareRow({ rec, rank }: { rec: CentreRecommendation; rank: number }) {
  const c = rec.centre;
  const closed = !c.isOpen;
  return (
    <div className={cn('kf-card p-4', closed && 'opacity-70')}>
      <div className="flex items-start gap-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-paper font-mono text-sm font-semibold text-ink-muted">
          {rank}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h4 className="truncate font-semibold text-ink">{c.name}</h4>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-ink-muted">
                <span>{c.district}</span>
                {c.distanceKm !== undefined ? <span>{formatKm(c.distanceKm)}</span> : null}
                <CentreStatusBadge status={c.status} short />
              </div>
            </div>
            <div className="text-right">
              <div className="font-mono text-sm text-ink-muted">
                score <span className="text-base font-semibold text-ink">{Math.round(rec.score)}</span>
              </div>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-3">
            <Metric icon={Clock4} label="Wait" value={c.isOpen ? formatWait(c.estimatedWaitMin) : 'Closed'} accent={c.isOpen} />
            <Metric icon={Users} label="Queue" value={<AnimatedNumber value={c.queueLength} />} />
            <Metric icon={Layers} label="Load" value={`${Math.round(c.capacityUtilization)}%`} />
          </div>

          <div className="mt-3 border-t border-line pt-3">
            <ScoreBars breakdown={rec.breakdown} />
          </div>

          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="truncate text-xs text-ink-muted">{rec.reasons.join(' · ')}</p>
            <Link
              to={`/app/book/${c.id}`}
              className={cn('kf-btn-sm shrink-0', closed ? 'kf-btn-secondary pointer-events-none opacity-50' : 'kf-btn-primary')}
              aria-disabled={closed}
            >
              Book
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function FarmerCentres() {
  const { farmer } = useFarmerSession();
  const ref = farmer ? { farmerId: farmer.id } : undefined;
  const { data: recs, isLoading, isError, refetch } = useRecommendations(ref);

  if (!farmer) return null;
  const featured = recs?.[0];
  const rest = recs?.slice(1) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-forest-900">Find the fastest centre</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-muted">
            Ranked for {farmer.village}, {farmer.district} by live wait, distance, spare capacity and open slots. The
            numbers move as centres serve farmers.
          </p>
        </div>
        <LiveDot label="Updating live" />
      </div>

      {/* How the ranking works — transparent, not a black box. */}
      <div className="flex items-start gap-2.5 rounded-card border border-forest-100 bg-forest-50/60 px-4 py-3 text-sm text-forest-800">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-forest-500" />
        <p>
          Each centre gets a score out of 100 from four things you care about — queue speed (40%), distance (30%),
          spare capacity (15%) and open slots (15%). We show every part of the score so you can see exactly why a
          centre is suggested.
        </p>
      </div>

      {isError ? (
        <ErrorState message="We couldn't load centres just now." onRetry={() => refetch()} />
      ) : isLoading ? (
        <SkeletonRows rows={4} />
      ) : featured ? (
        <>
          <FeaturedCentre rec={featured} />
          {rest.length ? (
            <div>
              <h2 className="mb-3 text-sm font-semibold text-ink-soft">Other centres, ranked</h2>
              <div className="grid gap-3">
                {rest.map((rec, i) => (
                  <CompareRow key={rec.centre.id} rec={rec} rank={i + 2} />
                ))}
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <div className="kf-card p-6 text-sm text-ink-muted">No centres are available right now.</div>
      )}
    </div>
  );
}
