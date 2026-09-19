import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from '../config.ts';
import { log } from '../utils/logger.ts';

// Ensure the data directory exists before opening the database file.
const dir = path.dirname(config.databaseFile);
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

/**
 * Single shared SQLite connection using Node's built-in `node:sqlite`.
 * Synchronous access keeps the booking/queue logic simple, transactional and
 * race-free, and requires no native module compilation — ideal for a reliable
 * demo that must "just run".
 */
export const db = new DatabaseSync(config.databaseFile);

/**
 * Prefer WAL (better read concurrency while the simulation writes), but some
 * filesystems — network shares, certain container/overlay mounts common in
 * low-infrastructure deployments — reject WAL's shared-memory file with a disk
 * I/O error. Fall back to the standard rollback journal so the app always boots.
 */
function setJournalMode(): void {
  for (const mode of ['WAL', 'DELETE', 'MEMORY']) {
    try {
      db.exec(`PRAGMA journal_mode = ${mode};`);
      if (mode !== 'WAL') log.warn(`WAL unavailable on this filesystem; using journal_mode=${mode}.`);
      return;
    } catch {
      // try the next, more conservative mode
    }
  }
}
setJournalMode();
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA busy_timeout = 5000;');

log.info('SQLite database opened at', config.databaseFile);

type Params = unknown[];

/** Execute a write statement. Returns changes + last insert rowid. */
export function run(sql: string, ...params: Params): { changes: number; lastInsertRowid: number } {
  const r = db.prepare(sql).run(...(params as never[]));
  return { changes: Number(r.changes), lastInsertRowid: Number(r.lastInsertRowid) };
}

/** Fetch a single row (or undefined). */
export function get<T>(sql: string, ...params: Params): T | undefined {
  return db.prepare(sql).get(...(params as never[])) as T | undefined;
}

/** Fetch all rows. */
export function all<T>(sql: string, ...params: Params): T[] {
  return db.prepare(sql).all(...(params as never[])) as T[];
}

/**
 * Run a function inside a transaction. Rolls back on error so a failed
 * booking never leaves the queue in a half-written state.
 */
export function tx<T>(fn: () => T): T {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
