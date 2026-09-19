// -----------------------------------------------------------------------------
// FarmerLayout — the shell for the farmer-facing portal (/app/*). A calm top
// bar with the brand, primary navigation, the live connection pill, alerts and
// an account menu; on phones the primary nav drops to a thumb-friendly bottom
// tab bar (most farmers will use this on a mobile device).
// -----------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { CalendarClock, ChevronDown, Home, LayoutGrid, LogOut, MapPin, Signal, User } from 'lucide-react';
import { Wordmark } from '../brand';
import { ConnectionPill } from '../ConnectionPill';
import { NotificationBell } from '../NotificationBell';
import { useFarmerSession } from '../../lib/session';
import { initials } from '../../lib/format';
import { cn } from '../ui';

const NAV = [
  { to: '/app', label: 'Dashboard', icon: Home, end: true },
  { to: '/app/centres', label: 'Find a centre', icon: MapPin, end: false },
  { to: '/app/status', label: 'My status', icon: CalendarClock, end: false },
];

export function FarmerLayout() {
  const { farmer, signOut } = useFarmerSession();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [menuOpen]);

  return (
    <div className="min-h-screen bg-paper">
      {/* Top bar */}
      <header className="sticky top-0 z-40 border-b border-line bg-paper/85 backdrop-blur">
        <div className="kf-container flex h-16 items-center justify-between gap-4">
          <Link to="/app" className="shrink-0" aria-label="KisanFlow home">
            <Wordmark size={30} />
          </Link>

          {/* Desktop nav */}
          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'rounded-card px-3.5 py-2 text-sm font-medium transition-colors',
                    isActive ? 'bg-forest-50 text-forest-700' : 'text-ink-soft hover:bg-forest-50/60 hover:text-forest-700',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <ConnectionPill className="hidden sm:inline-flex" />
            {farmer ? <NotificationBell farmerId={farmer.id} /> : null}

            {farmer ? (
              <div className="relative" ref={menuRef}>
                <button
                  onClick={() => setMenuOpen((v) => !v)}
                  className="flex items-center gap-2 rounded-card py-1 pl-1 pr-2 transition-colors hover:bg-forest-50"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-forest-600 font-mono text-xs font-semibold text-white">
                    {initials(farmer.name)}
                  </span>
                  <span className="hidden max-w-[8rem] truncate text-sm font-medium text-ink sm:block">{farmer.name.split(' ')[0]}</span>
                  <ChevronDown className={cn('hidden h-4 w-4 text-ink-muted transition-transform sm:block', menuOpen && 'rotate-180')} />
                </button>

                {menuOpen ? (
                  <div role="menu" className="kf-panel absolute right-0 z-50 mt-2 w-60 animate-fade-in overflow-hidden">
                    <div className="border-b border-line px-4 py-3">
                      <div className="truncate text-sm font-semibold text-ink">{farmer.name}</div>
                      <div className="mt-0.5 truncate text-xs text-ink-muted">
                        {farmer.village}, {farmer.district}
                      </div>
                    </div>
                    <button
                      className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-ink-soft hover:bg-paper"
                      onClick={() => {
                        setMenuOpen(false);
                        navigate('/app/profile');
                      }}
                    >
                      <User className="h-4 w-4 text-ink-muted" /> My profile
                    </button>
                    <button
                      className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-status-high hover:bg-[#fbeae4]"
                      onClick={() => {
                        setMenuOpen(false);
                        signOut();
                        navigate('/');
                      }}
                    >
                      <LogOut className="h-4 w-4" /> Sign out
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <Link to="/register" className="kf-btn-primary kf-btn-sm">
                Register
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Page content */}
      <main className="kf-container py-6 pb-24 md:pb-10">
        <Outlet />
      </main>

      {/* Mobile bottom tabs */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 backdrop-blur md:hidden">
        <div className="grid grid-cols-4">
          {[...NAV, { to: '/app/profile', label: 'Profile', icon: User, end: false }].map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center gap-1 py-2.5 text-[0.7rem] font-medium transition-colors',
                    isActive ? 'text-forest-700' : 'text-ink-muted',
                  )
                }
              >
                <Icon className="h-5 w-5" />
                {item.label}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

/** A slim shell for the public live board — brand + a link into the app. */
export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-line bg-forest-800">
        <div className="kf-container flex h-16 items-center justify-between">
          <Link to="/" aria-label="KisanFlow home">
            <Wordmark size={30} tone="light" />
          </Link>
          <div className="flex items-center gap-3 text-forest-50">
            <span className="hidden items-center gap-1.5 text-xs font-medium text-forest-100/80 sm:inline-flex">
              <Signal className="h-3.5 w-3.5" /> Public display board
            </span>
            <Link to="/app" className="kf-btn-accent kf-btn-sm">
              Open the app
            </Link>
          </div>
        </div>
      </header>
      <main className="kf-container py-6">{children}</main>
    </div>
  );
}
