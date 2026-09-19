// -----------------------------------------------------------------------------
// NotificationBell — the farmer's alerts. Shows an unread count and a dropdown
// of recent messages (slot confirmed, proceed to counter, payment released).
// Backed by the notifications query, which the realtime layer invalidates the
// instant the backend pushes a new one — so the badge updates live.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { Bell, Check, CreditCard, Info, ListChecks, Ticket } from 'lucide-react';
import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications } from '../lib/hooks';
import { formatRelative } from '../lib/format';
import type { NotificationType } from '../lib/types';
import { cn } from './ui';

const TYPE_ICON: Record<NotificationType, typeof Bell> = {
  booking: Ticket,
  queue: ListChecks,
  status: Info,
  payment: CreditCard,
  system: Info,
};

export function NotificationBell({ farmerId }: { farmerId: string }) {
  const { data } = useNotifications(farmerId);
  const markRead = useMarkNotificationRead(farmerId);
  const markAll = useMarkAllNotificationsRead(farmerId);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const unread = data?.unread ?? 0;
  const items = data?.notifications ?? [];

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-card p-2 text-ink-soft transition-colors hover:bg-forest-50 hover:text-forest-700"
        aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Bell className="h-5 w-5" />
        {unread > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-status-high px-1 font-mono text-[0.6rem] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div role="menu" className="kf-panel absolute right-0 z-50 mt-2 w-80 animate-fade-in overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div className="text-sm font-semibold text-ink">Notifications</div>
            {unread > 0 ? (
              <button
                onClick={() => markAll.mutate()}
                className="inline-flex items-center gap-1 text-xs font-medium text-forest-600 hover:text-forest-700"
              >
                <Check className="h-3.5 w-3.5" /> Mark all read
              </button>
            ) : null}
          </div>

          <div className="max-h-96 overflow-y-auto">
            {items.length === 0 ? (
              <div className="px-4 py-10 text-center text-sm text-ink-muted">No notifications yet.</div>
            ) : (
              items.map((n) => {
                const Icon = TYPE_ICON[n.type];
                return (
                  <button
                    key={n.id}
                    onClick={() => !n.read && markRead.mutate(n.id)}
                    className={cn(
                      'flex w-full items-start gap-3 border-b border-line px-4 py-3 text-left transition-colors last:border-0 hover:bg-paper',
                      !n.read && 'bg-forest-50/50',
                    )}
                  >
                    <span
                      className={cn(
                        'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
                        n.read ? 'bg-line/60 text-ink-muted' : 'bg-forest-100 text-forest-700',
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-ink">{n.title}</span>
                        {!n.read ? <span className="h-2 w-2 shrink-0 rounded-full bg-forest-500" aria-hidden /> : null}
                      </span>
                      <span className="mt-0.5 block text-xs text-ink-muted">{n.message}</span>
                      <span className="mt-1 block text-[0.7rem] text-ink-faint">{formatRelative(n.createdAt)}</span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
