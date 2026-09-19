import { all, get } from '../db/connection.ts';
import { today } from '../utils/time.ts';
import { getDemoMode } from '../db/meta.ts';
import { buildAllCentreViews } from './estimation.ts';
import type { CentreStatus, CentreView } from '../types.ts';

export interface DashboardOverview {
  farmersToday: number;
  activeQueues: number;
  averageWaitMin: number;
  slotsUtilizedPct: number;
  completedToday: number;
  highLoadCentres: number;
  totalCentres: number;
  demoMode: boolean;
  generatedAt: string;
}

const STATUS_SEVERITY: Record<CentreStatus, number> = { high_load: 0, busy: 1, normal: 2, closed: 3 };

/** Centre monitoring list, most-loaded first. */
export function getCentres(): CentreView[] {
  const views = buildAllCentreViews();
  views.sort((a, b) => STATUS_SEVERITY[a.status] - STATUS_SEVERITY[b.status] || b.queueLength - a.queueLength);
  return views;
}

export function getOverview(): DashboardOverview {
  const views = buildAllCentreViews();
  const farmersToday = get<{ n: number }>(`SELECT COUNT(*) AS n FROM bookings WHERE date = ?`, today())?.n ?? 0;
  const completedToday = get<{ n: number }>(`SELECT COUNT(*) AS n FROM queue_entries WHERE status = 'completed'`)?.n ?? 0;
  const openViews = views.filter((v) => v.isOpen);
  const activeQueues = openViews.filter((v) => v.queueLength > 0).length;
  const averageWaitMin = openViews.length
    ? Math.round(openViews.reduce((s, v) => s + v.estimatedWaitMin, 0) / openViews.length)
    : 0;
  const cap = get<{ booked: number; total: number }>(
    `SELECT COALESCE(SUM(booked_count),0) AS booked, COALESCE(SUM(capacity),0) AS total FROM slots WHERE date = ?`,
    today(),
  );
  const slotsUtilizedPct = cap && cap.total > 0 ? Math.round((cap.booked / cap.total) * 100) : 0;
  const highLoadCentres = views.filter((v) => v.status === 'high_load').length;

  return {
    farmersToday,
    activeQueues,
    averageWaitMin,
    slotsUtilizedPct,
    completedToday,
    highLoadCentres,
    totalCentres: views.length,
    demoMode: getDemoMode(),
    generatedAt: new Date().toISOString(),
  };
}

export interface DashboardAnalytics {
  hourly: Array<{ hour: number; label: string; arrivals: number; completed: number; avgWaitMin: number }>;
  statusDistribution: Array<{ status: CentreStatus; count: number }>;
  centreLoad: Array<{ code: string; name: string; queueLength: number; completedToday: number; status: CentreStatus; estimatedWaitMin: number }>;
  cropMix: Array<{ crop: string; count: number }>;
}

export function getAnalytics(): DashboardAnalytics {
  // Hourly arrivals/throughput across all centres (seeded operational history).
  const hourly = all<{ hour: number; arrivals: number; completed: number; avg_wait: number }>(
    `SELECT hour,
            SUM(arrivals) AS arrivals,
            SUM(completed) AS completed,
            ROUND(AVG(avg_wait_min)) AS avg_wait
     FROM analytics_hourly GROUP BY hour ORDER BY hour`,
  ).map((r) => ({
    hour: r.hour,
    label: `${String(r.hour).padStart(2, '0')}:00`,
    arrivals: r.arrivals,
    completed: r.completed,
    avgWaitMin: r.avg_wait,
  }));

  const views = buildAllCentreViews();
  const statusCounts = new Map<CentreStatus, number>();
  for (const v of views) statusCounts.set(v.status, (statusCounts.get(v.status) ?? 0) + 1);
  const statusDistribution = (['high_load', 'busy', 'normal', 'closed'] as CentreStatus[])
    .map((status) => ({ status, count: statusCounts.get(status) ?? 0 }))
    .filter((s) => s.count > 0);

  const centreLoad = views
    .map((v) => ({
      code: v.code,
      name: v.name,
      queueLength: v.queueLength,
      completedToday: v.completedToday,
      status: v.status,
      estimatedWaitMin: v.estimatedWaitMin,
    }))
    .sort((a, b) => b.queueLength - a.queueLength);

  const cropMix = all<{ crop: string; count: number }>(
    `SELECT crop, COUNT(*) AS count FROM bookings GROUP BY crop ORDER BY count DESC`,
  );

  return { hourly, statusDistribution, centreLoad, cropMix };
}
