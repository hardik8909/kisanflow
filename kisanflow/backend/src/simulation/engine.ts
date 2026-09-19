import { all, get } from '../db/connection.ts';
import { config } from '../config.ts';
import { log } from '../utils/logger.ts';
import { getDemoMode, setDemoMode } from '../db/meta.ts';
import { bus } from '../realtime/bus.ts';
import { checkIn, startProcessing, complete } from '../services/queue.ts';
import { seedDatabase } from '../db/seed.ts';
import type { CentreRow, QueueEntryRow } from '../types.ts';

/**
 * ── Backend-driven demo simulation ──────────────────────────────────────────
 *
 * Every SIMULATION_INTERVAL_MS the queues advance on their own so the live
 * board, farmer positions and dashboards visibly move during a demo — no
 * clicking required. It only ever reuses the real mutation functions
 * (checkIn / startProcessing / complete), so every simulated change follows the
 * exact same code path, notifications and events as an official's manual click.
 *
 * Toggle with Demo Mode; Reset Demo re-seeds the whole dataset.
 */

let timer: ReturnType<typeof setInterval> | null = null;
let tickCount = 0;

const frontProcessing = (centreId: string): QueueEntryRow | undefined =>
  get<QueueEntryRow>(
    `SELECT * FROM queue_entries WHERE centre_id = ? AND status = 'processing'
     ORDER BY slot_start ASC, service_order ASC LIMIT 1`,
    centreId,
  );

const frontWaiting = (centreId: string): QueueEntryRow | undefined =>
  get<QueueEntryRow>(
    `SELECT * FROM queue_entries WHERE centre_id = ? AND status = 'waiting'
     ORDER BY slot_start ASC, service_order ASC LIMIT 1`,
    centreId,
  );

const nextBooked = (centreId: string): QueueEntryRow | undefined =>
  get<QueueEntryRow>(
    `SELECT * FROM queue_entries WHERE centre_id = ? AND status = 'booked'
     ORDER BY slot_start ASC, service_order ASC LIMIT 1`,
    centreId,
  );

const processingCount = (centreId: string): number =>
  get<{ n: number }>(`SELECT COUNT(*) AS n FROM queue_entries WHERE centre_id = ? AND status = 'processing'`, centreId)?.n ?? 0;

/** Advance one centre by a small, realistic amount. */
function advanceCentre(centre: CentreRow): void {
  // 1) Finish someone who's being served (frees a counter).
  const serving = frontProcessing(centre.id);
  if (serving && Math.random() < 0.6) {
    complete(serving.booking_id);
  }

  // 2) Fill any free counters from the waiting line.
  let free = centre.active_counters - processingCount(centre.id);
  while (free > 0) {
    const next = frontWaiting(centre.id);
    if (!next) break;
    startProcessing(next.booking_id);
    free -= 1;
  }

  // 3) Occasionally a booked farmer arrives and checks in (keeps the line fed).
  if (Math.random() < 0.5) {
    const arriving = nextBooked(centre.id);
    if (arriving) checkIn(arriving.booking_id);
  }
}

export function tickOnce(): void {
  if (!getDemoMode()) return;
  const centres = all<CentreRow>(`SELECT * FROM centres WHERE is_open = 1`);
  for (const centre of centres) {
    try {
      advanceCentre(centre);
    } catch (err) {
      log.error(`simulation error at ${centre.code}:`, (err as Error).message);
    }
  }
  tickCount += 1;
  bus.publish({ type: 'demo:tick', payload: { tick: tickCount } });
  log.sim(`tick #${tickCount} across ${centres.length} centres`);
}

export function isRunning(): boolean {
  return timer !== null;
}

export function startSimulation(): void {
  if (timer) return;
  timer = setInterval(tickOnce, config.simulationIntervalMs);
  log.info(`Simulation started (every ${Math.round(config.simulationIntervalMs / 1000)}s).`);
}

export function stopSimulation(): void {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
  log.info('Simulation stopped.');
}

/** Turn demo mode on/off and start/stop the loop accordingly. */
export function setSimulation(on: boolean): void {
  setDemoMode(on);
  if (on) startSimulation();
  else stopSimulation();
  bus.publish({ type: 'demo:mode', payload: { on } });
}

/** Re-seed the entire demo dataset and notify all clients to refresh. */
export function resetDemo(): void {
  stopSimulation();
  tickCount = 0;
  seedDatabase();
  bus.publish({ type: 'dashboard:update' });
  bus.publish({ type: 'queue:update' });
  bus.publish({ type: 'demo:mode', payload: { on: getDemoMode() } });
  if (getDemoMode()) startSimulation();
  log.info('Demo reset complete.');
}
