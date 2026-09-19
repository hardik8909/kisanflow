// -----------------------------------------------------------------------------
// AnimatedNumber — briefly highlights when its value changes, so a live figure
// that just moved (queue length, position, completed count) draws the eye
// without any layout shift. Motion is a short background flash, and it's the
// only non-user-triggered motion we use on data — deliberately, to signal
// "this just updated from the backend."
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { cn } from './ui';

export function AnimatedNumber({
  value,
  className,
  format,
}: {
  value: number;
  className?: string;
  format?: (n: number) => string;
}) {
  const [flash, setFlash] = useState(false);
  const prev = useRef(value);

  useEffect(() => {
    if (prev.current !== value) {
      prev.current = value;
      setFlash(true);
      const t = window.setTimeout(() => setFlash(false), 900);
      return () => window.clearTimeout(t);
    }
  }, [value]);

  return (
    <span className={cn('inline-block rounded px-0.5 tabular-nums', flash && 'animate-count-flash', className)}>
      {format ? format(value) : value}
    </span>
  );
}
