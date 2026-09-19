// -----------------------------------------------------------------------------
// LiveCentreBoard — a compact, live-updating table of every procurement centre:
// its load status, the token being served right now, how many are still queued,
// and the current walk-in wait. It reads the centres query (invalidated by the
// realtime stream), so the numbers move on their own as the backend does. This
// is KisanFlow's signature "it's actually working" surface, reused on the
// landing hero and the official overview.
// -----------------------------------------------------------------------------

import { Link } from 'react-router-dom';
import { useCentres } from '../lib/hooks';
import { formatWaitShort } from '../lib/format';
import type { CentreView } from '../lib/types';
import { CENTRE_STATUS } from '../lib/constants';
import { AnimatedNumber } from './AnimatedNumber';
import { LiveDot, SkeletonRows, Token, cn } from './ui';

function Row({ centre, linkTo }: { centre: CentreView; linkTo?: string }) {
  const meta = CENTRE_STATUS[centre.status];
  const body = (
    <>
      <div className="flex min-w-0 items-center gap-3">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: meta.hex }} aria-hidden />
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-ink">{centre.name}</div>
          <div className="truncate text-xs text-ink-muted">{centre.district}</div>
        </div>
      </div>

      <div className="hidden text-center sm:block">
        {centre.nowServingToken ? (
          <Token value={centre.nowServingToken} />
        ) : (
          <span className="text-xs text-ink-faint">{centre.isOpen ? 'Idle' : 'Closed'}</span>
        )}
      </div>

      <div className="text-right">
        <AnimatedNumber value={centre.queueLength} className="font-mono text-sm font-semibold text-ink" />
        <div className="text-[0.7rem] text-ink-muted">in queue</div>
      </div>

      <div className="w-16 text-right">
        <div className="font-mono text-sm font-semibold text-forest-700">
          {centre.isOpen ? formatWaitShort(centre.estimatedWaitMin) : '—'}
        </div>
        <div className="text-[0.7rem] text-ink-muted">wait</div>
      </div>
    </>
  );

  const cls = 'grid grid-cols-[1fr_auto_auto] items-center gap-3 px-4 py-3 sm:grid-cols-[1fr_5rem_auto_4rem]';
  return linkTo ? (
    <Link to={linkTo} className={cn(cls, 'transition-colors hover:bg-paper')}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function LiveCentreBoard({
  title = 'Procurement centres',
  linkBase,
  className,
}: {
  title?: string;
  /** If set, each row links to `${linkBase}/${centreId}`. */
  linkBase?: string;
  className?: string;
}) {
  const { data: centres, isLoading } = useCentres();

  return (
    <div className={cn('kf-panel overflow-hidden', className)}>
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        <LiveDot />
      </div>
      {isLoading ? (
        <div className="p-4">
          <SkeletonRows rows={5} />
        </div>
      ) : (
        <div className="divide-y divide-line">
          {(centres ?? []).map((c) => (
            <Row key={c.id} centre={c} linkTo={linkBase ? `${linkBase}/${c.id}` : undefined} />
          ))}
        </div>
      )}
    </div>
  );
}
