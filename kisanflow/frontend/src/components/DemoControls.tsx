// -----------------------------------------------------------------------------
// DemoControls — a presenter's control panel for the live simulation. Lets
// whoever is demoing KisanFlow start/pause the background simulation, advance
// the queue one step on demand, and reset to the seeded scenario. Kept in a
// small popover so it's out of the way until needed.
//
// These map straight onto the backend's /api/demo/* endpoints, so "Advance one
// step" genuinely ticks the server and every connected screen updates at once.
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Pause, Play, RotateCcw, SlidersHorizontal, StepForward } from 'lucide-react';
import { useDemoControls } from '../lib/hooks';
import { useDemoState } from '../lib/hooks';
import { useToast } from './toast';
import { Spinner, cn } from './ui';

export function DemoControls({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const { data: state } = useDemoState();
  const { setMode, reset, tick } = useDemoControls();
  const { push } = useToast();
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

  const running = state?.simulationRunning ?? false;

  const triggerCls =
    tone === 'dark'
      ? 'border-forest-500/40 bg-forest-700/40 text-forest-50 hover:bg-forest-700/70'
      : 'border-line-strong bg-white text-ink-soft hover:border-forest-300 hover:text-forest-700';

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className={cn('inline-flex items-center gap-2 rounded-card border px-3 py-2 text-xs font-semibold transition-colors', triggerCls)}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" />
        Demo
        {running ? <span className="kf-live-dot" aria-hidden /> : null}
        <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} />
      </button>

      {open ? (
        <div
          role="menu"
          className="kf-panel absolute right-0 z-50 mt-2 w-72 animate-fade-in p-4"
        >
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold text-ink">Live simulation</div>
            <span
              className={cn(
                'kf-badge',
                running ? 'bg-forest-50 text-forest-700 ring-1 ring-forest-100' : 'bg-line/60 text-ink-muted ring-1 ring-line-strong',
              )}
            >
              {running ? 'Running' : 'Paused'}
            </span>
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            Farmers arrive, get called to counters, and finish automatically. Drive it manually below.
          </p>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              className={cn('kf-btn kf-btn-sm', running ? 'kf-btn-secondary' : 'kf-btn-primary')}
              onClick={() =>
                setMode.mutate(!running, {
                  onSuccess: () => push({ tone: 'info', title: running ? 'Simulation paused' : 'Simulation running' }),
                })
              }
              disabled={setMode.isPending}
            >
              {setMode.isPending ? <Spinner className="h-3.5 w-3.5" /> : running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {running ? 'Pause' : 'Run'}
            </button>

            <button
              className="kf-btn-secondary kf-btn-sm"
              onClick={() => tick.mutate(undefined, { onSuccess: () => push({ tone: 'info', title: 'Advanced one step' }) })}
              disabled={tick.isPending}
            >
              {tick.isPending ? <Spinner className="h-3.5 w-3.5" /> : <StepForward className="h-3.5 w-3.5" />}
              Step
            </button>
          </div>

          <button
            className="kf-btn-ghost kf-btn-sm mt-2 w-full justify-center text-status-high hover:bg-[#fbeae4]"
            onClick={() =>
              reset.mutate(undefined, {
                onSuccess: () => {
                  push({ tone: 'success', title: 'Demo reset', message: 'Seeded scenario restored.' });
                  setOpen(false);
                },
              })
            }
            disabled={reset.isPending}
          >
            {reset.isPending ? <Spinner className="h-3.5 w-3.5" /> : <RotateCcw className="h-3.5 w-3.5" />}
            Reset to seeded scenario
          </button>
        </div>
      ) : null}
    </div>
  );
}
