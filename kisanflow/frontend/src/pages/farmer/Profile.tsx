// -----------------------------------------------------------------------------
// Profile — the farmer's account view. The prototype has no edit endpoint, so
// this is a clear read-only summary of who is signed in, a plain-language value
// estimate for their crop at MSP, their recent alerts, and a way to sign out.
// -----------------------------------------------------------------------------

import { useNavigate } from 'react-router-dom';
import {
  Bell,
  IndianRupee,
  LogOut,
  MapPin,
  Phone,
  Sprout,
  Wheat,
} from 'lucide-react';
import { useFarmerSession } from '../../lib/session';
import { useNotifications } from '../../lib/hooks';
import { EmptyState, cn } from '../../components/ui';
import { CROP_MSP } from '../../lib/constants';
import { formatMobile, formatQuintals, formatRelative, formatRupees, initials } from '../../lib/format';

function Detail({ icon: Icon, label, value }: { icon: typeof MapPin; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 py-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-card bg-forest-50 text-forest-600">
        <Icon className="h-4 w-4" />
      </div>
      <div>
        <div className="text-xs text-ink-muted">{label}</div>
        <div className="text-sm font-medium text-ink">{value}</div>
      </div>
    </div>
  );
}

export default function FarmerProfile() {
  const { farmer, signOut } = useFarmerSession();
  const navigate = useNavigate();
  const { data: notifData } = useNotifications(farmer?.id);

  if (!farmer) return null;
  const value = CROP_MSP[farmer.crop] * farmer.quantity;
  const recent = notifData?.notifications.slice(0, 5) ?? [];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold tracking-tight text-forest-900">My profile</h1>

      {/* Identity */}
      <div className="kf-card p-5">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-forest-600 font-mono text-lg font-semibold text-white">
            {initials(farmer.name)}
          </span>
          <div>
            <div className="text-lg font-semibold text-ink">{farmer.name}</div>
            <div className="text-sm text-ink-muted">
              {farmer.village}, {farmer.district}
            </div>
          </div>
        </div>

        <div className="mt-2 divide-y divide-line">
          <Detail icon={Phone} label="Mobile" value={`+91 ${formatMobile(farmer.mobile)}`} />
          <Detail icon={MapPin} label="Location" value={`${farmer.village}, ${farmer.district}, ${farmer.state}`} />
          <Detail icon={Wheat} label="Crop" value={farmer.crop} />
          <Detail icon={Sprout} label="Quantity to sell" value={formatQuintals(farmer.quantity)} />
        </div>
      </div>

      {/* Value estimate */}
      <div className="flex items-center justify-between rounded-card border border-forest-200 bg-forest-50 p-5">
        <div className="flex items-center gap-3">
          <div className="rounded-card bg-forest-600 p-2.5 text-white">
            <IndianRupee className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-forest-900">Estimated value at MSP</div>
            <div className="text-xs text-forest-700/80">
              {formatQuintals(farmer.quantity)} of {farmer.crop} at {formatRupees(CROP_MSP[farmer.crop])}/quintal ·
              illustrative demo figure
            </div>
          </div>
        </div>
        <div className="font-mono text-2xl font-bold text-forest-800">{formatRupees(value)}</div>
      </div>

      {/* Recent alerts */}
      <div className="kf-card p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
          <Bell className="h-4 w-4 text-forest-500" /> Recent alerts
        </h2>
        {recent.length ? (
          <ul className="divide-y divide-line">
            {recent.map((n) => (
              <li key={n.id} className="flex items-start justify-between gap-3 py-2.5">
                <div>
                  <div className={cn('text-sm', n.read ? 'text-ink-soft' : 'font-semibold text-ink')}>{n.title}</div>
                  <div className="text-xs text-ink-muted">{n.message}</div>
                </div>
                <span className="shrink-0 whitespace-nowrap text-xs text-ink-faint">{formatRelative(n.createdAt)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No alerts yet" description="Booking and queue updates will show up here." icon={<Bell className="h-7 w-7" />} />
        )}
      </div>

      {/* Sign out */}
      <button
        onClick={() => {
          signOut();
          navigate('/');
        }}
        className="kf-btn-secondary w-full text-status-high hover:border-status-high"
      >
        <LogOut className="h-4 w-4" /> Sign out
      </button>
      <p className="text-center text-xs text-ink-muted">
        The prototype keeps you signed in on this device only. Signing out clears it.
      </p>
    </div>
  );
}
