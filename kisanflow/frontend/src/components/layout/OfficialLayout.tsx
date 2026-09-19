// -----------------------------------------------------------------------------
// OfficialLayout — the shell for the procurement authority's control room
// (/official/*). A deep-forest sidebar spine carries the navigation on desktop;
// on smaller screens it collapses to a scrollable top nav. The top bar exposes
// the realtime status and the presenter's demo controls.
// -----------------------------------------------------------------------------

import { Link, NavLink, Outlet } from 'react-router-dom';
import { BarChart3, Building2, LayoutDashboard, ArrowLeft } from 'lucide-react';
import { Wordmark } from '../brand';
import { ConnectionPill } from '../ConnectionPill';
import { DemoControls } from '../DemoControls';
import { cn } from '../ui';

const NAV = [
  { to: '/official', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/official/centres', label: 'Centres', icon: Building2, end: false },
  { to: '/official/analytics', label: 'Analytics', icon: BarChart3, end: false },
];

export function OfficialLayout() {
  return (
    <div className="min-h-screen bg-paper lg:flex">
      {/* Sidebar (desktop) */}
      <aside className="hidden w-64 shrink-0 flex-col bg-forest-800 lg:flex">
        <div className="border-b border-forest-700/60 px-5 py-5">
          <Link to="/official" aria-label="KisanFlow">
            <Wordmark size={30} tone="light" subtitle="Procurement control room" />
          </Link>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-card px-3.5 py-2.5 text-sm font-medium transition-colors',
                    isActive ? 'bg-forest-600 text-white shadow-sm' : 'text-forest-100/80 hover:bg-forest-700/60 hover:text-white',
                  )
                }
              >
                <Icon className="h-4.5 w-4.5" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>
        <div className="border-t border-forest-700/60 p-3">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-card px-3.5 py-2.5 text-sm font-medium text-forest-100/70 transition-colors hover:bg-forest-700/60 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" /> Back to farmer app
          </Link>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-40 border-b border-line bg-paper/85 backdrop-blur">
          <div className="flex h-16 items-center justify-between gap-4 px-5 sm:px-8">
            {/* Mobile brand */}
            <Link to="/official" className="lg:hidden" aria-label="KisanFlow">
              <Wordmark size={28} />
            </Link>
            <div className="hidden text-sm font-medium text-ink-muted lg:block">Procurement authority · Haryana</div>
            <div className="flex items-center gap-2.5">
              <ConnectionPill />
              <DemoControls />
            </div>
          </div>

          {/* Mobile nav */}
          <nav className="flex gap-1 overflow-x-auto border-t border-line px-4 py-2 lg:hidden">
            {NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex shrink-0 items-center gap-2 rounded-card px-3 py-1.5 text-sm font-medium',
                      isActive ? 'bg-forest-600 text-white' : 'text-ink-soft hover:bg-forest-50',
                    )
                  }
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
        </header>

        <main className="flex-1 px-5 py-6 sm:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
