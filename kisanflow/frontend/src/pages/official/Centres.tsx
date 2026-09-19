// -----------------------------------------------------------------------------
// Official Centres — a monitoring grid over every procurement centre. Each row
// shows live status, capacity load, queue length, estimated wait, and counter
// activity. Centres with heavy load sort to the top for quick triage. Every
// card deep-links to the centre's ops board.
// -----------------------------------------------------------------------------

import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useDashboardCentres } from '../../lib/hooks';
import {
  CentreStatusBadge,
  EmptyState,
  LoadingBlock,
  ProgressBar,
  SectionHeader,
} from '../../components/ui';
import { formatWait } from '../../lib/format';
import type { CentreView } from '../../lib/types';

const SORT: Record<string, number> = { high_load: 0, busy: 1, normal: 2, closed: 3 };

export default function OfficialCentres() {
  const { data: centres, isLoading } = useDashboardCentres();

  const sorted = [...(centres ?? [])].sort((a, b) => {
    const sa = SORT[a.status] ?? 4;
    const sb = SORT[b.status] ?? 4;
    if (sa !== sb) return sa - sb;
    return b.queueLength - a.queueLength;
  });

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Centre monitoring"
        description="Live load across all procurement centres. Tap a centre to manage its queue."
      />

      {isLoading ? (
        <LoadingBlock label="Loading centres…" />
      ) : !sorted.length ? (
        <EmptyState title="No centres found" description="Start the backend and load seed data." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {sorted.map((c) => (
            <CentreCard key={c.id} centre={c} />
          ))}
        </div>
      )}
    </div>
  );
}

function CentreCard({ centre: c }: { centre: CentreView }) {
  return (
    <Link
      to={`/official/centres/${c.id}`}
      className="kf-card flex flex-col p-5 transition-colors hover:border-forest-300"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-semibold text-ink">{c.name}</div>
          <div className="text-xs text-ink-muted">{c.code} · {c.district}</div>
        </div>
        <CentreStatusBadge status={c.status} short />
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        <MiniStat label="Queue" value={String(c.queueLength)} />
        <MiniStat label="Wait" value={c.isOpen ? formatWait(c.estimatedWaitMin) : '—'} />
        <MiniStat label="Done" value={String(c.completedToday)} accent />
      </div>

      <div className="mt-4">
        <ProgressBar value={c.capacityUtilization} tone={c.status === 'high_load' ? 'high' : c.status === 'busy' ? 'wheat' : 'forest'} />
        <div className="mt-1.5 flex justify-between text-xs text-ink-muted">
          <span>{Math.round(c.capacityUtilization)}% capacity</span>
          <span>{c.activeCounters}/{c.totalCounters} counters</span>
        </div>
      </div>

      <div className="mt-auto pt-4 flex items-center justify-between text-xs font-semibold text-forest-600">
        <span>Manage queue</span>
        <ArrowRight className="h-3.5 w-3.5" />
      </div>
    </Link>
  );
}

function MiniStat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div>
      <div className={`font-mono text-lg font-semibold ${accent ? 'text-forest-600' : 'text-ink'}`}>{value}</div>
      <div className="text-xs text-ink-muted">{label}</div>
    </div>
  );
}
