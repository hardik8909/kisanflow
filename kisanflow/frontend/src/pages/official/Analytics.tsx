// -----------------------------------------------------------------------------
// Official Analytics — charts that give the procurement authority a quick read
// on how the district is performing today: hourly arrival and completion flow,
// centre load comparison, status distribution, and the crop mix. All data
// comes from the real backend via useAnalytics().
// -----------------------------------------------------------------------------

import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import type { ReactNode } from 'react';
import { useAnalytics } from '../../lib/hooks';
import {
  CentreStatusBadge,
  EmptyState,
  LoadingBlock,
  SectionHeader,
} from '../../components/ui';
import { formatWait } from '../../lib/format';
import { CENTRE_STATUS } from '../../lib/constants';
import type { CentreStatus } from '../../lib/types';

const FOREST = '#1f5438';
const FOREST_LIGHT = '#2f6a4a';
const WHEAT = '#b47f1f';
const WHEAT_LIGHT = '#d4a23a';
const INK = '#3d4738';
const INK_FAINT = '#8a9287';

const STATUS_COLORS: Record<CentreStatus, string> = {
  normal: FOREST,
  busy: WHEAT,
  high_load: '#b3401f',
  closed: INK_FAINT,
};

const CROP_COLORS = [FOREST, WHEAT, '#4a7c5c', '#8f6e2f', '#6b736b', '#c2d1c2'];

function ChartCard({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <div className="kf-card p-5">
      <SectionHeader title={title} description={description} />
      <div className="h-64">{children}</div>
    </div>
  );
}

export default function OfficialAnalytics() {
  const { data: analytics, isLoading } = useAnalytics();

  if (isLoading || !analytics) return <LoadingBlock label="Loading analytics…" />;
  if (!analytics.hourly.length && !analytics.statusDistribution.length) {
    return <EmptyState title="No data yet" description="Start the demo simulation or wait for farmers to arrive." />;
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="District analytics"
        description="Arrivals, wait times, centre load and crop mix — refreshed live."
      />

      {/* Hourly arrivals + completions */}
      <ChartCard title="Hourly flow" description="Arrivals and completed procurements by hour.">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={analytics.hourly} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e4df" />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: INK_FAINT }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: INK_FAINT }} axisLine={false} tickLine={false} allowDecimals={false} />
            <Tooltip
              contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e2e4df' }}
              formatter={(value: number, name: string) => [value, name === 'arrivals' ? 'Arrivals' : 'Completed']}
            />
            <Area type="monotone" dataKey="arrivals" stroke={FOREST} fill={FOREST} fillOpacity={0.12} strokeWidth={2} name="Arrivals" />
            <Area type="monotone" dataKey="completed" stroke={WHEAT} fill={WHEAT} fillOpacity={0.15} strokeWidth={2} name="Completed" />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Centre load */}
        <ChartCard title="Centre load" description="Queue length and completed count per centre.">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics.centreLoad} layout="vertical" margin={{ top: 5, right: 10, left: 40, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e4df" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11, fill: INK_FAINT }} axisLine={false} tickLine={false} allowDecimals={false} />
              <YAxis dataKey="name" type="category" tick={{ fontSize: 10, fill: INK }} width={80} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e2e4df' }}
                formatter={(value: number, name: string) => [value, name === 'queueLength' ? 'In queue' : 'Completed']}
              />
              <Bar dataKey="queueLength" fill={FOREST_LIGHT} radius={[0, 4, 4, 0]} name="In queue" />
              <Bar dataKey="completedToday" fill={WHEAT_LIGHT} radius={[0, 4, 4, 0]} name="Completed" />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Status distribution */}
        <ChartCard title="Centre status" description="How many centres are in each operational state.">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={analytics.statusDistribution}
                dataKey="count"
                nameKey="status"
                cx="50%"
                cy="50%"
                innerRadius="40%"
                outerRadius="75%"
                paddingAngle={3}
                strokeWidth={0}
              >
                {analytics.statusDistribution.map((entry) => (
                  <Cell key={entry.status} fill={STATUS_COLORS[entry.status] ?? INK_FAINT} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e2e4df' }}
                formatter={(value: number, name: string) => [value, CENTRE_STATUS[name as CentreStatus]?.label ?? name]}
              />
            </PieChart>
          </ResponsiveContainer>
          {/* Legend */}
          <div className="flex flex-wrap gap-3 mt-2 justify-center">
            {analytics.statusDistribution.map((s) => (
              <span key={s.status} className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: STATUS_COLORS[s.status] }} />
                {CENTRE_STATUS[s.status]?.label ?? s.status}: {s.count}
              </span>
            ))}
          </div>
        </ChartCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Average wait by hour */}
        <ChartCard title="Average wait by hour" description="Minutes of wait at the start of each hour.">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics.hourly} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e4df" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: INK_FAINT }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: INK_FAINT }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e2e4df' }}
                formatter={(value: number) => [formatWait(value), 'Avg wait']}
              />
              <Bar dataKey="avgWaitMin" fill={FOREST} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Crop mix */}
        <ChartCard title="Crop mix" description="Distribution of crops being procured today.">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={analytics.cropMix}
                dataKey="count"
                nameKey="crop"
                cx="50%"
                cy="50%"
                outerRadius="75%"
                paddingAngle={2}
                strokeWidth={0}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                labelLine={{ stroke: INK_FAINT }}
              >
                {analytics.cropMix.map((_, i) => (
                  <Cell key={i} fill={CROP_COLORS[i % CROP_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e2e4df' }}
              />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Centre detail table */}
      {analytics.centreLoad.length ? (
        <div className="kf-card overflow-hidden">
          <SectionHeader title="Centre details" />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line bg-paper text-xs font-semibold text-ink-muted">
                  <th className="px-4 py-2.5 text-left">Centre</th>
                  <th className="px-4 py-2.5 text-center">Status</th>
                  <th className="px-4 py-2.5 text-center">Queue</th>
                  <th className="px-4 py-2.5 text-center">Completed</th>
                  <th className="px-4 py-2.5 text-center">Est. wait</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {analytics.centreLoad.map((cl) => (
                  <tr key={cl.code} className="hover:bg-forest-50/40">
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-ink">{cl.name}</div>
                      <div className="text-xs text-ink-muted">{cl.code}</div>
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <CentreStatusBadge status={cl.status} short />
                    </td>
                    <td className="px-4 py-2.5 text-center font-mono font-semibold text-ink">{cl.queueLength}</td>
                    <td className="px-4 py-2.5 text-center font-mono font-semibold text-forest-600">{cl.completedToday}</td>
                    <td className="px-4 py-2.5 text-center font-mono text-ink-soft">{formatWait(cl.estimatedWaitMin)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
