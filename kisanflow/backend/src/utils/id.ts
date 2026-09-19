import crypto from 'node:crypto';

/** Short, URL-safe, human-readable-ish random suffix. */
function suffix(len = 6): string {
  return crypto.randomBytes(16).toString('base64url').replace(/[^a-zA-Z0-9]/g, '').slice(0, len).toUpperCase();
}

export const newFarmerId = () => `FR-${suffix(6)}`;
export const newBookingId = () => `BK-${suffix(6)}`;
export const newSlotId = () => `SL-${suffix(6)}`;
export const newQueueId = () => `QE-${suffix(6)}`;
export const newEventId = () => `EV-${suffix(8)}`;
export const newNotificationId = () => `NT-${suffix(8)}`;
export const newCentreId = (code: string) => `CTR-${code}`;

/**
 * Human-facing procurement token, e.g. "KF-1042".
 * Tokens are globally unique and issued sequentially from a counter table.
 */
export const formatToken = (seq: number) => `KF-${seq}`;
