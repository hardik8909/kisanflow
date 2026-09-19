// -----------------------------------------------------------------------------
// Brand mark — the KisanFlow logo. A sprout rising from a token/queue dot,
// echoing the favicon: agriculture (the sprout) meeting orderly service (the
// dot at its base). Scales cleanly and inherits currentColor where sensible.
// -----------------------------------------------------------------------------

export function LogoMark({ className, size = 32 }: { className?: string; size?: number }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <rect width="32" height="32" rx="7" fill="#123422" />
      <path d="M16 24V13" stroke="#e6cf94" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M16 15c-3.2 0-5-2-5-5 3.2 0 5 2 5 5Z" fill="#4f8567" />
      <path d="M16 12c0-3 2-5 5-5 0 3-2 5-5 5Z" fill="#7ea98f" />
      <circle cx="16" cy="24" r="1.8" fill="#e6cf94" />
    </svg>
  );
}

export function Wordmark({
  className,
  size = 32,
  subtitle,
  tone = 'dark',
}: {
  className?: string;
  size?: number;
  subtitle?: string;
  tone?: 'dark' | 'light';
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className ?? ''}`}>
      <LogoMark size={size} />
      <span className="leading-none">
        <span
          className={`block text-[1.15rem] font-bold tracking-tight ${tone === 'light' ? 'text-white' : 'text-forest-800'}`}
        >
          Kisan<span className={tone === 'light' ? 'text-wheat-200' : 'text-forest-500'}>Flow</span>
        </span>
        {subtitle ? (
          <span className={`mt-0.5 block text-[0.65rem] font-medium ${tone === 'light' ? 'text-forest-100/80' : 'text-ink-muted'}`}>
            {subtitle}
          </span>
        ) : null}
      </span>
    </span>
  );
}
