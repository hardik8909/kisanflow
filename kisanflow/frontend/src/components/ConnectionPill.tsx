// -----------------------------------------------------------------------------
// ConnectionPill — a compact, honest readout of the realtime stream's health.
// Green "Live" when the SSE connection is open, amber "Reconnecting" during a
// blip, grey "Offline" when closed. This is the visible proof that the UI is
// driven by real backend events, not a timer.
// -----------------------------------------------------------------------------

import { useRealtime } from '../lib/realtime';
import { cn } from './ui';

export function ConnectionPill({ className }: { className?: string }) {
  const { state } = useRealtime();

  const map = {
    open: { label: 'Live', dot: 'bg-status-normal', text: 'text-forest-700', ring: 'ring-forest-100 bg-forest-50', pulse: true },
    connecting: { label: 'Reconnecting', dot: 'bg-status-busy', text: 'text-wheat-700', ring: 'ring-wheat-100 bg-wheat-50', pulse: false },
    closed: { label: 'Offline', dot: 'bg-status-closed', text: 'text-ink-muted', ring: 'ring-line-strong bg-line/40', pulse: false },
  }[state];

  return (
    <span
      className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1', map.ring, map.text, className)}
      title={`Realtime stream: ${map.label}`}
    >
      {map.pulse ? (
        <span className="kf-live-dot" aria-hidden />
      ) : (
        <span className={cn('h-2 w-2 rounded-full', map.dot)} aria-hidden />
      )}
      {map.label}
    </span>
  );
}
