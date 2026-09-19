import { pathToFileURL } from 'node:url';
import { config } from '../config.ts';
import { db, run, tx } from './connection.ts';
import { initSchema, dropAll } from './schema.ts';
import { getMeta, setMeta, setDemoMode } from './meta.ts';
import { geocodeFarmer } from '../services/geocode.ts';
import { CROP_MSP, CROP_MOISTURE } from '../data/crops.ts';
import type { Crop, ProcurementStage, QueueStatus } from '../types.ts';
import { nowIso, isoMinutesAgo } from '../utils/time.ts';
import {
  newFarmerId,
  newBookingId,
  newSlotId,
  newQueueId,
  newEventId,
  newNotificationId,
  newCentreId,
  formatToken,
} from '../utils/id.ts';
import { log } from '../utils/logger.ts';

// ---- Deterministic PRNG (so every seed is reproducible) --------------------
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(20260912);
const pick = <T>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];
const randint = (a: number, b: number): number => a + Math.floor(rng() * (b - a + 1));

// ---- Demo name pools -------------------------------------------------------
const FIRST_NAMES = [
  'Ramesh', 'Suresh', 'Mahinder', 'Balwant', 'Gurpreet', 'Harpal', 'Rajesh', 'Sunil',
  'Vijay', 'Anil', 'Karan', 'Dilbagh', 'Jaswinder', 'Om Prakash', 'Ranbir', 'Satpal',
  'Krishan', 'Naresh', 'Dharampal', 'Baldev', 'Rohtash', 'Joginder', 'Pawan', 'Sompal',
  'Amarjeet', 'Kuldeep', 'Ramphal', 'Randhir', 'Mange Ram', 'Ishwar', 'Devender', 'Rajbir',
  'Santosh Devi', 'Kamlesh', 'Bimla', 'Sunita Devi', 'Krishna Devi', 'Rajwanti',
];
const LAST_NAMES = [
  'Kumar', 'Singh', 'Yadav', 'Malik', 'Dahiya', 'Chahal', 'Sangwan', 'Poonia', 'Godara',
  'Saini', 'Panwar', 'Tomar', 'Rathee', 'Hooda', 'Dhull', 'Kaushik', 'Rana', 'Beniwal',
];
const VILLAGES = [
  'Nilokheri', 'Gharaunda', 'Assandh', 'Nissing', 'Indri', 'Taraori', 'Samalkha', 'Israna',
  'Madlauda', 'Bapoli', 'Shahabad', 'Thanesar', 'Pehowa', 'Ladwa', 'Barara', 'Naraingarh',
  'Gohana', 'Kharkhoda', 'Ganaur', 'Rai', 'Guhla', 'Pundri', 'Kalayat', 'Rajound',
  'Jagadhri', 'Radaur', 'Bilaspur', 'Adampur', 'Barwala', 'Hansi', 'Narnaund', 'Uklana',
];
const CROP_WEIGHTS: Array<[Crop, number]> = [
  ['Wheat', 46], ['Paddy', 22], ['Mustard', 14], ['Maize', 10], ['Cotton', 6], ['Other', 2],
];
function pickCrop(): Crop {
  const total = CROP_WEIGHTS.reduce((s, [, w]) => s + w, 0);
  let r = rng() * total;
  for (const [c, w] of CROP_WEIGHTS) {
    if ((r -= w) <= 0) return c;
  }
  return 'Wheat';
}

// ---- Centre definitions ----------------------------------------------------
// cs = "current" slot index (where serving is happening now). Entries in slots
// before cs are already completed; the cs slot is being served; later slots are
// booked-but-not-arrived. `current` active entries at the cs slot produce the
// live "people ahead" number that the flagship demo relies on.
interface CentreSeed {
  code: string;
  name: string;
  district: string;
  active: number;
  total: number;
  avgProc: number;
  slotCap: number;
  cs: number;
  morningPerSlot: number;
  current: number;
  afternoon: number;
}
const CENTRES: CentreSeed[] = [
  { code: 'KRL', name: 'Karnal Procurement Centre', district: 'Karnal', active: 3, total: 5, avgProc: 7, slotCap: 16, cs: 3, morningPerSlot: 16, current: 14, afternoon: 70 },
  { code: 'PNP', name: 'Panipat Procurement Centre', district: 'Panipat', active: 4, total: 4, avgProc: 6, slotCap: 18, cs: 2, morningPerSlot: 8, current: 6, afternoon: 24 },
  { code: 'KKR', name: 'Kurukshetra Procurement Centre', district: 'Kurukshetra', active: 5, total: 6, avgProc: 8, slotCap: 20, cs: 3, morningPerSlot: 12, current: 10, afternoon: 40 },
  { code: 'ABL', name: 'Ambala Procurement Centre', district: 'Ambala', active: 3, total: 4, avgProc: 6, slotCap: 16, cs: 2, morningPerSlot: 9, current: 6, afternoon: 16 },
  { code: 'SNP', name: 'Sonipat Procurement Centre', district: 'Sonipat', active: 4, total: 5, avgProc: 7, slotCap: 18, cs: 3, morningPerSlot: 13, current: 13, afternoon: 48 },
  { code: 'KTL', name: 'Kaithal Procurement Centre', district: 'Kaithal', active: 4, total: 4, avgProc: 5, slotCap: 18, cs: 1, morningPerSlot: 6, current: 3, afternoon: 4 },
  { code: 'YNR', name: 'Yamunanagar Procurement Centre', district: 'Yamunanagar', active: 3, total: 4, avgProc: 6, slotCap: 16, cs: 2, morningPerSlot: 10, current: 6, afternoon: 20 },
  { code: 'HSR', name: 'Hisar Procurement Centre', district: 'Hisar', active: 4, total: 6, avgProc: 7, slotCap: 18, cs: 4, morningPerSlot: 15, current: 14, afternoon: 78 },
];

const SLOT_TIMES: Array<[string, string]> = [
  ['08:00', '09:00'], ['09:00', '10:00'], ['10:00', '11:00'], ['11:00', '12:00'],
  ['12:00', '13:00'], ['13:00', '14:00'], ['14:00', '15:00'], ['15:00', '16:00'],
  ['16:00', '17:00'],
];

const STAGE_OFFSETS: Record<ProcurementStage, number> = {
  registered: 1440,
  slot_booked: 1000,
  arrived: 78,
  processing: 46,
  quality_check: 33,
  procurement: 22,
  payment_initiated: 13,
  payment_completed: 6,
};

let tokenSeq = 1000;
const nextToken = () => formatToken(++tokenSeq);

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function insertFarmer(name: string, district: string, village: string, crop: Crop, quantity: number, id?: string): string {
  const farmerId = id ?? newFarmerId();
  const { lat, lng } = geocodeFarmer(district, village);
  run(
    `INSERT INTO farmers(id,name,mobile,state,district,village,crop,quantity,preferred_date,lat,lng,created_at)
     VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
    farmerId, name, `9${randint(100000000, 999999999)}`, 'Haryana', district, village,
    crop, quantity, today(), lat, lng, isoMinutesAgo(randint(60, 4320)),
  );
  return farmerId;
}

function addStage(bookingId: string, stage: ProcurementStage, status: 'completed' | 'active' | 'pending', note: string | null, offsetMin: number): void {
  run(
    `INSERT INTO stage_events(id,booking_id,stage,status,note,created_at) VALUES(?,?,?,?,?,?)`,
    newEventId(), bookingId, stage, status, note, isoMinutesAgo(offsetMin),
  );
}

/** Build the procurement timeline appropriate to a queue status. */
function seedTimeline(bookingId: string, status: QueueStatus, crop: Crop, quantity: number, customQuality?: string): void {
  const moistBand = CROP_MOISTURE[crop];
  const moisture = (moistBand.min + rng() * (moistBand.max - moistBand.min)).toFixed(1);
  const amount = Math.round(CROP_MSP[crop] * quantity * 0.98);
  const netQ = (quantity * 0.98).toFixed(1);
  const notes: Partial<Record<ProcurementStage, string>> = {
    quality_check: customQuality ?? `Moisture ${moisture}% • Accepted`,
    procurement: `${netQ} quintals procured`,
    payment_initiated: `₹${amount.toLocaleString('en-IN')} • Initiated to bank account`,
    payment_completed: `₹${amount.toLocaleString('en-IN')} • Settled`,
  };

  const completedThrough: Record<QueueStatus, ProcurementStage | null> = {
    booked: 'registered',
    waiting: 'slot_booked',
    processing: 'arrived',
    completed: 'payment_completed',
    no_show: 'slot_booked',
  };
  const activeStage: Record<QueueStatus, ProcurementStage | null> = {
    booked: 'slot_booked',
    waiting: 'arrived',
    processing: customQuality ? 'quality_check' : 'processing',
    completed: null,
    no_show: null,
  };

  const order: ProcurementStage[] = [
    'registered', 'slot_booked', 'arrived', 'processing', 'quality_check', 'procurement', 'payment_initiated', 'payment_completed',
  ];
  const throughIdx = order.indexOf(completedThrough[status] ?? 'registered');
  const activeIdx = activeStage[status] ? order.indexOf(activeStage[status]!) : -1;
  // When a stage is currently active, every stage before it is completed (no
  // gaps in the timeline). Otherwise complete through `throughIdx`.
  const completedUpto = activeIdx >= 0 ? activeIdx - 1 : throughIdx;

  for (let i = 0; i < order.length; i++) {
    const stage = order[i];
    if (i <= completedUpto) {
      addStage(bookingId, stage, 'completed', notes[stage] ?? null, STAGE_OFFSETS[stage]);
    } else if (i === activeIdx) {
      addStage(bookingId, stage, 'active', notes[stage] ?? null, Math.max(1, STAGE_OFFSETS[stage] - 25));
    }
  }
}

function notify(farmerId: string, type: string, title: string, message: string, offsetMin: number, read = true): void {
  run(
    `INSERT INTO notifications(id,farmer_id,type,title,message,read,created_at) VALUES(?,?,?,?,?,?,?)`,
    newNotificationId(), farmerId, type, title, message, read ? 1 : 0, isoMinutesAgo(offsetMin),
  );
}

/** Seed one centre and all of its farmers/bookings/queue entries/slots. */
function seedCentre(c: CentreSeed): void {
  const centreId = newCentreId(c.code);
  const centroid = geocodeFarmer(c.district, 'centre');
  run(
    `INSERT INTO centres(id,name,code,district,state,lat,lng,active_counters,total_counters,avg_processing_min,daily_capacity,is_open,opening_time,closing_time,created_at)
     VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    centreId, c.name, c.code, c.district, 'Haryana', centroid.lat, centroid.lng,
    c.active, c.total, c.avgProc, c.slotCap * 9, 1, '08:00', '17:00', nowIso(),
  );

  // Create the 9 slots for today.
  const slotIds: string[] = [];
  for (let i = 0; i < SLOT_TIMES.length; i++) {
    const id = newSlotId();
    slotIds.push(id);
    run(
      `INSERT INTO slots(id,centre_id,date,start_time,end_time,capacity,booked_count) VALUES(?,?,?,?,?,?,0)`,
      id, centreId, today(), SLOT_TIMES[i][0], SLOT_TIMES[i][1], c.slotCap,
    );
  }

  // Build the ordered stream of entries: morning (completed) → current → afternoon (booked).
  type Plan = { slotIdx: number; status: QueueStatus };
  const plan: Plan[] = [];
  for (let s = 0; s < c.cs; s++) {
    for (let n = 0; n < c.morningPerSlot; n++) plan.push({ slotIdx: s, status: 'completed' });
  }
  const processingCount = Math.min(c.active, Math.max(1, Math.min(c.active === 0 ? 0 : c.active, c.current)));
  for (let n = 0; n < c.current; n++) {
    const status: QueueStatus = n < Math.min(c.active, processingCount) ? 'processing' : 'waiting';
    plan.push({ slotIdx: c.cs, status });
  }
  // Afternoon booked entries spread across remaining slots.
  const afternoonSlots = SLOT_TIMES.length - (c.cs + 1);
  for (let n = 0; n < c.afternoon; n++) {
    const slotIdx = c.cs + 1 + (n % Math.max(1, afternoonSlots));
    plan.push({ slotIdx: Math.min(SLOT_TIMES.length - 1, slotIdx), status: 'booked' });
  }

  let order = 0;
  let counterCursor = 0;
  for (const p of plan) {
    order += 1;
    const crop = pickCrop();
    const quantity = randint(10, 90) + (rng() < 0.4 ? 0 : Math.round(rng() * 30));
    const name = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
    const village = pick(VILLAGES);
    const farmerId = insertFarmer(name, c.district, village, crop, quantity);
    const bookingId = newBookingId();
    const token = nextToken();
    const [start, end] = SLOT_TIMES[p.slotIdx];
    const slotId = slotIds[p.slotIdx];

    run(
      `INSERT INTO bookings(id,farmer_id,centre_id,slot_id,token,crop,quantity,date,start_time,end_time,status,created_at)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
      bookingId, farmerId, centreId, slotId, token, crop, quantity, today(), start, end, p.status,
      isoMinutesAgo(randint(120, 1400)),
    );
    run(`UPDATE slots SET booked_count = booked_count + 1 WHERE id = ?`, slotId);

    let counter: number | null = null;
    let checkedInAt: string | null = null;
    let startedAt: string | null = null;
    let completedAt: string | null = null;
    if (p.status === 'processing') {
      counter = (counterCursor++ % c.active) + 1;
      checkedInAt = isoMinutesAgo(randint(20, 60));
      startedAt = isoMinutesAgo(randint(3, 15));
    } else if (p.status === 'waiting') {
      checkedInAt = isoMinutesAgo(randint(5, 40));
    } else if (p.status === 'completed') {
      counter = randint(1, c.active);
      checkedInAt = isoMinutesAgo(randint(90, 300));
      startedAt = isoMinutesAgo(randint(80, 120));
      completedAt = isoMinutesAgo(randint(20, 75));
    }

    run(
      `INSERT INTO queue_entries(id,booking_id,farmer_id,centre_id,token,status,service_order,counter,slot_start,enqueued_at,checked_in_at,started_at,completed_at)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      newQueueId(), bookingId, farmerId, centreId, token, p.status, order, counter, start,
      isoMinutesAgo(randint(120, 1400)), checkedInAt, startedAt, completedAt,
    );

    seedTimeline(bookingId, p.status, crop, quantity);
  }

  // Seeded operational analytics (hourly) for charts.
  const shape = [0.06, 0.1, 0.14, 0.15, 0.14, 0.12, 0.11, 0.1, 0.08];
  const dayVolume = c.morningPerSlot * c.cs + c.current + c.afternoon;
  const loadFactor = c.active > 0 ? (c.current + c.afternoon) / (c.active * 10) : 1;
  for (let h = 8; h <= 16; h++) {
    const idx = h - 8;
    const arrivals = Math.round(dayVolume * shape[idx]);
    const completed = Math.max(0, Math.round(arrivals * (h <= 8 + c.cs ? 0.85 : 0.25)));
    const avgWait = Math.round(15 + loadFactor * 90 * (0.6 + shape[idx] * 2));
    run(
      `INSERT INTO analytics_hourly(id,centre_id,hour,arrivals,completed,avg_wait_min) VALUES(?,?,?,?,?,?)`,
      newEventId(), centreId, h, arrivals, completed, avgWait,
    );
  }

  log.info(`  seeded ${c.name}: active≈${c.current + c.afternoon}, completed≈${c.morningPerSlot * c.cs}`);
}

/** The pre-registered demo farmer whose dashboard is rich on first load. */
function seedDemoFarmer(): void {
  const centre = db.prepare(`SELECT id, active_counters FROM centres WHERE code = 'KRL'`).get() as { id: string; active_counters: number };
  const farmerId = insertFarmer('Ramesh Kumar', 'Karnal', 'Nilokheri', 'Wheat', 25, 'FR-RAMESH');
  const bookingId = 'BK-RAMESH';
  const token = nextToken();
  const slot = db.prepare(`SELECT id, start_time, end_time FROM slots WHERE centre_id = ? AND start_time = '11:00'`).get(centre.id) as { id: string; start_time: string; end_time: string };
  run(
    `INSERT INTO bookings(id,farmer_id,centre_id,slot_id,token,crop,quantity,date,start_time,end_time,status,created_at)
     VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
    bookingId, farmerId, centre.id, slot.id, token, 'Wheat', 25, today(), slot.start_time, slot.end_time, 'processing', isoMinutesAgo(200),
  );
  run(`UPDATE slots SET booked_count = booked_count + 1 WHERE id = ?`, slot.id);
  // Ramesh takes counter 2. Demote whoever currently holds counter 2 back to
  // 'waiting' so the centre never shows more people "processing" than it has
  // counters (keeps the now-serving board consistent).
  const holder = db
    .prepare(`SELECT id FROM queue_entries WHERE centre_id = ? AND status = 'processing' AND counter = 2 LIMIT 1`)
    .get(centre.id) as { id: string } | undefined;
  if (holder) {
    run(`UPDATE queue_entries SET status = 'waiting', counter = NULL, started_at = NULL WHERE id = ?`, holder.id);
    run(
      `UPDATE bookings SET status = 'waiting' WHERE id = (SELECT booking_id FROM queue_entries WHERE id = ?)`,
      holder.id,
    );
  }
  // Place Ramesh at the front of Karnal's current-slot service order.
  const minOrder = (db.prepare(`SELECT MIN(service_order) AS m FROM queue_entries WHERE centre_id = ? AND status IN ('processing','waiting')`).get(centre.id) as { m: number }).m ?? 1;
  run(
    `INSERT INTO queue_entries(id,booking_id,farmer_id,centre_id,token,status,service_order,counter,slot_start,enqueued_at,checked_in_at,started_at,completed_at)
     VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    newQueueId(), bookingId, farmerId, centre.id, token, 'processing', minOrder, 2, slot.start_time,
    isoMinutesAgo(210), isoMinutesAgo(55), isoMinutesAgo(8), null,
  );
  seedTimeline(bookingId, 'processing', 'Wheat', 25, 'Moisture 12.4% • Under inspection');

  notify(farmerId, 'booking', 'Slot confirmed', `Your slot at ${'Karnal Procurement Centre'} is confirmed for 11:00–12:00.`, 205);
  notify(farmerId, 'queue', 'You have checked in', 'Please proceed to the waiting area. You will be called to your counter shortly.', 60);
  notify(farmerId, 'queue', 'Proceed to Counter 2', 'Your token is being served at Counter 2.', 10, false);
  notify(farmerId, 'status', 'Quality inspection in progress', 'Moisture reading 12.4%. Awaiting quality confirmation.', 6, false);

  log.info(`  seeded demo farmer Ramesh Kumar (${farmerId}) token ${token} at Karnal`);
}

export function isSeeded(): boolean {
  try {
    return Boolean(getMeta('seeded_at'));
  } catch {
    return false;
  }
}

/** Full (re)seed. Drops everything, recreates schema, inserts demo data. */
export function seedDatabase(): void {
  const started = Date.now();
  log.info('Seeding KisanFlow demo database…');
  dropAll();
  initSchema();
  tokenSeq = 1000;
  // One transaction for the whole seed — turns hundreds of individual fsyncs
  // into a single commit (seconds → tens of milliseconds).
  tx(() => {
    for (const c of CENTRES) seedCentre(c);
    seedDemoFarmer();
    setMeta('token_seq', String(tokenSeq));
    setMeta('seeded_at', nowIso());
    setDemoMode(config.demoModeDefault);
  });
  const farmers = (db.prepare('SELECT COUNT(*) AS c FROM farmers').get() as { c: number }).c;
  const bookings = (db.prepare('SELECT COUNT(*) AS c FROM bookings').get() as { c: number }).c;
  log.info(`Seed complete in ${Date.now() - started}ms — ${CENTRES.length} centres, ${farmers} farmers, ${bookings} bookings.`);
}

// ---- Script entrypoint (npm run seed / reset) ------------------------------
const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  initSchema();
  const force = process.argv.includes('--force');
  if (!isSeeded() || force) {
    seedDatabase();
  } else {
    log.info('Database already seeded. Use "npm run reset" to force a fresh seed.');
  }
  process.exit(0);
}
