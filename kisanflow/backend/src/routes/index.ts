import { Router } from '../http/router.ts';
import { sseHandler } from '../http/sse.ts';
import { get } from '../db/connection.ts';
import { config } from '../config.ts';
import { today, nowIso } from '../utils/time.ts';
import { getDemoMode } from '../db/meta.ts';
import type { CentreRow, SlotRow } from '../types.ts';

import { registerFarmer, getFarmer, serializeFarmer, getAvailability, createBooking } from '../services/booking.ts';
import { getFarmerStatus, getBookingStatus } from '../services/procurement.ts';
import { checkIn, startProcessing, complete, markNoShow, getLiveQueue, getOfficialQueue } from '../services/queue.ts';
import { buildAllCentreViews, buildCentreView } from '../services/estimation.ts';
import { recommendCentres } from '../services/recommendation.ts';
import { getOverview, getCentres, getAnalytics } from '../services/dashboard.ts';
import { listNotifications, unreadCount, markRead, markAllRead } from '../services/notifications.ts';
import { setSimulation, resetDemo, isRunning, tickOnce } from '../simulation/engine.ts';

// ── Small controller helpers ──────────────────────────────────────────────────

const notFound = (msg: string) => Object.assign(new Error(msg), { httpStatus: 404 });
const badRequest = (msg: string) => Object.assign(new Error(msg), { httpStatus: 400 });

function centreOr404(id: string): CentreRow {
  const centre = get<CentreRow>(`SELECT * FROM centres WHERE id = ?`, id);
  if (!centre) throw notFound('Centre not found');
  return centre;
}

/** Resolve a reference location from ?farmerId= (preferred) or ?lat=&lng=. */
function refFromQuery(query: URLSearchParams): { lat: number; lng: number } | undefined {
  const farmerId = query.get('farmerId');
  if (farmerId) {
    const f = getFarmer(farmerId);
    if (f) return { lat: f.lat, lng: f.lng };
  }
  const lat = Number(query.get('lat'));
  const lng = Number(query.get('lng'));
  if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) return { lat, lng };
  return undefined;
}

/**
 * Register every KisanFlow REST endpoint plus the realtime SSE stream. Each
 * handler is a thin controller: validate/shape input, call a service, return a
 * plain object (auto-serialised as JSON). Errors thrown by services carry an
 * `httpStatus` (and `fields` for validation) which the router maps to a response.
 */
export function buildRouter(): Router {
  const router = new Router();

  // ── Health ──────────────────────────────────────────────────────────────
  router.get('/api/health', () => ({
    status: 'ok',
    service: 'kisanflow-backend',
    demoMode: getDemoMode(),
    simulationRunning: isRunning(),
    time: nowIso(),
    uptimeSec: Math.round(process.uptime()),
  }));

  // ── Farmers ─────────────────────────────────────────────────────────────
  router.post('/api/farmers/register', ({ body }) => ({ farmer: registerFarmer(body) }));

  router.get('/api/farmers/:id', ({ params }) => {
    const farmer = getFarmer(params.id);
    if (!farmer) throw notFound('Farmer not found');
    return { farmer: serializeFarmer(farmer) };
  });

  router.get('/api/farmers/:id/status', ({ params }) => {
    if (!getFarmer(params.id)) throw notFound('Farmer not found');
    return getFarmerStatus(params.id);
  });

  // ── Procurement centres & discovery ───────────────────────────────────────
  router.get('/api/centers', ({ query }) => ({
    centres: buildAllCentreViews(refFromQuery(query)),
    generatedAt: nowIso(),
  }));

  // Deterministic, explainable ranking (declared before :id so the literal wins).
  router.get('/api/centers/recommendations', ({ query }) => {
    const ref = refFromQuery(query);
    if (!ref) throw badRequest('Provide farmerId, or lat and lng, to rank centres');
    const limitRaw = Number(query.get('limit'));
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : undefined;
    return { recommendations: recommendCentres(ref, { limit }), generatedAt: nowIso() };
  });

  router.get('/api/centers/:id', ({ params, query }) => ({
    centre: buildCentreView(centreOr404(params.id), refFromQuery(query)),
  }));

  router.get('/api/centers/:id/availability', ({ params, query }) => {
    const date = query.get('date');
    return date ? getAvailability(params.id, date) : getAvailability(params.id);
  });

  // Full operations board for officials (booking IDs + not-yet-arrived farmers).
  router.get('/api/centers/:id/queue', ({ params }) => {
    centreOr404(params.id);
    return getOfficialQueue(params.id);
  });

  // ── Slots & booking ───────────────────────────────────────────────────────
  router.post('/api/slots/book', ({ body }) => createBooking(body));

  router.get('/api/slots/:id', ({ params }) => {
    const s = get<SlotRow>(`SELECT * FROM slots WHERE id = ?`, params.id);
    if (!s) throw notFound('Slot not found');
    return {
      slot: {
        id: s.id,
        centreId: s.centre_id,
        date: s.date,
        startTime: s.start_time,
        endTime: s.end_time,
        capacity: s.capacity,
        booked: s.booked_count,
        available: Math.max(0, s.capacity - s.booked_count),
      },
    };
  });

  // ── Live queue (public board) ──────────────────────────────────────────────
  router.get('/api/queue/:centerId', ({ params }) => {
    centreOr404(params.centerId);
    return getLiveQueue(params.centerId);
  });
  router.get('/api/queue/:centerId/live', ({ params }) => {
    centreOr404(params.centerId);
    return getLiveQueue(params.centerId);
  });

  // ── Official queue actions (mutate backend state; :id = booking id) ─────────
  router.post('/api/queue/:id/check-in', ({ params }) => checkIn(params.id));
  router.post('/api/queue/:id/start', ({ params, body }) => {
    const counter = Number(body.counter);
    return startProcessing(params.id, Number.isFinite(counter) && counter > 0 ? counter : undefined);
  });
  router.post('/api/queue/:id/complete', ({ params }) => complete(params.id));
  router.post('/api/queue/:id/no-show', ({ params }) => markNoShow(params.id));

  // A booking's full status + timeline (handy for officials and deep links).
  router.get('/api/bookings/:id/status', ({ params }) => getBookingStatus(params.id));

  // ── Dashboard ───────────────────────────────────────────────────────────
  router.get('/api/dashboard/overview', () => getOverview());
  router.get('/api/dashboard/centers', () => ({ centres: getCentres(), generatedAt: nowIso() }));
  router.get('/api/dashboard/analytics', () => getAnalytics());

  // ── Notifications ─────────────────────────────────────────────────────────
  router.get('/api/notifications/:farmerId', ({ params }) => ({
    notifications: listNotifications(params.farmerId),
    unread: unreadCount(params.farmerId),
  }));
  router.post('/api/notifications/:id/read', ({ params }) => {
    markRead(params.id);
    return { ok: true };
  });
  router.post('/api/notifications/:farmerId/read-all', ({ params }) => {
    markAllRead(params.farmerId);
    return { ok: true };
  });

  // ── Demo controls ───────────────────────────────────────────────────────
  router.get('/api/demo/state', () => ({
    demoMode: getDemoMode(),
    simulationRunning: isRunning(),
    intervalMs: config.simulationIntervalMs,
    today: today(),
  }));
  router.post('/api/demo/mode', ({ body }) => {
    setSimulation(Boolean(body.on));
    return { demoMode: getDemoMode(), simulationRunning: isRunning() };
  });
  router.post('/api/demo/reset', () => {
    resetDemo();
    return { ok: true, demoMode: getDemoMode() };
  });
  // Force one simulation step — lets a presenter advance the queue on demand.
  router.post('/api/demo/tick', () => {
    tickOnce();
    return { ok: true };
  });

  // ── Realtime stream ─────────────────────────────────────────────────────
  router.get('/api/events', sseHandler);

  return router;
}
