import http from 'node:http';
import { config } from './config.ts';
import { log } from './utils/logger.ts';
import { initSchema } from './db/schema.ts';
import { isSeeded, seedDatabase } from './db/seed.ts';
import { getDemoMode } from './db/meta.ts';
import { buildRouter } from './routes/index.ts';
import { startSimulation, stopSimulation } from './simulation/engine.ts';
import { tryServeStatic } from './http/static.ts';

/**
 * ── KisanFlow API server ─────────────────────────────────────────────────────
 *
 * Boot sequence:
 *   1. Ensure the schema exists (idempotent).
 *   2. Seed realistic demo data on first run (8 centres, ~600 farmers/bookings).
 *   3. Serve the REST API + SSE stream on a plain node:http server.
 *   4. Start the queue simulation if demo mode is on, so the demo "moves" on
 *      its own without anyone clicking.
 *
 * Zero runtime dependencies — just Node built-ins.
 */
function bootstrap(): void {
  log.info('Starting KisanFlow backend…');

  initSchema();
  if (!isSeeded()) {
    log.info('Empty database — seeding demo data…');
    seedDatabase();
  } else {
    log.info('Existing data found — skipping seed (use `npm run reset` to reseed).');
  }

  const router = buildRouter();
  const server = http.createServer((req, res) => {
    if (tryServeStatic(req, res)) return;
    router.handle(req, res).catch((err) => {
      log.error('Unhandled request error:', (err as Error)?.message ?? err);
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Internal server error' }));
      }
    });
  });

  server.listen(config.port, () => {
    log.info(`API listening on http://localhost:${config.port}`);
    log.info(`Health:  http://localhost:${config.port}/api/health`);
    log.info(`Stream:  http://localhost:${config.port}/api/events`);
    log.info(`Demo mode is ${getDemoMode() ? 'ON' : 'OFF'}.`);
    if (getDemoMode()) startSimulation();
  });

  const shutdown = (signal: string): void => {
    log.info(`${signal} received — shutting down.`);
    stopSimulation();
    server.close(() => process.exit(0));
    // Failsafe: force-exit if connections (e.g. open SSE streams) linger.
    setTimeout(() => process.exit(0), 2000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap();
