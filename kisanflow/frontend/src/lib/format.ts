// -----------------------------------------------------------------------------
// Formatting helpers — a single source of truth for how KisanFlow renders
// times, waits, money, tokens and relative timestamps. Keeping these here means
// "12:00 PM", "~1 hr 5 min" and "₹60,600" look identical everywhere.
// -----------------------------------------------------------------------------

/** "10:00" (24h) → "10:00 AM". Leaves anything unexpected untouched. */
export function formatClock(hhmm: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) return hhmm;
  let h = Number(m[1]);
  const min = m[2];
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${min} ${ampm}`;
}

/** "08:00"–"09:00" → "8:00 – 9:00 AM"-ish (shows both clock labels). */
export function formatSlotRange(start: string, end: string): string {
  return `${formatClock(start)} – ${formatClock(end)}`;
}

/** Minutes → a friendly wait string: "under 5 min", "25 min", "1 hr 10 min". */
export function formatWait(min: number): string {
  const m = Math.max(0, Math.round(min));
  if (m === 0) return 'no wait';
  if (m < 5) return 'under 5 min';
  if (m < 60) return `${m} min`;
  const hours = Math.floor(m / 60);
  const rem = m % 60;
  if (rem === 0) return `${hours} hr`;
  return `${hours} hr ${rem} min`;
}

/** Compact wait for tight spaces: "25m", "1h", "1h10m". */
export function formatWaitShort(min: number): string {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m}m`;
  const hours = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `${hours}h` : `${hours}h${rem}m`;
}

/** Indian-format rupees, no paise: 60600 → "₹60,600". */
export function formatRupees(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

/** Quintals with a unit: 25 → "25 quintals", 1 → "1 quintal". */
export function formatQuintals(q: number): string {
  const n = Number(q);
  return `${n % 1 === 0 ? n : n.toFixed(1)} ${n === 1 ? 'quintal' : 'quintals'}`;
}

/** Distance: 12.4 → "12.4 km". */
export function formatKm(km?: number): string {
  if (km === undefined || km === null) return '—';
  return `${km} km`;
}

/** ISO timestamp → short local time "3:42 PM". */
export function formatTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
}

/** ISO timestamp → "just now", "3 min ago", "2 hr ago", or a date. */
export function formatRelative(iso: string | null | undefined): string {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const secs = Math.round((Date.now() - then) / 1000);
  if (secs < 10) return 'just now';
  if (secs < 60) return `${secs}s ago`;
  const mins = Math.round(secs / 60);
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  const days = Math.round(hrs / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/** Human date "Wed, 10 Sep" from an ISO date (YYYY-MM-DD) or timestamp. */
export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** Mask a mobile number for display: "9876500011" → "98765 00011". */
export function formatMobile(mobile: string): string {
  const digits = mobile.replace(/\D/g, '');
  return digits.length === 10 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : mobile;
}

/** First initial(s) for an avatar chip: "Ramesh Kumar" → "RK". */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
