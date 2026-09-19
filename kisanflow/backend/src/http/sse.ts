import type { Ctx } from './router.ts';
import { bus } from '../realtime/bus.ts';
import { getDemoMode } from '../db/meta.ts';
import { nowIso } from '../utils/time.ts';
import { log } from '../utils/logger.ts';

/**
 * ── Realtime stream (Server-Sent Events) ─────────────────────────────────────
 *
 * The frontend opens one long-lived `EventSource` to `/api/events` and receives
 * every state change the moment it happens — queue moves, new bookings, status
 * advances, notifications, dashboard refreshes and demo toggles. SSE is used
 * instead of Socket.IO because it needs zero dependencies, rides plain HTTP
 * (works through the Vite proxy and simple reverse proxies), and auto-reconnects
 * in the browser — a good fit for flaky rural connectivity.
 *
 * `?farmerId=FR-xxxx` scopes personal `notification` events to that farmer;
 * broadcast events (queue/dashboard/demo) always flow to every client.
 */
export function sseHandler(ctx: Ctx): void {
  const { req, res, query } = ctx;
  const farmerId = query.get('farmerId') ?? undefined;

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no', // disable proxy buffering so events arrive instantly
  });
  // Ask the browser to wait 3s before reconnecting if the stream drops.
  res.write('retry: 3000\n\n');

  const write = (event: unknown): void => {
    if (res.writableEnded) return;
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };

  // Greet immediately so the client can confirm the stream is live.
  write({ type: 'hello', at: nowIso(), payload: { demoMode: getDemoMode() } });

  const unsubscribe = bus.subscribe((evt) => {
    // Personal notifications only go to the farmer they belong to.
    if (evt.type === 'notification' && farmerId && evt.farmerId !== farmerId) return;
    write(evt);
  });

  // Heartbeat comment keeps intermediaries from closing an idle connection.
  const heartbeat = setInterval(() => {
    if (!res.writableEnded) res.write(': ping\n\n');
  }, 20_000);

  const cleanup = (): void => {
    clearInterval(heartbeat);
    unsubscribe();
  };
  req.on('close', cleanup);
  req.on('error', cleanup);

  log.info(`SSE client connected${farmerId ? ` (farmer ${farmerId})` : ''} — ${bus.subscriberCount} open`);
}
