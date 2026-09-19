// -----------------------------------------------------------------------------
// Book a slot — where the product's core insight becomes concrete. For the chosen
// centre we show the walk-in wait right now versus the wait if you book a given
// slot, because slots are served in order: an early slot at a busy centre can be
// far faster than turning up. Pick a slot, confirm, and you get a digital token
// with your place in line — then a direct path to tracking it.
// -----------------------------------------------------------------------------

import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  Clock4,
  Footprints,
  Info,
  Ticket,
  Users,
} from 'lucide-react';
import { useFarmerSession } from '../../lib/session';
import { useAvailability, useBook, useCentre } from '../../lib/hooks';
import { useToast } from '../../components/toast';
import { ApiError } from '../../lib/api';
import {
  CentreStatusBadge,
  EmptyState,
  ErrorState,
  LoadingBlock,
  SkeletonRows,
  Token,
  cn,
} from '../../components/ui';
import { LiveCentreBoard } from '../../components/LiveCentreBoard';
import { formatKm, formatQuintals, formatSlotRange, formatWait, formatWaitShort } from '../../lib/format';
import type { BookingConfirmation, SlotAvailability } from '../../lib/types';

/** Local YYYY-MM-DD, `offset` days from today (avoids UTC day-shift of toISOString). */
function localDate(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const DATE_CHOICES = [
  { label: 'Today', date: localDate(0) },
  { label: 'Tomorrow', date: localDate(1) },
  { label: 'In 2 days', date: localDate(2) },
];

// When no centre is chosen yet — a quick picker.
function CentrePicker() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-forest-900">Book a slot</h1>
        <p className="mt-1 text-sm text-ink-muted">Choose a centre to see its slots, or compare them first.</p>
      </div>
      <div className="flex">
        <Link to="/app/centres" className="kf-btn-primary">
          Compare & pick the fastest centre <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      <div>
        <h2 className="mb-3 text-sm font-semibold text-ink-soft">Or pick from the live board</h2>
        <LiveCentreBoard title="Tap a centre to book" linkBase="/app/book" />
      </div>
    </div>
  );
}

// Confirmation shown after a successful booking.
function Confirmation({ conf }: { conf: BookingConfirmation }) {
  const b = conf.booking;
  return (
    <div className="mx-auto max-w-lg">
      <div className="kf-panel overflow-hidden">
        <div className="flex items-center gap-2 bg-forest-600 px-5 py-3 text-white">
          <CheckCircle2 className="h-5 w-5 text-wheat-200" />
          <span className="font-semibold">Slot confirmed</span>
        </div>

        {/* The token ticket */}
        <div className="border-b border-dashed border-line bg-forest-50 px-6 py-7 text-center">
          <div className="text-xs font-medium uppercase tracking-wide text-forest-700/70">Your digital token</div>
          <div className="mt-1 font-mono text-5xl font-bold tracking-tight text-forest-800">{b.token}</div>
          <div className="mt-2 text-sm text-forest-800/80">
            {b.centreName} · {formatSlotRange(b.startTime, b.endTime)}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-px bg-line">
          <ConfCell label="Your place" value={`#${conf.estimatedPosition}`} />
          <ConfCell label="Ahead of you" value={String(conf.peopleAhead)} />
          <ConfCell label="Est. wait" value={formatWait(conf.estimatedWaitMin)} />
        </div>

        <div className="space-y-3 p-5">
          <p className="text-sm text-ink-muted">
            We'll alert you before {b.token} is called, so you can time your arrival. Selling{' '}
            {formatQuintals(b.quantity)} of {b.crop}.
          </p>
          <div className="flex gap-2">
            <Link to={`/app/status/${b.id}`} className="kf-btn-primary flex-1">
              Track my token <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/app" className="kf-btn-secondary">
              Dashboard
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function ConfCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white px-3 py-3 text-center">
      <div className="text-xs text-ink-muted">{label}</div>
      <div className="mt-0.5 font-mono text-xl font-semibold text-ink">{value}</div>
    </div>
  );
}

export default function BookSlot() {
  const { centreId } = useParams();
  const { farmer } = useFarmerSession();
  const navigate = useNavigate();
  const { push } = useToast();

  const [date, setDate] = useState<string>(DATE_CHOICES[0].date);
  const [selected, setSelected] = useState<SlotAvailability | null>(null);
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);

  const { data: centre, isLoading: centreLoading, isError: centreError, refetch: refetchCentre } = useCentre(
    centreId,
    farmer ? { farmerId: farmer.id } : undefined,
  );
  const { data: avail, isLoading: slotsLoading } = useAvailability(centreId, date);
  const book = useBook();

  const isToday = date === localDate(0);
  const walkInWait = centre?.estimatedWaitMin ?? 0;

  // The best bookable slot (soonest with space) — used to anchor the insight.
  const bestSlot = useMemo(
    () => avail?.slots.find((s) => !s.isFull) ?? null,
    [avail],
  );

  if (!farmer) return null;
  if (!centreId) return <CentrePicker />;
  if (confirmation) return <Confirmation conf={confirmation} />;

  async function onBook() {
    if (!selected || !centreId) return;
    try {
      const conf = await book.mutateAsync({
        farmerId: farmer!.id,
        centreId,
        slotStart: selected.startTime,
        crop: farmer!.crop,
        quantity: farmer!.quantity,
        date,
      });
      setConfirmation(conf);
      push({ tone: 'success', title: `Token ${conf.booking.token} confirmed`, message: `${conf.peopleAhead} farmers ahead of you.` });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Could not book that slot. Please try another.';
      push({ tone: 'error', title: 'Booking failed', message: msg });
    }
  }

  return (
    <div className="space-y-6">
      <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-forest-700">
        <ChevronLeft className="h-4 w-4" /> Back
      </button>

      {centreError ? (
        <ErrorState message="We couldn't load this centre." onRetry={() => refetchCentre()} />
      ) : centreLoading || !centre ? (
        <LoadingBlock label="Loading centre…" />
      ) : (
        <>
          {/* Centre header */}
          <div className="kf-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-xl font-semibold text-ink">{centre.name}</h1>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
                  <span>{centre.district}</span>
                  {centre.distanceKm !== undefined ? <span>{formatKm(centre.distanceKm)} away</span> : null}
                  <span>
                    {centre.activeCounters}/{centre.totalCounters} counters · opens {centre.openingTime}–{centre.closingTime}
                  </span>
                </div>
              </div>
              <CentreStatusBadge status={centre.status} />
            </div>

            {/* Walk-in vs slot — the core insight, only meaningful for today */}
            {isToday ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-card border border-line bg-paper p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    <Footprints className="h-4 w-4" /> If you walk in now
                  </div>
                  <div className="mt-2 font-mono text-2xl font-semibold text-ink">
                    {centre.isOpen ? `~${formatWait(walkInWait)}` : 'Closed'}
                  </div>
                  <div className="mt-0.5 text-xs text-ink-muted">Behind {centre.liveWaiting} farmers already waiting.</div>
                </div>
                <div className="rounded-card border border-forest-200 bg-forest-50 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-forest-700">
                    <Clock4 className="h-4 w-4" /> If you book the next slot
                  </div>
                  <div className="mt-2 font-mono text-2xl font-semibold text-forest-800">
                    {bestSlot ? `~${formatWait(bestSlot.estimatedWaitMin)}` : '—'}
                  </div>
                  <div className="mt-0.5 text-xs text-forest-700/80">
                    {bestSlot ? `Only ${bestSlot.estimatedPosition - 1} booked ahead in the ${formatSlotRange(bestSlot.startTime, bestSlot.endTime)} slot.` : 'No open slots today.'}
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {/* Date chooser */}
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-ink-soft">
              <CalendarDays className="h-4 w-4 text-ink-muted" /> Choose a day
            </div>
            <div className="flex flex-wrap gap-2">
              {DATE_CHOICES.map((d) => (
                <button
                  key={d.date}
                  onClick={() => {
                    setDate(d.date);
                    setSelected(null);
                  }}
                  className={cn(
                    'rounded-card border px-4 py-2 text-sm font-medium transition-colors',
                    date === d.date
                      ? 'border-forest-600 bg-forest-600 text-white'
                      : 'border-line-strong bg-white text-ink-soft hover:border-forest-300',
                  )}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {/* Slots */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink-soft">Available slots</h2>
              {!isToday ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                  <Info className="h-3.5 w-3.5" /> Waits shown are for the start of each slot
                </span>
              ) : null}
            </div>

            {slotsLoading ? (
              <SkeletonRows rows={3} />
            ) : !avail || !avail.slots.length ? (
              <EmptyState title="No slots for this day" description="Try another day or centre." />
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {avail.slots.map((slot) => {
                  const isSelected = selected?.slotId === slot.slotId;
                  return (
                    <button
                      key={slot.slotId}
                      disabled={slot.isFull || !centre.isOpen}
                      onClick={() => setSelected(slot)}
                      className={cn(
                        'rounded-card border p-4 text-left transition-colors',
                        slot.isFull || !centre.isOpen
                          ? 'cursor-not-allowed border-line bg-paper opacity-60'
                          : isSelected
                            ? 'border-forest-600 bg-forest-50 ring-2 ring-forest-500/25'
                            : 'border-line-strong bg-white hover:border-forest-300',
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-ink">{formatSlotRange(slot.startTime, slot.endTime)}</span>
                        {isSelected ? <CheckCircle2 className="h-4 w-4 text-forest-600" /> : null}
                      </div>
                      <div className="mt-2 flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1 text-ink-muted">
                          <Users className="h-3.5 w-3.5" />
                          {slot.isFull ? 'Full' : `${slot.available} of ${slot.capacity} open`}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-forest-700">
                          <Clock4 className="h-3.5 w-3.5" /> {formatWaitShort(slot.estimatedWaitMin)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Sticky-ish action bar */}
          <div className="sticky bottom-20 z-30 md:bottom-4">
            <div className="kf-panel flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-card bg-forest-50 p-2 text-forest-600">
                  <Ticket className="h-5 w-5" />
                </div>
                <div className="text-sm">
                  {selected ? (
                    <>
                      <div className="font-semibold text-ink">
                        {formatSlotRange(selected.startTime, selected.endTime)} · place #{selected.estimatedPosition}
                      </div>
                      <div className="text-ink-muted">
                        ~{formatWait(selected.estimatedWaitMin)} wait · {formatQuintals(farmer.quantity)} of {farmer.crop}
                      </div>
                    </>
                  ) : (
                    <div className="text-ink-muted">Select a slot to continue</div>
                  )}
                </div>
              </div>
              <button
                onClick={onBook}
                disabled={!selected || book.isPending}
                className="kf-btn-primary kf-btn-lg"
              >
                {book.isPending ? 'Booking…' : 'Confirm & get token'}
                {!book.isPending ? <ArrowRight className="h-4 w-4" /> : null}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
