// -----------------------------------------------------------------------------
// Shared domain types for the KisanFlow backend.
// These mirror the SQLite schema and the JSON shapes returned by the API.
// -----------------------------------------------------------------------------

export type Crop = 'Wheat' | 'Paddy' | 'Maize' | 'Mustard' | 'Cotton' | 'Other';

export const CROPS: Crop[] = ['Wheat', 'Paddy', 'Maize', 'Mustard', 'Cotton', 'Other'];

/** Operational load status of a procurement centre. */
export type CentreStatus = 'normal' | 'busy' | 'high_load' | 'closed';

/** Lifecycle of a single farmer's place in a centre's queue. */
export type QueueStatus = 'booked' | 'waiting' | 'processing' | 'completed' | 'no_show';

/**
 * Canonical procurement journey. Order matters — the timeline is rendered
 * from this sequence and progress is computed by index.
 */
export const PROCUREMENT_STAGES = [
  'registered',
  'slot_booked',
  'arrived',
  'processing',
  'quality_check',
  'procurement',
  'payment_initiated',
  'payment_completed',
] as const;

export type ProcurementStage = (typeof PROCUREMENT_STAGES)[number];

export const STAGE_LABELS: Record<ProcurementStage, string> = {
  registered: 'Registered',
  slot_booked: 'Slot booked',
  arrived: 'Checked in',
  processing: 'Queue processing',
  quality_check: 'Quality inspection',
  procurement: 'Procurement completed',
  payment_initiated: 'Payment initiated',
  payment_completed: 'Payment completed',
};

export type NotificationType = 'booking' | 'queue' | 'status' | 'payment' | 'system';

// ---- Row shapes (as stored) -------------------------------------------------

export interface FarmerRow {
  id: string;
  name: string;
  mobile: string;
  state: string;
  district: string;
  village: string;
  crop: Crop;
  quantity: number;
  preferred_date: string;
  lat: number;
  lng: number;
  created_at: string;
}

export interface CentreRow {
  id: string;
  name: string;
  code: string;
  district: string;
  state: string;
  lat: number;
  lng: number;
  active_counters: number;
  total_counters: number;
  avg_processing_min: number;
  daily_capacity: number;
  is_open: number; // 0/1
  opening_time: string;
  closing_time: string;
  created_at: string;
}

export interface SlotRow {
  id: string;
  centre_id: string;
  date: string;
  start_time: string;
  end_time: string;
  capacity: number;
  booked_count: number;
}

export interface BookingRow {
  id: string;
  farmer_id: string;
  centre_id: string;
  slot_id: string;
  token: string;
  crop: Crop;
  quantity: number;
  date: string;
  start_time: string;
  end_time: string;
  status: QueueStatus;
  created_at: string;
}

export interface QueueEntryRow {
  id: string;
  booking_id: string;
  farmer_id: string;
  centre_id: string;
  token: string;
  status: QueueStatus;
  service_order: number;
  counter: number | null;
  slot_start: string;
  enqueued_at: string;
  checked_in_at: string | null;
  started_at: string | null;
  completed_at: string | null;
}

export interface StageEventRow {
  id: string;
  booking_id: string;
  stage: ProcurementStage;
  status: 'completed' | 'active' | 'pending';
  note: string | null;
  created_at: string;
}

export interface NotificationRow {
  id: string;
  farmer_id: string;
  type: NotificationType;
  title: string;
  message: string;
  read: number;
  created_at: string;
}

export interface AnalyticsHourlyRow {
  id: string;
  centre_id: string;
  hour: number;
  arrivals: number;
  completed: number;
  avg_wait_min: number;
}

// ---- API view models --------------------------------------------------------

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
  queueLength: number; // active farmers still to be served today
  liveWaiting: number; // checked-in and waiting right now
  nowServingToken: string | null;
  estimatedWaitMin: number; // wait for a new arrival joining the back
  capacityUtilization: number; // 0..100
  completedToday: number;
  status: CentreStatus;
  distanceKm?: number; // present when a reference location is supplied
}
