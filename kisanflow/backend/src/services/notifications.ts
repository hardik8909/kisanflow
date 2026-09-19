import { all, get, run } from '../db/connection.ts';
import { newNotificationId } from '../utils/id.ts';
import { nowIso } from '../utils/time.ts';
import { bus } from '../realtime/bus.ts';
import type { NotificationRow, NotificationType } from '../types.ts';

/**
 * Create an in-app notification and broadcast it live. Designed so a future
 * SMS/WhatsApp adapter can hook in here (one place, one shape) without touching
 * callers — see docs in README "Future enhancements".
 */
export function createNotification(
  farmerId: string,
  type: NotificationType,
  title: string,
  message: string,
): NotificationRow {
  const row: NotificationRow = {
    id: newNotificationId(),
    farmer_id: farmerId,
    type,
    title,
    message,
    read: 0,
    created_at: nowIso(),
  };
  run(
    `INSERT INTO notifications(id,farmer_id,type,title,message,read,created_at) VALUES(?,?,?,?,?,?,?)`,
    row.id,
    row.farmer_id,
    row.type,
    row.title,
    row.message,
    row.read,
    row.created_at,
  );
  bus.publish({ type: 'notification', farmerId, payload: serialize(row) });
  return row;
}

export interface NotificationView {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

function serialize(row: NotificationRow): NotificationView {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    message: row.message,
    read: Boolean(row.read),
    createdAt: row.created_at,
  };
}

export function listNotifications(farmerId: string): NotificationView[] {
  return all<NotificationRow>(
    `SELECT * FROM notifications WHERE farmer_id = ? ORDER BY created_at DESC LIMIT 50`,
    farmerId,
  ).map(serialize);
}

export function unreadCount(farmerId: string): number {
  return (
    get<{ n: number }>(`SELECT COUNT(*) AS n FROM notifications WHERE farmer_id = ? AND read = 0`, farmerId)?.n ?? 0
  );
}

export function markRead(id: string): void {
  run(`UPDATE notifications SET read = 1 WHERE id = ?`, id);
}

export function markAllRead(farmerId: string): void {
  run(`UPDATE notifications SET read = 1 WHERE farmer_id = ?`, farmerId);
}
