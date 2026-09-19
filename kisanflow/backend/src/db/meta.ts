import { get, run } from './connection.ts';

interface MetaRow {
  value: string;
}

/** Read a meta value by key. */
export function getMeta(key: string): string | undefined {
  return get<MetaRow>('SELECT value FROM meta WHERE key = ?', key)?.value;
}

/** Upsert a meta value. */
export function setMeta(key: string, value: string): void {
  run(
    `INSERT INTO meta(key, value) VALUES(?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    key,
    String(value),
  );
}

// ---- Demo mode -------------------------------------------------------------

export function getDemoMode(): boolean {
  return getMeta('demo_mode') === 'on';
}

export function setDemoMode(on: boolean): void {
  setMeta('demo_mode', on ? 'on' : 'off');
}

// ---- Token sequence --------------------------------------------------------

/**
 * Atomically allocate the next global token number. Tokens are rendered as
 * "KF-<seq>" and are globally unique across all centres.
 */
export function nextTokenSeq(): number {
  const current = Number(getMeta('token_seq') ?? '1000');
  const next = current + 1;
  setMeta('token_seq', String(next));
  return next;
}
