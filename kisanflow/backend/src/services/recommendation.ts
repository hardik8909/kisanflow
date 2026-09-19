import { all } from '../db/connection.ts';
import { formatWait } from '../utils/time.ts';
import {
  buildCentreView,
  projectedClearMin,
  availableSlotCapacity,
} from './estimation.ts';
import type { CentreRow, CentreView } from '../types.ts';

/**
 * ── Smart centre recommendation (deterministic, explainable) ────────────────
 *
 * NOT a black box and NOT "AI". A transparent weighted score over four signals
 * a farmer actually cares about, each normalised to 0..1 (higher = better):
 *
 *   queue     (0.40) — how quickly the centre can clear today's demand
 *   distance  (0.30) — how far the farmer must travel
 *   capacity  (0.15) — how much booking headroom is left
 *   slots     (0.15) — how many open slots remain today
 *
 * The exact contribution of each signal is returned in `breakdown` and turned
 * into plain-language `reasons`, so the farmer always sees *why* a centre is
 * suggested.
 */

const WEIGHTS = { queue: 0.4, distance: 0.3, capacity: 0.15, slots: 0.15 } as const;
const MAX_CLEAR_MIN = 240; // 4h — beyond this the queue signal bottoms out
const MAX_DISTANCE_KM = 80;

const clamp01 = (n: number): number => Math.max(0, Math.min(1, n));

export interface CentreRecommendation {
  centre: CentreView;
  score: number; // 0..100
  breakdown: { queue: number; distance: number; capacity: number; slots: number };
  reasons: string[];
  recommended: boolean;
}

export function recommendCentres(
  ref: { lat: number; lng: number },
  opts: { limit?: number } = {},
): CentreRecommendation[] {
  const centres = all<CentreRow>(`SELECT * FROM centres`);

  const scored: CentreRecommendation[] = centres.map((centre) => {
    const view = buildCentreView(centre, ref);
    const clearMin = projectedClearMin(centre, view.queueLength);
    const cap = availableSlotCapacity(centre.id);
    const distanceKm = view.distanceKm ?? MAX_DISTANCE_KM;

    const queue = clamp01(1 - clearMin / MAX_CLEAR_MIN);
    const distance = clamp01(1 - distanceKm / MAX_DISTANCE_KM);
    const capacity = clamp01(1 - view.capacityUtilization / 100);
    const slots = cap.total > 0 ? clamp01(cap.free / cap.total) : 0;

    let score = queue * WEIGHTS.queue + distance * WEIGHTS.distance + capacity * WEIGHTS.capacity + slots * WEIGHTS.slots;
    if (!view.isOpen) score = 0; // closed centres never recommended

    return {
      centre: view,
      score: Math.round(score * 100),
      breakdown: {
        queue: Math.round(queue * 100) / 100,
        distance: Math.round(distance * 100) / 100,
        capacity: Math.round(capacity * 100) / 100,
        slots: Math.round(slots * 100) / 100,
      },
      reasons: buildReasons(view, cap),
      recommended: false,
    };
  });

  scored.sort((a, b) => b.score - a.score || (a.centre.distanceKm ?? 0) - (b.centre.distanceKm ?? 0));
  if (scored.length && scored[0].centre.isOpen) scored[0].recommended = true;

  return typeof opts.limit === 'number' ? scored.slice(0, opts.limit) : scored;
}

const STATUS_TEXT: Record<CentreView['status'], string> = {
  normal: 'Running normally',
  busy: 'Moderately busy',
  high_load: 'Heavy load today',
  closed: 'Closed',
};

/** Turn the numbers into 2–3 concise, honest reasons a farmer can act on. */
function buildReasons(view: CentreView, cap: { free: number; total: number }): string[] {
  const reasons: string[] = [];

  if (!view.isOpen) return ['Currently closed'];

  // Wait is the headline signal.
  if (view.estimatedWaitMin <= 20) {
    reasons.push(`Short wait right now (~${formatWait(view.estimatedWaitMin)})`);
  } else if (view.status === 'high_load') {
    reasons.push(`Busy — book an early slot to skip the crowd`);
  } else {
    reasons.push(`About ${formatWait(view.estimatedWaitMin)} wait right now`);
  }

  if (typeof view.distanceKm === 'number') {
    reasons.push(view.distanceKm <= 15 ? `Close by — ${view.distanceKm} km away` : `${view.distanceKm} km away`);
  }

  if (cap.free > 0 && view.capacityUtilization <= 60) {
    reasons.push(`${cap.free} open slots today`);
  } else if (cap.free > 0) {
    reasons.push(`${cap.free} slots left`);
  } else {
    reasons.push('Fully booked today');
  }

  reasons.push(STATUS_TEXT[view.status]);
  return reasons.slice(0, 3);
}
