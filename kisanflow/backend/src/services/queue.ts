import { all, get, run, tx } from '../db/connection.ts';
import { nowIso } from '../utils/time.ts';
import { CROP_MSP } from '../data/crops.ts';
import { bus } from '../realtime/bus.ts';
import { createNotification } from './notifications.ts';
import {
  estimateWaitMin,
  peopleAheadForEntry,
  buildCentreView,
} from './estimation.ts';
import { newEventId } from '../utils/id.ts';
import type {
  BookingRow,
  CentreRow,
  Crop,
  FarmerRow,
  ProcurementStage,
  QueueEntryRow,
} from '../types.ts';

// ── Stage-timeline helpers ───────────────────────────────────────────────────

/** Flip the currently-active stage to completed (advancing the timeline). */
function completeActiveStages(bookingId: string): void {
  run(`UPDATE stage_events SET status = 'completed' WHERE booking_id = ? AND status = 'active'`, bookingId);
}

export function addStage(
  bookingId: string,
  stage: ProcurementStage,
  status: 'completed' | 'active',
  note: string | null,
): void {
  run(
    `INSERT INTO stage_events(id,booking_id,stage,status,note,created_at) VALUES(?,?,?,?,?,?)`,
    newEventId(),
    bookingId,
    stage,
    status,
    note,
    nowIso(),
  );
}

/** Complete whatever is active, then set `stage` as the new active step. */
function pushStage(bookingId: string, stage: ProcurementStage, note: string | null = null): void {
  completeActiveStages(bookingId);
  addStage(bookingId, stage, 'active', note);
}

// ── Lookups ──────────────────────────────────────────────────────────────────

export function getBooking(bookingId: string): BookingRow | undefined {
  return get<BookingRow>(`SELECT * FROM bookings WHERE id = ?`, bookingId);
}

export function getEntryByBooking(bookingId: string): QueueEntryRow | undefined {
  return get<QueueEntryRow>(`SELECT * FROM queue_entries WHERE booking_id = ?`, bookingId);
}

function centreOf(centreId: string): CentreRow {
  const c = get<CentreRow>(`SELECT * FROM centres WHERE id = ?`, centreId);
  if (!c) throw new Error(`Centre ${centreId} not found`);
  return c;
}

function farmerOf(farmerId: string): FarmerRow | undefined {
  return get<FarmerRow>(`SELECT * FROM farmers WHERE id = ?`, farmerId);
}

/** Live position + wait for a single queue entry (a farmer's "you are #N"). */
export function positionOf(entry: QueueEntryRow): { position: number; peopleAhead: number; estimatedWaitMin: number } {
  if (entry.status === 'processing') {
    return { position: 0, peopleAhead: 0, estimatedWaitMin: 0 };
  }
  if (entry.status !== 'waiting' && entry.status !== 'booked') {
    return { position: 0, peopleAhead: 0, estimatedWaitMin: 0 };
  }
  const centre = centreOf(entry.centre_id);
  const peopleAhead = peopleAheadForEntry(entry);
  return {
    position: peopleAhead + 1,
    peopleAhead,
    estimatedWaitMin: estimateWaitMin(peopleAhead, centre.active_counters, centre.avg_processing_min),
  };
}

// ── Live queue board ─────────────────────────────────────────────────────────

interface QueueJoinRow extends QueueEntryRow {
  name: string;
  village: string;
  crop: Crop;
  quantity: number;
}

function maskName(name: string): string {
  const [first, ...rest] = name.split(' ');
  const last = rest.length ? ` ${rest[rest.length - 1][0]}.` : '';
  return `${first}${last}`;
}

export interface LiveQueueBoard {
  centre: ReturnType<typeof buildCentreView>;
  nowServing: Array<{ counter: number | null; token: string; name: string; crop: Crop }>;
  waiting: Array<{ token: string; name: string; position: number; estimatedWaitMin: number; slotStart: string; crop: Crop }>;
  recentlyCompleted: Array<{ token: string; name: string; completedAt: string | null }>;
  updatedAt: string;
}

export function getLiveQueue(centreId: string): LiveQueueBoard {
  const centre = centreOf(centreId);
  const active = all<QueueJoinRow>(
    `SELECT q.*, f.name AS name, f.village AS village, b.crop AS crop, b.quantity AS quantity
     FROM queue_entries q
     JOIN farmers f ON f.id = q.farmer_id
     JOIN bookings b ON b.id = q.booking_id
     WHERE q.centre_id = ? AND q.status IN ('waiting','processing')
     ORDER BY q.slot_start ASC, q.service_order ASC`,
    centreId,
  );

  const nowServing = active
    .filter((e) => e.status === 'processing')
    .map((e) => ({ counter: e.counter, token: e.token, name: maskName(e.name), crop: e.crop }))
    .sort((a, b) => (a.counter ?? 99) - (b.counter ?? 99));

  const waiting: LiveQueueBoard['waiting'] = [];
  active.forEach((e, idx) => {
    if (e.status !== 'waiting') return;
    // people ahead = everyone earlier in this ordered active list
    waiting.push({
      token: e.token,
      name: maskName(e.name),
      position: idx + 1,
      estimatedWaitMin: estimateWaitMin(idx, centre.active_counters, centre.avg_processing_min),
      slotStart: e.slot_start,
      crop: e.crop,
    });
  });

  const recentlyCompleted = all<QueueJoinRow>(
    `SELECT q.*, f.name AS name, b.crop AS crop, b.quantity AS quantity, f.village AS village
     FROM queue_entries q
     JOIN farmers f ON f.id = q.farmer_id
     JOIN bookings b ON b.id = q.booking_id
     WHERE q.centre_id = ? AND q.status = 'completed'
     ORDER BY q.completed_at DESC LIMIT 6`,
    centreId,
  ).map((e) => ({ token: e.token, name: maskName(e.name), completedAt: e.completed_at }));

  return {
    centre: buildCentreView(centre),
    nowServing,
    waiting,
    recentlyCompleted,
    updatedAt: nowIso(),
  };
}

// ── Official operations board ─────────────────────────────────────────────────

export interface OfficialQueueRow {
  bookingId: string;
  token: string;
  farmerId: string;
  name: string;
  village: string;
  crop: Crop;
  quantity: number;
  status: QueueEntryRow['status'];
  slotStart: string;
  counter: number | null;
  position: number | null; // 1-based place among farmers still to be served
  estimatedWaitMin: number | null;
  checkedInAt: string | null;
  startedAt: string | null;
}

export interface OfficialQueueBoard {
  centre: ReturnType<typeof buildCentreView>;
  counters: Array<{ counter: number; token: string | null; name: string | null; crop: Crop | null }>;
  processing: OfficialQueueRow[];
  waiting: OfficialQueueRow[];
  booked: OfficialQueueRow[];
  recentlyCompleted: OfficialQueueRow[];
  updatedAt: string;
}

/**
 * Full, un-masked operations board for a procurement official. Unlike the
 * public live board this exposes booking IDs (so the official can act on a
 * specific farmer) and the not-yet-arrived "booked" list (so they can check
 * farmers in or mark no-shows). Names are shown in full — this is the
 * official's own operational tool, not a public display.
 */
export function getOfficialQueue(centreId: string): OfficialQueueBoard {
  const centre = centreOf(centreId);
  const rows = all<QueueJoinRow>(
    `SELECT q.*, f.name AS name, f.village AS village, b.crop AS crop, b.quantity AS quantity
     FROM queue_entries q
     JOIN farmers f ON f.id = q.farmer_id
     JOIN bookings b ON b.id = q.booking_id
     WHERE q.centre_id = ? AND q.status IN ('booked','waiting','processing')
     ORDER BY q.slot_start ASC, q.service_order ASC`,
    centreId,
  );

  const toRow = (e: QueueJoinRow, position: number | null): OfficialQueueRow => ({
    bookingId: e.booking_id,
    token: e.token,
    farmerId: e.farmer_id,
    name: e.name,
    village: e.village,
    crop: e.crop,
    quantity: e.quantity,
    status: e.status,
    slotStart: e.slot_start,
    counter: e.counter,
    position,
    estimatedWaitMin:
      position === null ? null : estimateWaitMin(position - 1, centre.active_counters, centre.avg_processing_min),
    checkedInAt: e.checked_in_at,
    startedAt: e.started_at,
  });

  const processing = rows.filter((e) => e.status === 'processing').map((e) => toRow(e, 0));
  // Waiting farmers are the live line; position counts only those physically waiting.
  const waiting: OfficialQueueRow[] = [];
  rows.filter((e) => e.status === 'waiting').forEach((e, idx) => waiting.push(toRow(e, idx + 1)));
  const booked = rows.filter((e) => e.status === 'booked').map((e) => toRow(e, null));

  const counters = Array.from({ length: centre.active_counters }, (_, i) => {
    const c = i + 1;
    const at = processing.find((p) => p.counter === c);
    return { counter: c, token: at?.token ?? null, name: at?.name ?? null, crop: at?.crop ?? null };
  });

  const recentlyCompleted = all<QueueJoinRow>(
    `SELECT q.*, f.name AS name, f.village AS village, b.crop AS crop, b.quantity AS quantity
     FROM queue_entries q
     JOIN farmers f ON f.id = q.farmer_id
     JOIN bookings b ON b.id = q.booking_id
     WHERE q.centre_id = ? AND q.status = 'completed'
     ORDER BY q.completed_at DESC LIMIT 8`,
    centreId,
  ).map((e) => toRow(e, 0));

  return {
    centre: buildCentreView(centre),
    counters,
    processing: processing.sort((a, b) => (a.counter ?? 99) - (b.counter ?? 99)),
    waiting,
    booked,
    recentlyCompleted,
    updatedAt: nowIso(),
  };
}

// ── Mutations (official actions + simulation) ─────────────────────────────────

function publishQueueChanged(centreId: string): void {
  bus.publish({ type: 'queue:update', centreId, payload: { centreId } });
  bus.publish({ type: 'dashboard:update' });
}

/** Pick the lowest counter number not currently in use at this centre. */
function nextFreeCounter(centre: CentreRow): number {
  const busyRows = all<{ counter: number }>(
    `SELECT counter FROM queue_entries WHERE centre_id = ? AND status = 'processing' AND counter IS NOT NULL`,
    centre.id,
  );
  const busy = new Set(busyRows.map((r) => r.counter));
  for (let c = 1; c <= centre.active_counters; c++) {
    if (!busy.has(c)) return c;
  }
  return 1;
}

export interface MutationResult {
  ok: true;
  bookingId: string;
  token: string;
  status: QueueEntryRow['status'];
  centreId: string;
  farmerId: string;
}

function requireEntry(bookingId: string): { entry: QueueEntryRow; booking: BookingRow } {
  const entry = getEntryByBooking(bookingId);
  const booking = getBooking(bookingId);
  if (!entry || !booking) throw Object.assign(new Error('Booking not found'), { httpStatus: 404 });
  return { entry, booking };
}

/** booked → waiting (farmer physically arrives and checks in). */
export function checkIn(bookingId: string): MutationResult {
  const { entry, booking } = requireEntry(bookingId);
  if (entry.status !== 'booked') {
    throw Object.assign(new Error(`Cannot check in from status "${entry.status}"`), { httpStatus: 409 });
  }
  const result = tx<MutationResult>(() => {
    run(`UPDATE queue_entries SET status = 'waiting', checked_in_at = ? WHERE id = ?`, nowIso(), entry.id);
    run(`UPDATE bookings SET status = 'waiting' WHERE id = ?`, bookingId);
    pushStage(bookingId, 'arrived', 'Checked in at the centre');
    return { ok: true, bookingId, token: entry.token, status: 'waiting', centreId: entry.centre_id, farmerId: entry.farmer_id };
  });
  createNotification(entry.farmer_id, 'queue', 'Checked in', 'You are in the queue. We will alert you before your turn.');
  publishQueueChanged(entry.centre_id);
  bus.publish({ type: 'status:update', farmerId: entry.farmer_id, payload: { bookingId } });
  return result;
}

/** waiting → processing (a counter calls the farmer). */
export function startProcessing(bookingId: string, counterArg?: number): MutationResult {
  const { entry } = requireEntry(bookingId);
  if (entry.status !== 'waiting') {
    throw Object.assign(new Error(`Cannot start processing from status "${entry.status}"`), { httpStatus: 409 });
  }
  const centre = centreOf(entry.centre_id);
  const counter = counterArg && counterArg > 0 ? counterArg : nextFreeCounter(centre);
  const result = tx<MutationResult>(() => {
    run(`UPDATE queue_entries SET status = 'processing', counter = ?, started_at = ? WHERE id = ?`, counter, nowIso(), entry.id);
    run(`UPDATE bookings SET status = 'processing' WHERE id = ?`, bookingId);
    pushStage(bookingId, 'processing', `Being served at Counter ${counter}`);
    return { ok: true, bookingId, token: entry.token, status: 'processing', centreId: entry.centre_id, farmerId: entry.farmer_id };
  });
  createNotification(entry.farmer_id, 'queue', `Proceed to Counter ${counter}`, `Your token ${entry.token} is now being served at Counter ${counter}.`);
  publishQueueChanged(entry.centre_id);
  bus.publish({ type: 'status:update', farmerId: entry.farmer_id, payload: { bookingId } });
  return result;
}

/** processing → completed (procurement + payment finalised). */
export function complete(bookingId: string): MutationResult {
  const { entry, booking } = requireEntry(bookingId);
  if (entry.status !== 'processing') {
    throw Object.assign(new Error(`Cannot complete from status "${entry.status}"`), { httpStatus: 409 });
  }
  const amount = Math.round(CROP_MSP[booking.crop] * booking.quantity * 0.98);
  const netQ = (booking.quantity * 0.98).toFixed(1);
  const result = tx<MutationResult>(() => {
    run(`UPDATE queue_entries SET status = 'completed', completed_at = ? WHERE id = ?`, nowIso(), entry.id);
    run(`UPDATE bookings SET status = 'completed' WHERE id = ?`, bookingId);
    // Fast-forward the remaining procurement steps for a clean completed timeline.
    completeActiveStages(bookingId);
    addStage(bookingId, 'quality_check', 'completed', 'Quality accepted');
    addStage(bookingId, 'procurement', 'completed', `${netQ} quintals procured`);
    addStage(bookingId, 'payment_initiated', 'completed', `₹${amount.toLocaleString('en-IN')} • Initiated to bank account`);
    addStage(bookingId, 'payment_completed', 'completed', `₹${amount.toLocaleString('en-IN')} • Settled`);
    return { ok: true, bookingId, token: entry.token, status: 'completed', centreId: entry.centre_id, farmerId: entry.farmer_id };
  });
  createNotification(entry.farmer_id, 'payment', 'Procurement complete', `₹${amount.toLocaleString('en-IN')} has been initiated to your bank account for ${netQ} quintals of ${booking.crop}.`);
  publishQueueChanged(entry.centre_id);
  bus.publish({ type: 'status:update', farmerId: entry.farmer_id, payload: { bookingId } });
  return result;
}

/** booked/waiting → no_show (farmer did not arrive). */
export function markNoShow(bookingId: string): MutationResult {
  const { entry } = requireEntry(bookingId);
  if (entry.status !== 'booked' && entry.status !== 'waiting') {
    throw Object.assign(new Error(`Cannot mark no-show from status "${entry.status}"`), { httpStatus: 409 });
  }
  const result = tx<MutationResult>(() => {
    run(`UPDATE queue_entries SET status = 'no_show' WHERE id = ?`, entry.id);
    run(`UPDATE bookings SET status = 'no_show' WHERE id = ?`, bookingId);
    completeActiveStages(bookingId);
    return { ok: true, bookingId, token: entry.token, status: 'no_show', centreId: entry.centre_id, farmerId: entry.farmer_id };
  });
  createNotification(entry.farmer_id, 'system', 'Marked as no-show', 'Your slot was released. You can rebook a new slot any time.');
  publishQueueChanged(entry.centre_id);
  bus.publish({ type: 'status:update', farmerId: entry.farmer_id, payload: { bookingId } });
  return result;
}
