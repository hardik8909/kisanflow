// -----------------------------------------------------------------------------
// Register — the farmer's way into the portal. No passwords in the prototype: a
// farmer gives their details, we geocode them on the backend, and their id is
// kept in the session so the app remembers them. The left panel sets context;
// the form is short, validates inline, and mirrors the backend's own rules so
// errors are caught before and after the round-trip.
// -----------------------------------------------------------------------------

import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { Wordmark } from '../components/brand';
import { useRegisterFarmer } from '../lib/hooks';
import { useFarmerSession } from '../lib/session';
import { useToast } from '../components/toast';
import { ApiError } from '../lib/api';
import { CROPS, type Crop, type RegisterInput } from '../lib/types';
import { HARYANA_DISTRICTS, CROP_MSP } from '../lib/constants';
import { formatRupees } from '../lib/format';
import { Spinner, cn } from '../components/ui';

interface FormState {
  name: string;
  mobile: string;
  district: string;
  village: string;
  crop: Crop;
  quantity: string;
}

const EMPTY: FormState = { name: '', mobile: '', district: '', village: '', crop: 'Wheat', quantity: '' };

// A believable Karnal-district farmer, for a one-tap demo fill.
const DEMO: FormState = {
  name: 'Ramesh Kumar',
  mobile: '9876500042',
  district: 'Karnal',
  village: 'Nilokheri',
  crop: 'Wheat',
  quantity: '45',
};

export default function Register() {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const register = useRegisterFarmer();
  const { setFarmer } = useFarmerSession();
  const { push } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: '' }));
  }

  /** Client-side mirror of the backend rules, so obvious mistakes never round-trip. */
  function validate(): Record<string, string> {
    const e: Record<string, string> = {};
    if (form.name.trim().length < 2) e.name = 'Please enter your full name';
    if (!/^[6-9]\d{9}$/.test(form.mobile.replace(/\s|-/g, ''))) e.mobile = 'Enter a valid 10-digit mobile number';
    if (form.district.trim().length < 2) e.district = 'Select your district';
    if (form.village.trim().length < 2) e.village = 'Enter your village';
    const q = Number(form.quantity);
    if (!Number.isFinite(q) || q <= 0 || q > 2000) e.quantity = 'Enter quantity in quintals (1–2000)';
    return e;
  }

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    const clientErrors = validate();
    if (Object.keys(clientErrors).length) {
      setErrors(clientErrors);
      return;
    }
    const input: RegisterInput = {
      name: form.name.trim(),
      mobile: form.mobile.replace(/\s|-/g, ''),
      district: form.district,
      village: form.village.trim(),
      crop: form.crop,
      quantity: Number(form.quantity),
    };
    try {
      const farmer = await register.mutateAsync(input);
      setFarmer(farmer);
      push({ tone: 'success', title: `Welcome, ${farmer.name.split(' ')[0]}`, message: 'Your KisanFlow profile is ready.' });
      navigate(from && from.startsWith('/app') ? from : '/app', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        setErrors(err.fields);
      } else {
        push({ tone: 'error', title: 'Could not register', message: err instanceof Error ? err.message : 'Please try again.' });
      }
    }
  }

  const msp = CROP_MSP[form.crop];
  const estValue = Number(form.quantity) > 0 ? msp * Number(form.quantity) : 0;

  return (
    <div className="min-h-screen bg-paper lg:grid lg:grid-cols-[1fr_1.1fr]">
      {/* Context panel */}
      <aside className="relative hidden flex-col justify-between bg-forest-800 p-10 text-forest-50 lg:flex">
        <Link to="/" aria-label="KisanFlow home">
          <Wordmark size={32} tone="light" />
        </Link>

        <div className="max-w-md">
          <h1 className="text-3xl font-bold leading-tight text-white">
            One profile. Every centre. No more guessing the queue.
          </h1>
          <p className="mt-4 leading-relaxed text-forest-100/85">
            Register once and KisanFlow uses your village and crop to find the fastest procurement centre, hold your
            slot, and follow your payment through to your bank account.
          </p>

          <ul className="mt-8 space-y-3">
            {[
              'See live waiting times before you travel',
              'Book a slot and carry a digital token',
              'Track quality check, procurement and payment',
            ].map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm text-forest-100/90">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-wheat-300" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-forest-100/60">
          Smart India Hackathon 2026 · Problem Statement 26032 · working prototype
        </p>
      </aside>

      {/* Form */}
      <main className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Link to="/" aria-label="KisanFlow home">
              <Wordmark size={30} />
            </Link>
          </div>

          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold tracking-tight text-forest-900">Register as a farmer</h2>
            <button
              type="button"
              onClick={() => {
                setForm(DEMO);
                setErrors({});
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest-600 hover:text-forest-700"
            >
              <Sparkles className="h-3.5 w-3.5" /> Fill demo details
            </button>
          </div>
          <p className="mt-1 text-sm text-ink-muted">Takes under a minute. No documents needed for the demo.</p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
            <Field label="Full name" error={errors.name}>
              <input
                className={cn('kf-input', errors.name && 'kf-input-error')}
                value={form.name}
                onChange={(e) => set('name', e.target.value)}
                placeholder="e.g. Ramesh Kumar"
                autoComplete="name"
              />
            </Field>

            <Field label="Mobile number" error={errors.mobile} hint="We'll send queue alerts here.">
              <div className="flex">
                <span className="inline-flex items-center rounded-l-card border border-r-0 border-line-strong bg-paper px-3 text-sm text-ink-muted">
                  +91
                </span>
                <input
                  className={cn('kf-input rounded-l-none', errors.mobile && 'kf-input-error')}
                  value={form.mobile}
                  onChange={(e) => set('mobile', e.target.value.replace(/[^\d]/g, '').slice(0, 10))}
                  placeholder="98765 00042"
                  inputMode="numeric"
                  autoComplete="tel-national"
                />
              </div>
            </Field>

            <div className="grid grid-cols-2 gap-4">
              <Field label="District" error={errors.district}>
                <select
                  className={cn('kf-input', errors.district && 'kf-input-error')}
                  value={form.district}
                  onChange={(e) => set('district', e.target.value)}
                >
                  <option value="">Select…</option>
                  {HARYANA_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Village" error={errors.village}>
                <input
                  className={cn('kf-input', errors.village && 'kf-input-error')}
                  value={form.village}
                  onChange={(e) => set('village', e.target.value)}
                  placeholder="e.g. Nilokheri"
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Field label="Crop" error={errors.crop}>
                <select
                  className={cn('kf-input', errors.crop && 'kf-input-error')}
                  value={form.crop}
                  onChange={(e) => set('crop', e.target.value as Crop)}
                >
                  {CROPS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Quantity" error={errors.quantity} hint="In quintals">
                <input
                  className={cn('kf-input', errors.quantity && 'kf-input-error')}
                  value={form.quantity}
                  onChange={(e) => set('quantity', e.target.value.replace(/[^\d.]/g, ''))}
                  placeholder="e.g. 45"
                  inputMode="decimal"
                />
              </Field>
            </div>

            {/* A quiet, honest estimate — grounds the numbers in the MSP the farmer knows. */}
            {estValue > 0 ? (
              <div className="rounded-card bg-forest-50 px-4 py-3 text-sm text-forest-800">
                At the {form.crop} MSP of {formatRupees(msp)}/quintal, this load is worth about{' '}
                <span className="font-mono font-semibold">{formatRupees(estValue)}</span>.
                <span className="mt-0.5 block text-xs text-forest-700/70">Illustrative demo figure.</span>
              </div>
            ) : null}

            <button type="submit" className="kf-btn-primary kf-btn-lg w-full" disabled={register.isPending}>
              {register.isPending ? (
                <>
                  <Spinner className="h-4 w-4" /> Creating your profile…
                </>
              ) : (
                <>
                  Create profile & continue <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-ink-muted">
            Here to manage centres instead?{' '}
            <Link to="/official" className="font-semibold text-forest-600 hover:text-forest-700">
              Open the official control room
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="kf-label">{label}</label>
      {children}
      {error ? <p className="kf-error">{error}</p> : hint ? <p className="kf-hint">{hint}</p> : null}
    </div>
  );
}
