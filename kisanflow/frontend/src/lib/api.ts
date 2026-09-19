// -----------------------------------------------------------------------------
// KisanFlow API client — a small typed wrapper over `fetch`.
//
// Every backend endpoint is exposed as a named function so components never
// hand-write URLs or repeat error handling. The base URL is a relative `/api`
// by default (Vite proxies it to the backend in dev; a reverse proxy does the
// same in production), and can be pointed at a separately hosted backend with
// `VITE_API_URL`.
// -----------------------------------------------------------------------------

import type {
  AvailabilityResponse,
  BookingConfirmation,
  BookingInput,
  BookingStatusView,
  CentreRecommendation,
  CentreView,
  DashboardAnalytics,
  DashboardOverview,
  DemoState,
  FarmerStatus,
  FarmerView,
  HealthView,
  LiveQueueBoard,
  MutationResult,
  NotificationsResponse,
  OfficialQueueBoard,
  RegisterInput,
} from './types';

/** Absolute origin for the API, or '' to use the same-origin `/api` proxy. */
const ORIGIN = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

/** The base every request is built on — always ends without a trailing slash. */
export const API_BASE = `${ORIGIN}/api`;

/** A structured error carrying the HTTP status and any per-field validation. */
export class ApiError extends Error {
  status: number;
  fields?: Record<string, string>;
  constructor(message: string, status: number, fields?: Record<string, string>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
  }
}

type Query = Record<string, string | number | undefined | null>;

function withQuery(path: string, query?: Query): string {
  if (!query) return `${API_BASE}${path}`;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  const qs = params.toString();
  return `${API_BASE}${path}${qs ? `?${qs}` : ''}`;
}

async function request<T>(
  method: 'GET' | 'POST',
  path: string,
  opts: { query?: Query; body?: unknown } = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(withQuery(path, opts.query), {
      method,
      headers: opts.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    // Network-level failure (server down, offline) — give a human message.
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }

  const text = await res.text();
  const data = text ? safeJson(text) : null;

  if (!res.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data
        ? String((data as { error: unknown }).error)
        : res.statusText || 'Request failed';
    const fields = data && typeof data === 'object' && 'fields' in data ? (data as { fields?: Record<string, string> }).fields : undefined;
    throw new ApiError(message, res.status, fields);
  }
  return data as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const get = <T>(path: string, query?: Query) => request<T>('GET', path, { query });
const post = <T>(path: string, body?: unknown) => request<T>('POST', path, { body });

/** Reference location: a known farmer, or explicit coordinates. */
export type LocationRef = { farmerId: string } | { lat: number; lng: number } | undefined;

function locationQuery(ref: LocationRef): Query {
  if (!ref) return {};
  if ('farmerId' in ref) return { farmerId: ref.farmerId };
  return { lat: ref.lat, lng: ref.lng };
}

// ── Endpoints ─────────────────────────────────────────────────────────────────

export const api = {
  health: () => get<HealthView>('/health'),

  // Farmers
  registerFarmer: (input: RegisterInput) =>
    post<{ farmer: FarmerView }>('/farmers/register', input).then((r) => r.farmer),
  getFarmer: (id: string) => get<{ farmer: FarmerView }>(`/farmers/${id}`).then((r) => r.farmer),
  farmerStatus: (id: string) => get<FarmerStatus>(`/farmers/${id}/status`),

  // Centres & discovery
  listCentres: (ref?: LocationRef) =>
    get<{ centres: CentreView[]; generatedAt: string }>('/centers', locationQuery(ref)).then((r) => r.centres),
  recommendations: (ref: LocationRef, limit?: number) =>
    get<{ recommendations: CentreRecommendation[]; generatedAt: string }>('/centers/recommendations', {
      ...locationQuery(ref),
      limit,
    }).then((r) => r.recommendations),
  getCentre: (id: string, ref?: LocationRef) =>
    get<{ centre: CentreView }>(`/centers/${id}`, locationQuery(ref)).then((r) => r.centre),
  availability: (centreId: string, date?: string) =>
    get<AvailabilityResponse>(`/centers/${centreId}/availability`, { date }),
  officialQueue: (centreId: string) => get<OfficialQueueBoard>(`/centers/${centreId}/queue`),

  // Booking
  book: (input: BookingInput) => post<BookingConfirmation>('/slots/book', input),

  // Live queue (public)
  liveQueue: (centreId: string) => get<LiveQueueBoard>(`/queue/${centreId}/live`),

  // Booking status / timeline
  bookingStatus: (bookingId: string) => get<BookingStatusView>(`/bookings/${bookingId}/status`),

  // Official actions
  checkIn: (bookingId: string) => post<MutationResult>(`/queue/${bookingId}/check-in`),
  startProcessing: (bookingId: string, counter?: number) => post<MutationResult>(`/queue/${bookingId}/start`, { counter }),
  complete: (bookingId: string) => post<MutationResult>(`/queue/${bookingId}/complete`),
  noShow: (bookingId: string) => post<MutationResult>(`/queue/${bookingId}/no-show`),

  // Dashboard
  overview: () => get<DashboardOverview>('/dashboard/overview'),
  dashboardCentres: () => get<{ centres: CentreView[]; generatedAt: string }>('/dashboard/centers').then((r) => r.centres),
  analytics: () => get<DashboardAnalytics>('/dashboard/analytics'),

  // Notifications
  notifications: (farmerId: string) => get<NotificationsResponse>(`/notifications/${farmerId}`),
  markNotificationRead: (id: string) => post<{ ok: true }>(`/notifications/${id}/read`),
  markAllNotificationsRead: (farmerId: string) => post<{ ok: true }>(`/notifications/${farmerId}/read-all`),

  // Demo controls
  demoState: () => get<DemoState>('/demo/state'),
  setDemoMode: (on: boolean) => post<{ demoMode: boolean; simulationRunning: boolean }>('/demo/mode', { on }),
  resetDemo: () => post<{ ok: true; demoMode: boolean }>('/demo/reset'),
  tickDemo: () => post<{ ok: true }>('/demo/tick'),
};
