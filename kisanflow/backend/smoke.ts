// -----------------------------------------------------------------------------
// KisanFlow backend integration smoke test.
//
// Exercises the whole service layer against a fresh, throwaway database and
// prints a human-readable trace: centre statuses, the recommendation ranking,
// slot-aware waits, a real booking, the official check-in → start → complete
// flow, farmer status, dashboard aggregates and three simulation ticks.
// Prints "SMOKE OK" and exits 0 on success.
//
//   npm run smoke
//
// A fast, dependency-free confidence check for the queue/booking logic — run it
// after changing any service to confirm the core contracts still hold. It uses
// its own DB file (data/kisanflow.smoke.db) so it never touches your demo data.
// -----------------------------------------------------------------------------

// Isolate to a throwaway DB *before* any module reads the config. Modules are
// loaded via dynamic import below so this assignment runs first.
process.env.DATABASE_FILE ??= './data/kisanflow.smoke.db';
process.env.DEMO_MODE ??= 'on';

const { seedDatabase } = await import('./src/db/seed.ts');
const { get } = await import('./src/db/connection.ts');
const { buildAllCentreViews } = await import('./src/services/estimation.ts');
const { recommendCentres } = await import('./src/services/recommendation.ts');
const { getAvailability, createBooking, registerFarmer } = await import('./src/services/booking.ts');
const { getFarmerStatus, getBookingStatus } = await import('./src/services/procurement.ts');
const { checkIn, startProcessing, complete, getLiveQueue, getOfficialQueue } = await import('./src/services/queue.ts');
const { getOverview, getAnalytics } = await import('./src/services/dashboard.ts');
const { tickOnce } = await import('./src/simulation/engine.ts');
type CentreRow = import('./src/types.ts').CentreRow;
type FarmerRow = import('./src/types.ts').FarmerRow;

seedDatabase();
const line = (s: string) => console.log('\n=== ' + s + ' ===');

line('Centre statuses');
for (const v of buildAllCentreViews()) {
  console.log(`${v.code.padEnd(4)} ${v.status.padEnd(9)} queue=${String(v.queueLength).padStart(3)} live=${v.liveWaiting} serving=${v.nowServingToken ?? '-'} walkIn=${v.estimatedWaitMin}m util=${v.capacityUtilization}%`);
}

line('Recommendations for a Karnal farmer');
const karnal = get<FarmerRow>(`SELECT * FROM farmers WHERE id = 'FR-RAMESH'`)!;
const recs = recommendCentres({ lat: karnal.lat, lng: karnal.lng }, { limit: 4 });
for (const r of recs) {
  console.log(`${r.recommended ? '★' : ' '} ${r.centre.code} score=${r.score} ${r.centre.distanceKm}km — ${r.reasons.join(' · ')}`);
}

line('Panipat availability (slot-aware wait)');
const pnp = get<CentreRow>(`SELECT * FROM centres WHERE code = 'PNP'`)!;
const avail = getAvailability(pnp.id);
for (const s of avail.slots) {
  console.log(`${s.startTime} pos#${s.estimatedPosition} wait=${s.estimatedWaitMin}m avail=${s.available}/${s.capacity}${s.isFull ? ' FULL' : ''}`);
}

line('Register + book the 10:00 Panipat slot');
const newFarmer = registerFarmer({ name: 'Test Farmer', mobile: '9876500011', district: 'Panipat', village: 'Israna', crop: 'Wheat', quantity: 30 });
const conf = createBooking({ farmerId: newFarmer.id, centreId: pnp.id, slotStart: '10:00' });
console.log(`booked ${conf.booking.token}: position #${conf.estimatedPosition} (${conf.peopleAhead} ahead), wait ~${conf.estimatedWaitMin}m`);

line('Official actions: check-in → start → complete on a Kaithal booking');
const ktl = get<CentreRow>(`SELECT * FROM centres WHERE code = 'KTL'`)!;
const board = getOfficialQueue(ktl.id);
const target = board.booked[0] ?? board.waiting[0];
console.log('target token', target.token, 'name', target.name);
console.log('checkIn  ->', checkIn(target.bookingId).status);
console.log('start    ->', startProcessing(target.bookingId).status);
console.log('complete ->', complete(target.bookingId).status);
const bs = getBookingStatus(target.bookingId);
console.log('timeline:', bs.timeline.filter((t) => t.status !== 'pending').map((t) => t.stage + ':' + t.status).join(' > '));

line('Ramesh status');
const rs = getFarmerStatus('FR-RAMESH');
console.log('current token', rs.current?.token, 'status', rs.current?.status, 'live', JSON.stringify(rs.current?.live));
console.log('bookings:', rs.bookings.length);

line('Dashboard overview');
console.log(JSON.stringify(getOverview()));
line('Analytics (hourly head)');
console.log('hourly[0..2]:', JSON.stringify(getAnalytics().hourly.slice(0, 3)));
console.log('cropMix:', JSON.stringify(getAnalytics().cropMix));

line('Simulation: 3 ticks, watch Panipat move');
for (let i = 0; i < 3; i++) {
  const before = getLiveQueue(pnp.id);
  tickOnce();
  const after = getLiveQueue(pnp.id);
  console.log(`tick ${i + 1}: PNP serving=[${after.nowServing.map((n) => n.token).join(',')}] waiting=${after.waiting.length} completed=${after.centre.completedToday} (was ${before.centre.completedToday})`);
}

console.log('\nSMOKE OK');
process.exit(0);
