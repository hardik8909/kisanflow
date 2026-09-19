import { all, get } from '../db/connection.ts';
import { today } from '../utils/time.ts';
import { haversineKm, roundKm } from '../utils/geo.ts';
import type { CentreRow, CentreStatus, CentreView, QueueEntryRow } from '../types.ts';

/**
 * ── The KisanFlow queue model ───────────────────────────────────────────────
 *
 * A centre serves farmers in *slot-time order*: everyone booked for the 08:00
 * slot is served before the 09:00 slot, and within a slot in the order they
 * joined (service_order). Multiple counters serve in parallel.
 *
 * Two different, honest wait numbers fall out of this:
 *
 *   1. Walk-in wait  — if you showed up right now and joined the live queue,
 *      how long until you're served. Depends only on people physically here
 *      (status = waiting | processing).
 *
 *   2. Slot wait     — if you book a specific slot, only the people booked at
 *      that slot or earlier are ahead of you. This is what makes booking a
 *      morning slot at a "busy" centre genuinely fast, and is the core insight
 *      the product sells.
 *
 * Wait = ceil(peopleAhead / activeCounters) × avgProcessingMin  (multi-server
 * queue: `activeCounters` farmers are processed roughly in parallel).
 */

export function estimateWaitMin(peopleAhead: number, activeCounters: number, avgProcessingMin: number): number {
  if (activeCounters <= 0) return 0;
  const rounds = Math.ceil(Math.max(0, peopleAhead) / activeCounters);
  return Math.round(rounds * avgProcessingMin);
}

/** Count farmers physically in the live queue (checked in or at a counter). */
export function liveActiveCount(centreId: string): number {
  return (
    get<{ n: number }>(
      `SELECT COUNT(*) AS n FROM queue_entries WHERE centre_id = ? AND status IN ('waiting','processing')`,
      centreId,
    )?.n ?? 0
  );
}

/**
 * People ahead of a *new arrival* who books the given slot. Counts every active
 * farmer booked at that slot or an earlier one — the ones who will be served
 * before the newcomer under slot-time ordering.
 */
export function peopleAheadForSlot(centreId: string, slotStart: string): number {
  return (
    get<{ n: number }>(
      `SELECT COUNT(*) AS n FROM queue_entries
       WHERE centre_id = ? AND status IN ('waiting','processing') AND slot_start <= ?`,
      centreId,
      slotStart,
    )?.n ?? 0
  );
}

/**
 * People ahead of an *existing* queue entry, under slot-time then join order.
 * Used to render a farmer's live position (#N in queue).
 */
export function peopleAheadForEntry(entry: QueueEntryRow): number {
  return (
    get<{ n: number }>(
      `SELECT COUNT(*) AS n FROM queue_entries
       WHERE centre_id = ? AND status IN ('waiting','processing')
         AND ( slot_start < ? OR (slot_start = ? AND service_order < ?) )`,
      entry.centre_id,
      entry.slot_start,
      entry.slot_start,
      entry.service_order,
    )?.n ?? 0
  );
}

/** Minutes to clear everyone still expected today — drives the load status. */
export function projectedClearMin(centre: CentreRow, queueLength: number): number {
  return estimateWaitMin(queueLength, centre.active_counters, centre.avg_processing_min);
}

/** Derive the operational load badge from total demand pressure. */
export function deriveStatus(centre: CentreRow, queueLength: number): CentreStatus {
  if (!centre.is_open) return 'closed';
  const clearMin = projectedClearMin(centre, queueLength);
  if (clearMin >= 150) return 'high_load';
  if (clearMin >= 60) return 'busy';
  return 'normal';
}

interface CentreCounts {
  queueLength: number; // booked + waiting + processing (everyone not yet served)
  liveWaiting: number; // waiting only
  processing: number;
  completedToday: number;
}

function centreCounts(centreId: string): CentreCounts {
  const row = get<{
    queue_length: number;
    live_waiting: number;
    processing: number;
    completed: number;
  }>(
    `SELECT
       SUM(CASE WHEN status IN ('booked','waiting','processing') THEN 1 ELSE 0 END) AS queue_length,
       SUM(CASE WHEN status = 'waiting' THEN 1 ELSE 0 END)    AS live_waiting,
       SUM(CASE WHEN status = 'processing' THEN 1 ELSE 0 END) AS processing,
       SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END)  AS completed
     FROM queue_entries WHERE centre_id = ?`,
    centreId,
  );
  return {
    queueLength: row?.queue_length ?? 0,
    liveWaiting: row?.live_waiting ?? 0,
    processing: row?.processing ?? 0,
    completedToday: row?.completed ?? 0,
  };
}

/** The token currently at the front of service (lowest order still processing). */
export function nowServingToken(centreId: string): string | null {
  const row = get<{ token: string }>(
    `SELECT token FROM queue_entries
     WHERE centre_id = ? AND status = 'processing'
     ORDER BY slot_start ASC, service_order ASC LIMIT 1`,
    centreId,
  );
  return row?.token ?? null;
}

/** Remaining bookable capacity across today's slots. */
export function availableSlotCapacity(centreId: string): { free: number; total: number } {
  const row = get<{ free: number; total: number }>(
    `SELECT COALESCE(SUM(MAX(capacity - booked_count, 0)), 0) AS free,
            COALESCE(SUM(capacity), 0) AS total
     FROM slots WHERE centre_id = ? AND date = ?`,
    centreId,
    today(),
  );
  return { free: row?.free ?? 0, total: row?.total ?? 0 };
}

/**
 * Build the full API view of a centre, including its live queue figures and —
 * if a reference location is supplied — the road-ish distance to the farmer.
 */
export function buildCentreView(centre: CentreRow, ref?: { lat: number; lng: number }): CentreView {
  const counts = centreCounts(centre.id);
  const cap = availableSlotCapacity(centre.id);
  const utilization = cap.total > 0 ? Math.min(100, Math.round(((cap.total - cap.free) / cap.total) * 100)) : 0;
  // Walk-in wait: only people physically in the queue right now.
  const walkInWait = estimateWaitMin(counts.liveWaiting + counts.processing, centre.active_counters, centre.avg_processing_min);

  const view: CentreView = {
    id: centre.id,
    name: centre.name,
    code: centre.code,
    district: centre.district,
    state: centre.state,
    activeCounters: centre.active_counters,
    totalCounters: centre.total_counters,
    avgProcessingMin: centre.avg_processing_min,
    dailyCapacity: centre.daily_capacity,
    isOpen: Boolean(centre.is_open),
    openingTime: centre.opening_time,
    closingTime: centre.closing_time,
    queueLength: counts.queueLength,
    liveWaiting: counts.liveWaiting,
    nowServingToken: nowServingToken(centre.id),
    estimatedWaitMin: walkInWait,
    capacityUtilization: utilization,
    completedToday: counts.completedToday,
    status: deriveStatus(centre, counts.queueLength),
  };
  if (ref) {
    view.distanceKm = roundKm(haversineKm(ref.lat, ref.lng, centre.lat, centre.lng));
  }
  return view;
}

/** Build views for every centre (optionally distance-ranked from a location). */
export function buildAllCentreViews(ref?: { lat: number; lng: number }): CentreView[] {
  const centres = all<CentreRow>(`SELECT * FROM centres ORDER BY name`);
  const views = centres.map((c) => buildCentreView(c, ref));
  if (ref) views.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
  return views;
}
