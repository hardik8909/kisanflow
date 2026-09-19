// -----------------------------------------------------------------------------
// Realtime (Server-Sent Events) provider.
//
// The whole app shares ONE long-lived EventSource to `/api/events`. Every
// backend state change — a queue move, a new booking, a status advance, a
// notification, a dashboard refresh, a simulation tick — arrives here and is
// fanned out to any component that subscribed via `useRealtimeEvent`. This is
// what makes KisanFlow feel live without polling: React Query caches are
// invalidated in response to real backend events (see hooks.ts).
//
// EventSource reconnects on its own if the connection drops (good for flaky
// rural networks); we only tear down and reopen when the signed-in farmer
// changes, so personal notifications stay correctly scoped.
// -----------------------------------------------------------------------------

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { API_BASE } from './api';
import { useFarmerSession } from './session';
import type { RealtimeEvent, RealtimeEventType } from './types';

export type ConnectionState = 'connecting' | 'open' | 'closed';

type Handler = (event: RealtimeEvent) => void;

interface RealtimeContextValue {
  state: ConnectionState;
  /** Timestamp of the last event received (any type), for "live" indicators. */
  lastEventAt: number | null;
  /** Register a handler for one or more event types. Returns an unsubscribe fn. */
  subscribe: (types: RealtimeEventType[] | 'all', handler: Handler) => () => void;
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { farmerId } = useFarmerSession();
  const [state, setState] = useState<ConnectionState>('connecting');
  const [lastEventAt, setLastEventAt] = useState<number | null>(null);

  // Handlers live in a ref so subscribing/unsubscribing never reopens the stream.
  const handlers = useRef<Map<Handler, RealtimeEventType[] | 'all'>>(new Map());

  const subscribe = useMemo<RealtimeContextValue['subscribe']>(
    () => (types, handler) => {
      handlers.current.set(handler, types);
      return () => {
        handlers.current.delete(handler);
      };
    },
    [],
  );

  useEffect(() => {
    const url = `${API_BASE}/events${farmerId ? `?farmerId=${encodeURIComponent(farmerId)}` : ''}`;
    setState('connecting');
    const source = new EventSource(url);

    source.onopen = () => setState('open');

    source.onmessage = (msg) => {
      let event: RealtimeEvent;
      try {
        event = JSON.parse(msg.data) as RealtimeEvent;
      } catch {
        return;
      }
      setLastEventAt(Date.now());
      for (const [handler, types] of handlers.current) {
        if (types === 'all' || types.includes(event.type)) {
          try {
            handler(event);
          } catch {
            /* a bad handler must not break the stream for others */
          }
        }
      }
    };

    source.onerror = () => {
      // EventSource auto-reconnects; reflect the transient drop in the UI.
      setState(source.readyState === EventSource.CLOSED ? 'closed' : 'connecting');
    };

    return () => source.close();
  }, [farmerId]);

  const value = useMemo<RealtimeContextValue>(
    () => ({ state, lastEventAt, subscribe }),
    [state, lastEventAt, subscribe],
  );

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

function useRealtimeContext(): RealtimeContextValue {
  const ctx = useContext(RealtimeContext);
  if (!ctx) throw new Error('useRealtime must be used within a RealtimeProvider');
  return ctx;
}

/** Connection status + last-event time, for a "Live" indicator. */
export function useRealtime(): { state: ConnectionState; lastEventAt: number | null } {
  const { state, lastEventAt } = useRealtimeContext();
  return { state, lastEventAt };
}

/**
 * Run `handler` whenever a matching realtime event arrives. Pass an array of
 * event types to filter, or 'all'. The handler is kept in a ref internally, so
 * you can pass an inline function without causing reconnects.
 */
export function useRealtimeEvent(types: RealtimeEventType[] | 'all', handler: Handler): void {
  const { subscribe } = useRealtimeContext();
  const saved = useRef(handler);
  saved.current = handler;
  // Stringify the type list so a new inline array doesn't re-subscribe each render.
  const key = types === 'all' ? 'all' : types.join(',');
  useEffect(() => {
    const unsub = subscribe(types, (e) => saved.current(e));
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subscribe, key]);
}
