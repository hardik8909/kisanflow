// -----------------------------------------------------------------------------
// Official Overview — the control room's front page. Six live KPIs across the
// district, a "needs attention" list that surfaces centres under heavy load, and
// the same live board farmers see, with rows linking straight into each centre's
// operations. Everything refreshes over the realtime stream and on demo ticks.
// -----------------------------------------------------------------------------

import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Clock4,
  Gauge,
  Layers,
  ListChecks,
  Users,
} from 'lucide-react';
import { useDashboardCentres, useOverview } from '../../lib/hooks';
import { LiveCentreBoard } from '../../components/LiveCentreBoard';
import {
  CentreStatusBadge,
  LoadingBlock,
  ProgressBar,
  SectionHeader,
  Stat,
} from '../../components/ui';
import { AnimatedNumber } from '../../components/AnimatedNumber';
import { formatWait } from '../../lib/format';

export default function OfficialOverview() {
  const { data: overview, isLoading } = useOverview();
  const { data: centres } = useDashboardCentres();

  const attention = (centres ?? [])
    .filter((c) => c.status === 'high_load' || c.status === 'busy')
    .sort((a, b) => b.capacityUtilization - a.capacityUtilization)
    .slice(0, 4);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-forest-900">District overview</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Live procurement load across all centres{overview?.demoMode ? ' · demo simulation running' : ''}.
          </p>
        </div>
      </div>

      {/* KPIs */}
      {isLoading || !overview ? (
        <LoadingBlock label="Loading overview…" />
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          <Stat
            label="Farmers today"
            value={<AnimatedNumber value={overview.farmersToday} />}
            sub="Booked across all centres"
          />
          <Stat
            label="Active queues"
            value={<AnimatedNumber value={overview.activeQueues} />}
            sub="Farmers waiting or at a counter"
            accent
          />
          <Stat label="Average wait" value={formatWait(overview.averageWaitMin)} sub="Across open centres" />
          <Stat
            label="Slots utilised"
            value={`${Math.round(overview.slotsUtilizedPct)}%`}
            sub="Of today's slot capacity"
          />
          <Stat
            label="Procured today"
            value={<AnimatedNumber value={overview.completedToday} />}
            sub="Completed procurements"
            accent
          />
          <Stat
            label="Centres under load"
            value={
              <span>
                <AnimatedNumber value={overview.highLoadCentres} />
                <span className="text-ink-muted">/{overview.totalCentres}</span>
              </span>
            }
            sub="Heavy-load right now"
          />
        </div>
      )}

      {/* Needs attention */}
      <div>
        <SectionHeader
          title="Needs attention"
          description="Centres running busy or at heavy load — consider opening more counters or diverting arrivals."
          action={
            <Link to="/official/centres" className="text-sm font-semibold text-forest-600 hover:text-forest-700">
              All centres
            </Link>
          }
        />
        {attention.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {attention.map((c) => (
              <Link key={c.id} to={`/official/centres/${c.id}`} className="kf-card p-4 transition-colors hover:border-forest-300">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-ink">{c.name}</div>
                    <div className="text-xs text-ink-muted">{c.district}</div>
                  </div>
                  <CentreStatusBadge status={c.status} short />
                </div>
                <div className="mt-3 flex items-center gap-4 text-sm">
                  <span className="inline-flex items-center gap-1.5 text-ink-soft">
                    <Users className="h-3.5 w-3.5 text-ink-muted" /> {c.queueLength} in queue
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-ink-soft">
                    <Clock4 className="h-3.5 w-3.5 text-ink-muted" /> {formatWait(c.estimatedWaitMin)}
                  </span>
                </div>
                <div className="mt-3">
                  <ProgressBar value={c.capacityUtilization} tone={c.status === 'high_load' ? 'high' : 'wheat'} />
                  <div className="mt-1 flex justify-between text-xs text-ink-muted">
                    <span>{Math.round(c.capacityUtilization)}% of capacity</span>
                    <span>{c.activeCounters}/{c.totalCounters} counters</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-card border border-forest-100 bg-forest-50/60 p-4 text-sm text-forest-800">
            <CheckCircle2 className="h-5 w-5 text-forest-500" />
            All centres are running normally right now.
          </div>
        )}
      </div>

      {/* Live board + quick links */}
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <SectionHeader title="All centres, live" description="Tap a centre to open its operations board." />
          <LiveCentreBoard title="Live queues" linkBase="/official/centres" />
        </div>
        <div>
          <SectionHeader title="Jump to" />
          <div className="space-y-3">
            <QuickLink to="/official/centres" icon={Layers} title="Centre monitoring" desc="Load and status for every centre" />
            <QuickLink to="/official/analytics" icon={Gauge} title="Analytics" desc="Arrivals, waits and crop mix" />
            <QuickLink to="/" icon={ListChecks} title="Public board" desc="What farmers see" />
          </div>
        </div>
      </div>
    </div>
  );
}

function QuickLink({ to, icon: Icon, title, desc }: { to: string; icon: typeof Layers; title: string; desc: string }) {
  return (
    <Link to={to} className="kf-card flex items-center gap-3 p-4 transition-colors hover:border-forest-300">
      <div className="flex h-10 w-10 items-center justify-center rounded-card bg-forest-50 text-forest-600">
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold text-ink">{title}</div>
        <div className="truncate text-xs text-ink-muted">{desc}</div>
      </div>
      <ArrowRight className="h-4 w-4 text-ink-faint" />
    </Link>
  );
}
