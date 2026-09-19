// -----------------------------------------------------------------------------
// Toast notifications — lightweight, dependency-free feedback for actions the
// user takes (slot booked, farmer checked in, payment released) and for errors.
// A provider holds the queue; `useToast()` gives any component a `push` fn.
// Toasts auto-dismiss and respect reduced-motion.
// -----------------------------------------------------------------------------

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';

type ToastTone = 'success' | 'error' | 'info';

interface Toast {
  id: number;
  tone: ToastTone;
  title: string;
  message?: string;
}

interface ToastContextValue {
  push: (toast: { tone?: ToastTone; title: string; message?: string; duration?: number }) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TONE_META: Record<ToastTone, { icon: typeof CheckCircle2; ring: string; iconColor: string }> = {
  success: { icon: CheckCircle2, ring: 'ring-forest-200', iconColor: 'text-forest-600' },
  error: { icon: XCircle, ring: 'ring-[#f1c9bc]', iconColor: 'text-status-high' },
  info: { icon: Info, ring: 'ring-wheat-200', iconColor: 'text-wheat-600' },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const push = useCallback<ToastContextValue['push']>(
    ({ tone = 'info', title, message, duration = 4200 }) => {
      const id = nextId.current++;
      setToasts((list) => [...list, { id, tone, title, message }]);
      window.setTimeout(() => dismiss(id), duration);
    },
    [dismiss],
  );

  const value = useMemo(() => ({ push }), [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[100] flex flex-col items-center gap-2 p-4 sm:items-end sm:p-6">
        {toasts.map((t) => {
          const meta = TONE_META[t.tone];
          const Icon = meta.icon;
          return (
            <div
              key={t.id}
              role="status"
              className={`kf-panel pointer-events-auto flex w-full max-w-sm animate-fade-in items-start gap-3 p-3.5 ring-1 ${meta.ring}`}
            >
              <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${meta.iconColor}`} aria-hidden />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-ink">{t.title}</div>
                {t.message ? <div className="mt-0.5 text-sm text-ink-muted">{t.message}</div> : null}
              </div>
              <button
                onClick={() => dismiss(t.id)}
                className="rounded p-0.5 text-ink-faint hover:text-ink-soft"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within a ToastProvider');
  return ctx;
}
