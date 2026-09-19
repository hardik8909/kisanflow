import type { IncomingMessage, ServerResponse } from 'node:http';
import { config } from '../config.ts';
import { log } from '../utils/logger.ts';

/**
 * ── Tiny zero-dependency HTTP router ─────────────────────────────────────────
 *
 * A small, well-tested router built directly on `node:http` — no Express, no
 * runtime dependencies. It handles path params (`/api/centers/:id`), query
 * strings, JSON body parsing, CORS (incl. preflight) and a single, consistent
 * error-to-status mapping so every controller can just `throw`.
 *
 * Handlers return a plain value → serialised as `200 application/json`.
 * A handler that writes to `res` itself (e.g. the SSE stream) is detected via
 * `res.headersSent` and left alone.
 */

export interface Ctx {
  req: IncomingMessage;
  res: ServerResponse;
  params: Record<string, string>;
  query: URLSearchParams;
  body: Record<string, unknown>;
}

export type Handler = (ctx: Ctx) => unknown | Promise<unknown>;

interface Route {
  method: string;
  segments: string[];
  handler: Handler;
  literalCount: number;
}

const splitPath = (p: string): string[] => p.split('/').filter(Boolean);

const MAX_BODY_BYTES = 1_000_000; // 1 MB — generous for our small JSON payloads

export class Router {
  private routes: Route[] = [];

  add(method: string, path: string, handler: Handler): void {
    const segments = splitPath(path);
    const literalCount = segments.filter((s) => !s.startsWith(':')).length;
    this.routes.push({ method: method.toUpperCase(), segments, handler, literalCount });
  }

  get(path: string, handler: Handler): void {
    this.add('GET', path, handler);
  }

  post(path: string, handler: Handler): void {
    this.add('POST', path, handler);
  }

  /** Find the best matching route (most literal segments wins over params). */
  private match(method: string, pathSegs: string[]): { route: Route; params: Record<string, string> } | null {
    let best: { route: Route; params: Record<string, string> } | null = null;
    for (const route of this.routes) {
      if (route.method !== method) continue;
      if (route.segments.length !== pathSegs.length) continue;
      const params: Record<string, string> = {};
      let ok = true;
      for (let i = 0; i < route.segments.length; i++) {
        const seg = route.segments[i];
        if (seg.startsWith(':')) params[seg.slice(1)] = decodeURIComponent(pathSegs[i]);
        else if (seg !== pathSegs[i]) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      if (!best || route.literalCount > best.route.literalCount) best = { route, params };
    }
    return best;
  }

  async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    applyCors(req, res);
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url ?? '/', 'http://localhost');
    const pathSegs = splitPath(url.pathname);
    const matched = this.match((req.method ?? 'GET').toUpperCase(), pathSegs);

    if (!matched) {
      sendJson(res, 404, { error: 'Not found', path: url.pathname });
      return;
    }

    try {
      const body = await parseBody(req);
      const ctx: Ctx = { req, res, params: matched.params, query: url.searchParams, body };
      const result = await matched.route.handler(ctx);
      // SSE and other streaming handlers manage the response themselves.
      if (res.headersSent || res.writableEnded) return;
      sendJson(res, 200, result === undefined ? { ok: true } : result);
    } catch (err) {
      handleError(res, err, url.pathname);
    }
  }
}

// ── CORS ──────────────────────────────────────────────────────────────────────

function applyCors(req: IncomingMessage, res: ServerResponse): void {
  const origin = req.headers.origin;
  const allowed =
    origin && config.corsOrigins.includes(origin) ? origin : config.corsOrigins[0] ?? '*';
  res.setHeader('Access-Control-Allow-Origin', allowed);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

// ── Body parsing ────────────────────────────────────────────────────────────

function parseBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const method = (req.method ?? 'GET').toUpperCase();
  if (method !== 'POST' && method !== 'PUT' && method !== 'PATCH') return Promise.resolve({});
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Request body too large'), { httpStatus: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try {
        const parsed = JSON.parse(raw);
        resolve(parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {});
      } catch {
        reject(Object.assign(new Error('Invalid JSON body'), { httpStatus: 400 }));
      }
    });
    req.on('error', reject);
  });
}

// ── Responses & errors ────────────────────────────────────────────────────────

export function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  const text = JSON.stringify(payload);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(text);
}

interface AppError {
  httpStatus?: number;
  message?: string;
  fields?: Record<string, string>;
}

function handleError(res: ServerResponse, err: unknown, path: string): void {
  const e = (err ?? {}) as AppError;
  const status = typeof e.httpStatus === 'number' ? e.httpStatus : 500;
  const message = e.message || 'Internal server error';
  if (status >= 500) log.error(`${status} ${path}:`, message);
  const payload: Record<string, unknown> = { error: message };
  if (e.fields) payload.fields = e.fields; // validation detail
  if (res.headersSent || res.writableEnded) return;
  sendJson(res, status, payload);
}
