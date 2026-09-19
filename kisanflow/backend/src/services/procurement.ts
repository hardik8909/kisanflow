import { all, get } from '../db/connection.ts';
import { PROCUREMENT_STAGES, STAGE_LABELS } from '../types.ts';
import { positionOf, getEntryByBooking } from './queue.ts';
import { nowServingToken } from './estimation.ts';
import type { BookingRow, CentreRow, ProcurementStage, StageEventRow, QueueStatus } from '../types.ts';

export interface StageView {
  stage: ProcurementStage;
  label: string;
  status: 'completed' | 'active' | 'pending';
  note: string | null;
  at: string | null;
}

export interface LivePosition {
  status: QueueStatus;
  position: number;
  peopleAhead: number;
  estimatedWaitMin: number;
  counter: number | null;
  nowServingToken: string | null;
}

export interface BookingStatusView {
  bookingId: string;
  token: string;
  status: QueueStatus;
  crop: string;
  quantity: number;
  date: string;
  startTime: string;
  endTime: string;
  centre: { id: string; name: string; district: string; activeCounters: number };
  timeline: StageView[];
  live: LivePosition | null;
  createdAt: string;
}

/** Merge the canonical stage list with recorded events into a timeline. */
function buildTimeline(bookingId: string): StageView[] {
  const events = all<StageEventRow>(`SELECT * FROM stage_events WHERE booking_id = ? ORDER BY created_at`, bookingId);
  const byStage = new Map<ProcurementStage, StageEventRow>();
  for (const e of events) byStage.set(e.stage, e); // last write wins
  return PROCUREMENT_STAGES.map((stage) => {
    const ev = byStage.get(stage);
    return {
      stage,
      label: STAGE_LABELS[stage],
      status: ev ? ev.status : 'pending',
      note: ev?.note ?? null,
      at: ev?.created_at ?? null,
    };
  });
}

export function getBookingStatus(bookingId: string): BookingStatusView {
  const booking = get<BookingRow>(`SELECT * FROM bookings WHERE id = ?`, bookingId);
  if (!booking) throw Object.assign(new Error('Booking not found'), { httpStatus: 404 });
  const centre = get<CentreRow>(`SELECT * FROM centres WHERE id = ?`, booking.centre_id)!;
  const entry = getEntryByBooking(bookingId);

  let live: LivePosition | null = null;
  if (entry && (entry.status === 'waiting' || entry.status === 'booked' || entry.status === 'processing')) {
    const pos = positionOf(entry);
    live = {
      status: entry.status,
      position: pos.position,
      peopleAhead: pos.peopleAhead,
      estimatedWaitMin: pos.estimatedWaitMin,
      counter: entry.counter,
      nowServingToken: nowServingToken(booking.centre_id),
    };
  }

  return {
    bookingId: booking.id,
    token: booking.token,
    status: booking.status,
    crop: booking.crop,
    quantity: booking.quantity,
    date: booking.date,
    startTime: booking.start_time,
    endTime: booking.end_time,
    centre: { id: centre.id, name: centre.name, district: centre.district, activeCounters: centre.active_counters },
    timeline: buildTimeline(bookingId),
    live,
    createdAt: booking.created_at,
  };
}

export interface BookingSummary {
  bookingId: string;
  token: string;
  status: QueueStatus;
  crop: string;
  quantity: number;
  date: string;
  startTime: string;
  centreName: string;
  centreId: string;
}

export function getFarmerBookings(farmerId: string): BookingSummary[] {
  return all<BookingRow & { centre_name: string }>(
    `SELECT b.*, c.name AS centre_name FROM bookings b
     JOIN centres c ON c.id = b.centre_id
     WHERE b.farmer_id = ? ORDER BY b.created_at DESC`,
    farmerId,
  ).map((b) => ({
    bookingId: b.id,
    token: b.token,
    status: b.status,
    crop: b.crop,
    quantity: b.quantity,
    date: b.date,
    startTime: b.start_time,
    centreName: b.centre_name,
    centreId: b.centre_id,
  }));
}

/** The farmer's most relevant booking = the one still in progress, else newest. */
export function getFarmerStatus(farmerId: string): {
  current: BookingStatusView | null;
  bookings: BookingSummary[];
} {
  const active = get<BookingRow>(
    `SELECT * FROM bookings WHERE farmer_id = ? AND status IN ('booked','waiting','processing')
     ORDER BY date ASC, start_time ASC LIMIT 1`,
    farmerId,
  );
  const newest = active ?? get<BookingRow>(`SELECT * FROM bookings WHERE farmer_id = ? ORDER BY created_at DESC LIMIT 1`, farmerId);
  return {
    current: newest ? getBookingStatus(newest.id) : null,
    bookings: getFarmerBookings(farmerId),
  };
}
