import { all, get, run, tx } from '../db/connection.ts';
import { today, nowIso } from '../utils/time.ts';
import { newFarmerId, newBookingId, newSlotId, newQueueId, formatToken } from '../utils/id.ts';
import { nextTokenSeq } from '../db/meta.ts';
import { geocodeFarmer } from './geocode.ts';
import { CROPS } from '../types.ts';
import { CROP_MSP } from '../data/crops.ts';
import { bus } from '../realtime/bus.ts';
import { createNotification } from './notifications.ts';
import { addStage } from './queue.ts';
import {
  buildCentreView,
  estimateWaitMin,
  peopleAheadForSlot,
} from './estimation.ts';
import type { BookingRow, CentreRow, Crop, FarmerRow, SlotRow } from '../types.ts';

// ── Validation ───────────────────────────────────────────────────────────────

export interface RegisterInput {
  name?: string;
  mobile?: string;
  state?: string;
  district?: string;
  village?: string;
  crop?: string;
  quantity?: number | string;
  preferredDate?: string;
}

export class ValidationError extends Error {
  httpStatus = 422;
  fields: Record<string, string>;
  constructor(fields: Record<string, string>) {
    super('Validation failed');
    this.fields = fields;
  }
}

function validateRegister(input: RegisterInput): {
  name: string;
  mobile: string;
  state: string;
  district: string;
  village: string;
  crop: Crop;
  quantity: number;
  preferredDate: string;
} {
  const fields: Record<string, string> = {};
  const name = (input.name ?? '').trim();
  if (name.length < 2) fields.name = 'Please enter your full name';

  const mobile = (input.mobile ?? '').replace(/\s|-/g, '');
  if (!/^[6-9]\d{9}$/.test(mobile)) fields.mobile = 'Enter a valid 10-digit mobile number';

  const state = (input.state ?? '').trim() || 'Haryana';
  const district = (input.district ?? '').trim();
  if (district.length < 2) fields.district = 'Select your district';
  const village = (input.village ?? '').trim();
  if (village.length < 2) fields.village = 'Enter your village';

  const crop = (input.crop ?? '') as Crop;
  if (!CROPS.includes(crop)) fields.crop = 'Select a crop';

  const quantity = Number(input.quantity);
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 2000) {
    fields.quantity = 'Enter quantity in quintals (1–2000)';
  }

  const preferredDate = (input.preferredDate ?? today()).trim();

  if (Object.keys(fields).length) throw new ValidationError(fields);
  return { name, mobile, state, district, village, crop, quantity, preferredDate };
}

// ── Serialisers ──────────────────────────────────────────────────────────────

export interface FarmerView {
  id: string;
  name: string;
  mobile: string;
  state: string;
  district: string;
  village: string;
  crop: Crop;
  quantity: number;
  preferredDate: string;
  lat: number;
  lng: number;
  createdAt: string;
}

export function serializeFarmer(row: FarmerRow): FarmerView {
  return {
    id: row.id,
    name: row.name,
    mobile: row.mobile,
    state: row.state,
    district: row.district,
    village: row.village,
    crop: row.crop,
    quantity: row.quantity,
    preferredDate: row.preferred_date,
    lat: row.lat,
    lng: row.lng,
    createdAt: row.created_at,
  };
}

export function getFarmer(farmerId: string): FarmerRow | undefined {
  return get<FarmerRow>(`SELECT * FROM farmers WHERE id = ?`, farmerId);
}

// ── Registration ─────────────────────────────────────────────────────────────

export function registerFarmer(input: RegisterInput): FarmerView {
  const v = validateRegister(input);
  const { lat, lng } = geocodeFarmer(v.district, v.village);
  const id = newFarmerId();
  const createdAt = nowIso();
  run(
    `INSERT INTO farmers(id,name,mobile,state,district,village,crop,quantity,preferred_date,lat,lng,created_at)
     VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
    id, v.name, v.mobile, v.state, v.district, v.village, v.crop, v.quantity, v.preferredDate, lat, lng, createdAt,
  );
  const farmer = getFarmer(id)!;
  createNotification(id, 'system', 'Welcome to KisanFlow', `Registration complete for ${v.crop} (${v.quantity} quintals). Book a slot to reserve your place.`);
  return serializeFarmer(farmer);
}

// ── Availability (per-slot, slot-aware wait) ─────────────────────────────────

export interface SlotAvailability {
  slotId: string;
  startTime: string;
  endTime: string;
  capacity: number;
  booked: number;
  available: number;
  estimatedPosition: number; // your place if you book this slot
  estimatedWaitMin: number;
  isFull: boolean;
}

function centreById(centreId: string): CentreRow {
  const c = get<CentreRow>(`SELECT * FROM centres WHERE id = ?`, centreId);
  if (!c) throw Object.assign(new Error('Centre not found'), { httpStatus: 404 });
  return c;
}

/** Ensure the 9 standard slots exist for a centre on the given date. */
function ensureSlots(centreId: string, date: string): void {
  const existing = get<{ n: number }>(`SELECT COUNT(*) AS n FROM slots WHERE centre_id = ? AND date = ?`, centreId, date);
  if ((existing?.n ?? 0) > 0) return;
  const centre = centreById(centreId);
  const perSlot = Math.max(12, Math.round(centre.daily_capacity / 9));
  const times: Array<[string, string]> = [
    ['08:00', '09:00'], ['09:00', '10:00'], ['10:00', '11:00'], ['11:00', '12:00'],
    ['12:00', '13:00'], ['13:00', '14:00'], ['14:00', '15:00'], ['15:00', '16:00'], ['16:00', '17:00'],
  ];
  for (const [start, end] of times) {
    run(
      `INSERT OR IGNORE INTO slots(id,centre_id,date,start_time,end_time,capacity,booked_count) VALUES(?,?,?,?,?,?,0)`,
      newSlotId(), centreId, date, start, end, perSlot,
    );
  }
}

export function getAvailability(centreId: string, date = today()): { centre: ReturnType<typeof buildCentreView>; date: string; slots: SlotAvailability[] } {
  const centre = centreById(centreId);
  ensureSlots(centreId, date);
  const slots = all<SlotRow>(`SELECT * FROM slots WHERE centre_id = ? AND date = ? ORDER BY start_time`, centreId, date);
  const out: SlotAvailability[] = slots.map((s) => {
    const peopleAhead = date === today() ? peopleAheadForSlot(centreId, s.start_time) : 0;
    const available = Math.max(0, s.capacity - s.booked_count);
    return {
      slotId: s.id,
      startTime: s.start_time,
      endTime: s.end_time,
      capacity: s.capacity,
      booked: s.booked_count,
      available,
      estimatedPosition: peopleAhead + 1,
      estimatedWaitMin: estimateWaitMin(peopleAhead, centre.active_counters, centre.avg_processing_min),
      isFull: available <= 0,
    };
  });
  return { centre: buildCentreView(centre), date, slots: out };
}

// ── Booking ──────────────────────────────────────────────────────────────────

export interface CreateBookingInput {
  farmerId?: string;
  centreId?: string;
  slotStart?: string;
  crop?: string;
  quantity?: number | string;
  date?: string;
}

export interface BookingConfirmation {
  booking: {
    id: string;
    token: string;
    centreId: string;
    centreName: string;
    crop: Crop;
    quantity: number;
    date: string;
    startTime: string;
    endTime: string;
    status: string;
  };
  estimatedPosition: number;
  peopleAhead: number;
  estimatedWaitMin: number;
  centre: ReturnType<typeof buildCentreView>;
}

export function createBooking(input: CreateBookingInput): BookingConfirmation {
  const fields: Record<string, string> = {};
  const farmer = input.farmerId ? getFarmer(input.farmerId) : undefined;
  if (!farmer) fields.farmerId = 'Unknown farmer — please register first';
  if (!input.centreId) fields.centreId = 'Select a centre';
  if (!input.slotStart) fields.slotStart = 'Select a slot';
  if (Object.keys(fields).length) throw new ValidationError(fields);

  const centre = centreById(input.centreId!);
  if (!centre.is_open) throw Object.assign(new Error('Centre is closed'), { httpStatus: 409 });

  const date = (input.date ?? today()).trim();
  ensureSlots(centre.id, date);
  const slot = get<SlotRow>(
    `SELECT * FROM slots WHERE centre_id = ? AND date = ? AND start_time = ?`,
    centre.id, date, input.slotStart,
  );
  if (!slot) throw Object.assign(new Error('Slot not found'), { httpStatus: 404 });
  if (slot.booked_count >= slot.capacity) {
    throw Object.assign(new Error('That slot is fully booked'), { httpStatus: 409 });
  }

  const crop = (input.crop as Crop) ?? farmer!.crop;
  const quantity = Number(input.quantity ?? farmer!.quantity);
  const seq = nextTokenSeq();
  const token = formatToken(seq);
  const bookingId = newBookingId();

  const maxOrder =
    get<{ m: number }>(`SELECT COALESCE(MAX(service_order), 0) AS m FROM queue_entries WHERE centre_id = ?`, centre.id)?.m ?? 0;
  const serviceOrder = maxOrder + 1;

  const created = tx<{ peopleAhead: number }>(() => {
    run(
      `INSERT INTO bookings(id,farmer_id,centre_id,slot_id,token,crop,quantity,date,start_time,end_time,status,created_at)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
      bookingId, farmer!.id, centre.id, slot.id, token, crop, quantity, date, slot.start_time, slot.end_time, 'booked', nowIso(),
    );
    run(`UPDATE slots SET booked_count = booked_count + 1 WHERE id = ?`, slot.id);
    run(
      `INSERT INTO queue_entries(id,booking_id,farmer_id,centre_id,token,status,service_order,counter,slot_start,enqueued_at,checked_in_at,started_at,completed_at)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      newQueueId(), bookingId, farmer!.id, centre.id, token, 'booked', serviceOrder, null, slot.start_time, nowIso(), null, null, null,
    );
    addStage(bookingId, 'registered', 'completed', 'Registered on KisanFlow');
    addStage(bookingId, 'slot_booked', 'active', `Slot booked for ${slot.start_time}`);
    // peopleAhead for this new (booked) entry at its slot
    const ahead = date === today() ? peopleAheadForSlot(centre.id, slot.start_time) : 0;
    return { peopleAhead: ahead };
  });

  const booking = get<BookingRow>(`SELECT * FROM bookings WHERE id = ?`, bookingId)!;
  const estimatedWaitMin = estimateWaitMin(created.peopleAhead, centre.active_counters, centre.avg_processing_min);

  createNotification(
    farmer!.id,
    'booking',
    'Slot confirmed',
    `Token ${token} confirmed at ${centre.name} for ${slot.start_time}–${slot.end_time}. About ${created.peopleAhead} ahead of you.`,
  );
  bus.publish({ type: 'booking:created', centreId: centre.id, farmerId: farmer!.id, payload: { bookingId, token } });
  bus.publish({ type: 'queue:update', centreId: centre.id });
  bus.publish({ type: 'dashboard:update' });

  return {
    booking: {
      id: booking.id,
      token: booking.token,
      centreId: centre.id,
      centreName: centre.name,
      crop: booking.crop,
      quantity: booking.quantity,
      date: booking.date,
      startTime: booking.start_time,
      endTime: booking.end_time,
      status: booking.status,
    },
    estimatedPosition: created.peopleAhead + 1,
    peopleAhead: created.peopleAhead,
    estimatedWaitMin,
    centre: buildCentreView(centre),
  };
}
