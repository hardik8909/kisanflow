import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { IncomingMessage, ServerResponse } from 'node:http';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Serves the frontend's built assets when deployed as a single service
 * (backend/src/http -> backend/src -> backend -> kisanflow -> frontend/dist).
 * In local dev this directory doesn't exist (Vite serves the frontend on its
 * own port instead), so `HAS_BUILD` is false and every request just falls
 * through to the API router unchanged.
 */
const PUBLIC_DIR = path.resolve(__dirname, '..', '..', '..', 'frontend', 'dist');
const HAS_BUILD = fs.existsSync(path.join(PUBLIC_DIR, 'index.html'));

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

/**
 * Serve the built frontend for non-API GET requests, with SPA fallback to
 * `index.html` for client-side routes (e.g. `/app`, `/official`). Returns
 * `true` if the request was handled, `false` to let the API router take it.
 */
export function tryServeStatic(req: IncomingMessage, res: ServerResponse): boolean {
  if (!HAS_BUILD) return false;
  if ((req.method ?? 'GET').toUpperCase() !== 'GET') return false;

  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  } catch {
    return false;
  }
  if (pathname.startsWith('/api/')) return false;

  const requested = path.normalize(path.join(PUBLIC_DIR, pathname));
  const isInsidePublicDir = requested === PUBLIC_DIR || requested.startsWith(PUBLIC_DIR + path.sep);
  const filePath =
    isInsidePublicDir && fs.existsSync(requested) && fs.statSync(requested).isFile()
      ? requested
      : path.join(PUBLIC_DIR, 'index.html');

  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME[ext] ?? 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
  return true;
}
