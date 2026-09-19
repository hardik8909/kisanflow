import { EventEmitter } from 'node:events';

/**
 * Realtime event contract shared by the simulation, the mutation endpoints and
 * the SSE stream. Every meaningful state change publishes one of these so the
 * frontend can update live without polling. `centreId` / `farmerId` let clients
 * cheaply filter to the stream they care about.
 */
export interface RealtimeEvent {
  type:
    | 'queue:update' // a centre's live queue changed
    | 'booking:created' // a new booking was made
    | 'status:update' // a farmer's procurement stage advanced
    | 'notification' // a new notification for a farmer
    | 'centre:update' // a centre's status/counters changed
    | 'dashboard:update' // aggregate dashboard figures changed
    | 'demo:tick' // the simulation advanced one step
    | 'demo:mode'; // demo mode toggled on/off
  centreId?: string;
  farmerId?: string;
  payload?: unknown;
  at: string;
}

class RealtimeBus {
  private emitter = new EventEmitter();

  constructor() {
    // Many concurrent SSE clients may subscribe; disable the warning cap.
    this.emitter.setMaxListeners(0);
  }

  /** Broadcast an event to every subscriber. Timestamp is added here. */
  publish(evt: Omit<RealtimeEvent, 'at'>): void {
    const full: RealtimeEvent = { ...evt, at: new Date().toISOString() };
    this.emitter.emit('event', full);
  }

  /** Subscribe to all events. Returns an unsubscribe function. */
  subscribe(fn: (evt: RealtimeEvent) => void): () => void {
    this.emitter.on('event', fn);
    return () => this.emitter.off('event', fn);
  }

  get subscriberCount(): number {
    return this.emitter.listenerCount('event');
  }
}

export const bus = new RealtimeBus();
