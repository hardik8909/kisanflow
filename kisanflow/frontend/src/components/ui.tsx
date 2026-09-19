// -----------------------------------------------------------------------------
// UI kit — small, presentational building blocks shared across pages. These own
// the visual grammar (badges, cards, empty/loading/error states, the token chip,
// the live indicator) so screens stay declarative and consistent.
// -----------------------------------------------------------------------------

import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { AlertTriangle, Inbox, Loader2, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { CENTRE_STATUS, CENTRE_STATUS_SHORT, QUEUE_STATUS } from '../lib/constants';
import type { CentreStatus, QueueStatus } from '../lib/types';

/** Merge Tailwind classes with correct override precedence. */
export function cn(...inputs: Parameters<typeof clsx>): string {
  return twMerge(clsx(inputs));
}

// ── Token chip ────────────────────────────────────────────────────────────────

export function Token({ value, className }: { value: string; className?: string }) {
  return <span className={cn('kf-token', className)}>{value}</span>;
}

// ── Status badges ───────────────────────────────────────────────────────────

export function CentreStatusBadge({ status, short = false }: { status: CentreStatus; short?: boolean }) {
  const meta = CENTRE_STATUS[status];
  return (
    <span className={cn('kf-badge', meta.soft)}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: meta.hex }} />
      {short ? CENTRE_STATUS_SHORT[status] : meta.label}
    </span>
  );
}

export function QueueStatusBadge({ status }: { status: QueueStatus }) {
  const meta = QUEUE_STATUS[status];
  return <span className={cn('kf-badge', meta.soft)}>{meta.label}</span>;
}

// ── Live indicator ────────────────────────────────────────────────────────────

export function LiveDot({ label, className }: { label?: string; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-xs font-medium text-ink-muted', className)}>
      <span className="kf-live-dot" aria-hidden />
      {label ?? 'Live'}
    </span>
  );
}

// ── Metric / stat ─────────────────────────────────────────────────────────────

export function Stat({
  label,
  value,
  sub,
  accent,
  className,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  accent?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('kf-card p-4', className)}>
      <div className="text-xs font-medium uppercase tracking-wide text-ink-muted">{label}</div>
      <div className={cn('mt-1 font-mono text-2xl font-semibold tabular-nums', accent ? 'text-forest-600' : 'text-ink')}>
        {value}
      </div>
      {sub ? <div className="mt-0.5 text-xs text-ink-muted">{sub}</div> : null}
    </div>
  );
}

// ── Section header ────────────────────────────────────────────────────────────

export function SectionHeader({
  title,
  description,
  action,
  eyebrow,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow ? <div className="kf-eyebrow mb-1">{eyebrow}</div> : null}
        <h2 className="text-lg font-semibold tracking-tight text-ink">{title}</h2>
        {description ? <p className="mt-0.5 max-w-prose text-sm text-ink-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

// ── Loading / empty / error states ────────────────────────────────────────────

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('animate-spin', className)} aria-hidden />;
}

export function LoadingBlock({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-sm text-ink-muted">
      <Spinner className="h-4 w-4" />
      {label}
    </div>
  );
}

export function SkeletonRows({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn('space-y-2.5', className)}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="kf-skeleton h-12 w-full" />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-dashed border-line-strong bg-white/60 px-6 py-12 text-center">
      <div className="mb-3 text-ink-faint">{icon ?? <Inbox className="h-8 w-8" aria-hidden />}</div>
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {description ? <p className="mt-1 max-w-sm text-sm text-ink-muted">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-[#f1c9bc] bg-[#fbeae4] px-6 py-10 text-center">
      <AlertTriangle className="mb-3 h-7 w-7 text-status-high" aria-hidden />
      <h3 className="text-sm font-semibold text-[#8f2f14]">Something went wrong</h3>
      <p className="mt-1 max-w-sm text-sm text-[#8f2f14]/80">{message ?? 'Please try again in a moment.'}</p>
      {onRetry ? (
        <button className="kf-btn-secondary kf-btn-sm mt-4" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" /> Try again
        </button>
      ) : null}
    </div>
  );
}

// ── Progress bar (capacity / utilization) ──────────────────────────────────────

export function ProgressBar({ value, tone = 'forest' }: { value: number; tone?: 'forest' | 'wheat' | 'high' }) {
  const pct = Math.max(0, Math.min(100, value));
  const bar = tone === 'high' ? 'bg-status-high' : tone === 'wheat' ? 'bg-wheat-500' : 'bg-forest-500';
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-line">
      <div className={cn('h-full rounded-full transition-[width] duration-500', bar)} style={{ width: `${pct}%` }} />
    </div>
  );
}
