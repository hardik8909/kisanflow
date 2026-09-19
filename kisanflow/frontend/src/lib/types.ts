// -----------------------------------------------------------------------------
// Frontend domain types — a faithful mirror of the KisanFlow backend's JSON
// view models (see backend/src/types.ts and the service serialisers). Keeping
// these in one place means every component speaks the same shapes the API
// actually returns, so a change to the contract surfaces as a type error rather
// than a runtime surprise.
// -----------------------------------------------------------------------------

export type Crop = 'Wheat' | 'Paddy' | 'Maize' | 'Mustard' | 'Cotton' | 'Other';

export const CROPS: Crop[] = ['Wheat', 'Paddy', 'Maize', 'Mustard', 'Cotton', 'Other'];

/** Operational load of a procurement centre. */
export type CentreStatus = 'normal' | 'busy' | 'high_load' | 'closed';

/** A farmer's place in a centre's queue. */
export type QueueStatus = 'booked' | 'waiting' | 'processing' | 'completed' | 'no_show';

/** The eight-step procurement journey, in order. */
export type ProcurementStage =
  | 'registered'
  | 'slot_booked'
  | 'arrived'
  | 'processing'
  | 'quality_check'
  | 'procurement'
  | 'payment_initiated'
  | 'payment_completed';

export type NotificationType = 'booking' | 'queue' | 'status' | 'payment' | 'system';

// ── Farmer ────────────────────────────────────────────────────────────────────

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

export interface RegisterInput {
  name: string;
  mobile: string;
  state?: string;
  district: string;
  village: string;
  crop: Crop;
  quantity: number;
  preferredDate?: string;
}

// ── Centre ──────────────────────────────────────────────────────────────────

export interface CentreView {
  id: string;
  name: string;
  code: string;
  district: string;
  state: string;
  activeCounters: number;
  totalCounters: number;
  avgProcessingMin: number;
  dailyCapacity: number;
  isOpen: boolean;
  openingTime: string;
  closingTime: string;
  queueLength: number;
  liveWaiting: number;
  nowServingToken: string | null;
  estimatedWaitMin: number;
  capacityUtilization: number;
  completedToday: number;
  status: CentreStatus;
  distanceKm?: number;
}

export interface CentreRecommendation {
  centre: CentreView;
  score: number; // 0..100
  breakdown: { queue: number; distance: number; capacity: number; slots: number };
  reasons: string[];
  recommended: boolean;
}

// ── Slots & availability ──────────────────────────────────────────────────────

export interface SlotAvailability {
  slotId: string;
  startTime: string;
  endTime: string;
  capacity: number;
  booked: number;
  available: number;
  estimatedPosition: number;
  estimatedWaitMin: number;
  isFull: boolean;
}

export interface AvailabilityResponse {
  centre: CentreView;
  date: string;
  slots: SlotAvailability[];
}

// ── Booking ────────────────────────────────────────────────────────────────

export interface BookingInput {
  farmerId: string;
  centreId: string;
  slotStart: string;
  crop?: Crop;
  quantity?: number;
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
  centre: CentreView;
}

// ── Procurement status / timeline ─────────────────────────────────────────────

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

export interface FarmerStatus {
  current: BookingStatusView | null;
  bookings: BookingSummary[];
}

// ── Live queue (public board) ─────────────────────────────────────────────────

export interface LiveQueueBoard {
  centre: CentreView;
  nowServing: Array<{ counter: number | null; token: string; name: string; crop: Crop }>;
  waiting: Array<{ token: string; name: string; position: number; estimatedWaitMin: number; slotStart: string; crop: Crop }>;
  recentlyCompleted: Array<{ token: string; name: string; completedAt: string | null }>;
  updatedAt: string;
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
  status: QueueStatus;
  slotStart: string;
  counter: number | null;
  position: number | null;
  estimatedWaitMin: number | null;
  checkedInAt: string | null;
  startedAt: string | null;
}

export interface OfficialQueueBoard {
  centre: CentreView;
  counters: Array<{ counter: number; token: string | null; name: string | null; crop: Crop | null }>;
  processing: OfficialQueueRow[];
  waiting: OfficialQueueRow[];
  booked: OfficialQueueRow[];
  recentlyCompleted: OfficialQueueRow[];
  updatedAt: string;
}

export interface MutationResult {
  ok: true;
  bookingId: string;
  token: string;
  status: QueueStatus;
  centreId: string;
  farmerId: string;
}

// ── Dashboard ─────────────────────────────────────────────────────────────────

export interface DashboardOverview {
  farmersToday: number;
  activeQueues: number;
  averageWaitMin: number;
  slotsUtilizedPct: number;
  completedToday: number;
  highLoadCentres: number;
  totalCentres: number;
  demoMode: boolean;
  generatedAt: string;
}

export interface DashboardAnalytics {
  hourly: Array<{ hour: number; label: string; arrivals: number; completed: number; avgWaitMin: number }>;
  statusDistribution: Array<{ status: CentreStatus; count: number }>;
  centreLoad: Array<{ code: string; name: string; queueLength: number; completedToday: number; status: CentreStatus; estimatedWaitMin: number }>;
  cropMix: Array<{ crop: string; count: number }>;
}

// ── Notifications ─────────────────────────────────────────────────────────────

export interface NotificationView {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface NotificationsResponse {
  notifications: NotificationView[];
  unread: number;
}

// ── System / demo ─────────────────────────────────────────────────────────────

export interface HealthView {
  status: string;
  service: string;
  demoMode: boolean;
  simulationRunning: boolean;
  time: string;
  uptimeSec: number;
}

export interface DemoState {
  demoMode: boolean;
  simulationRunning: boolean;
  intervalMs: number;
  today: string;
}

// ── Realtime (SSE) ────────────────────────────────────────────────────────────

export type RealtimeEventType =
  | 'hello'
  | 'queue:update'
  | 'booking:created'
  | 'status:update'
  | 'notification'
  | 'centre:update'
  | 'dashboard:update'
  | 'demo:tick'
  | 'demo:mode';

export interface RealtimeEvent {
  type: RealtimeEventType;
  centreId?: string;
  farmerId?: string;
  payload?: unknown;
  at: string;
}
