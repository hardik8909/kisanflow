// -----------------------------------------------------------------------------
// Landing — the public entry point. The hero opens with the most characteristic
// thing in this product's world: a live board of real procurement-centre queues,
// moving on its own. Copy is grounded in the farmer's actual problem — losing a
// day to an unpredictable queue at the mandi — and the page's spine is the real
// four-step journey the app delivers.
// -----------------------------------------------------------------------------

import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  ClipboardList,
  Clock4,
  IndianRupee,
  MapPin,
  ShieldCheck,
  Ticket,
  TrendingUp,
} from 'lucide-react';
import { Wordmark } from '../components/brand';
import { LiveCentreBoard } from '../components/LiveCentreBoard';
import { ConnectionPill } from '../components/ConnectionPill';
import { useOverview } from '../lib/hooks';
import { formatWait } from '../lib/format';

function TopBar() {
  return (
    <header className="border-b border-line bg-paper/85 backdrop-blur">
      <div className="kf-container flex h-16 items-center justify-between">
        <Wordmark size={30} />
        <div className="flex items-center gap-2 sm:gap-3">
          <Link to="/official" className="hidden text-sm font-medium text-ink-soft hover:text-forest-700 sm:block">
            For officials
          </Link>
          <Link to="/app" className="kf-btn-ghost kf-btn-sm hidden sm:inline-flex">
            Live board
          </Link>
          <Link to="/register" className="kf-btn-primary kf-btn-sm">
            Register
          </Link>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      {/* soft field-horizon wash, kept very subtle */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-forest-50/70 to-transparent" aria-hidden />
      <div className="kf-container relative grid items-center gap-10 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:py-20">
        <div>
          <p className="kf-eyebrow">Procurement without the all-day wait</p>
          <h1 className="mt-3 text-4xl font-bold leading-[1.08] tracking-tight text-forest-900 sm:text-5xl">
            Know the queue before you leave the village.
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-soft">
            KisanFlow shows the live waiting time at every procurement centre, lets you reserve a slot and carry a
            digital token, and tracks your grain from the gate to the payment in your bank account. Spend the day
            farming — not standing in line.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link to="/register" className="kf-btn-primary kf-btn-lg">
              Register as a farmer
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/official" className="kf-btn-secondary kf-btn-lg">
              I'm a procurement official
            </Link>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-forest-500" /> Works offline-first for rural networks
            </span>
            <span className="inline-flex items-center gap-1.5">
              <BadgeCheck className="h-4 w-4 text-forest-500" /> No app install — works in any browser
            </span>
          </div>
        </div>

        {/* Live operational panel — the hero moment */}
        <div className="lg:pl-4">
          <LiveCentreBoard title="Procurement centres · live" linkBase="/live" />
          <p className="mt-3 flex items-center justify-center gap-2 text-center text-xs text-ink-muted">
            <ConnectionPill /> These figures update the moment a farmer is called, served, or booked.
          </p>
        </div>
      </div>
    </section>
  );
}

function StatsStrip() {
  const { data } = useOverview();
  const stats = [
    { label: 'Procurement centres', value: data ? data.totalCentres : '—', icon: MapPin },
    { label: 'Farmers today', value: data ? data.farmersToday : '—', icon: ClipboardList },
    { label: 'Average wait', value: data ? formatWait(data.averageWaitMin) : '—', icon: Clock4 },
    { label: 'Procured today', value: data ? data.completedToday : '—', icon: BadgeCheck },
  ];
  return (
    <section className="border-y border-line bg-white">
      <div className="kf-container grid grid-cols-2 gap-px lg:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="flex items-center gap-3 py-5 lg:justify-center">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-forest-50 text-forest-600">
                <Icon className="h-5 w-5" />
              </span>
              <div>
                <div className="font-mono text-xl font-semibold tabular-nums text-forest-800">{s.value}</div>
                <div className="text-xs text-ink-muted">{s.label}</div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

const STEPS = [
  {
    icon: MapPin,
    title: 'Find the fastest centre',
    body: 'Compare every nearby centre by live wait, distance and open slots. KisanFlow ranks them and tells you plainly why one is the better choice today.',
  },
  {
    icon: Ticket,
    title: 'Book a slot, get a token',
    body: 'Reserve a time that suits you and receive a digital token. You will see exactly how many farmers are ahead of you for that slot.',
  },
  {
    icon: CalendarClock,
    title: 'Track your turn live',
    body: 'Watch the queue move in real time and get alerted before your token is called, so you arrive right on time instead of waiting all day.',
  },
  {
    icon: IndianRupee,
    title: 'Get paid — tracked to the rupee',
    body: 'Follow every step from quality check to procurement to payment, with the MSP amount released to your bank account recorded on your timeline.',
  },
];

function HowItWorks() {
  return (
    <section className="kf-container py-16">
      <div className="max-w-2xl">
        <p className="kf-eyebrow">From village to payment</p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-forest-900">Four steps, one token</h2>
        <p className="mt-3 text-ink-soft">
          The whole journey lives on your phone. Each step updates the moment the centre acts, so you are never guessing
          where your procurement stands.
        </p>
      </div>

      {/* A genuine sequence — numbered deliberately. */}
      <ol className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step, i) => {
          const Icon = step.icon;
          return (
            <li key={step.title} className="relative kf-card p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-card bg-forest-600 font-mono text-base font-semibold text-white">
                  {i + 1}
                </span>
                <Icon className="h-5 w-5 text-forest-400" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-ink">{step.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{step.body}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function InsightBand() {
  return (
    <section className="bg-forest-800 text-forest-50">
      <div className="kf-container grid items-center gap-10 py-16 lg:grid-cols-2">
        <div>
          <p className="text-sm font-semibold text-wheat-200">The idea that makes it work</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-white">
            A morning slot at a busy centre beats walking into a quiet one.
          </h2>
          <p className="mt-4 max-w-xl leading-relaxed text-forest-100/85">
            Centres serve farmers in slot order. If you book the 9&nbsp;AM slot, only the farmers booked before you are
            ahead — not the whole day's crowd. KisanFlow computes both numbers honestly, so you can choose the slot that
            actually gets you home sooner.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-card border border-forest-600/50 bg-forest-700/40 p-5">
            <div className="flex items-center gap-2 text-forest-100/80">
              <TrendingUp className="h-4 w-4" />
              <span className="text-xs font-semibold uppercase tracking-wide">If you walk in now</span>
            </div>
            <div className="mt-3 font-mono text-3xl font-semibold text-white">~2 hr 30 min</div>
            <p className="mt-1.5 text-sm text-forest-100/70">Behind everyone already waiting at the centre today.</p>
          </div>
          <div className="rounded-card border border-wheat-400/40 bg-wheat-500/15 p-5 ring-1 ring-wheat-400/30">
            <div className="flex items-center gap-2 text-wheat-200">
              <CalendarClock className="h-4 w-4" />
              <span className="text-xs font-semibold uppercase tracking-wide">If you book the 9 AM slot</span>
            </div>
            <div className="mt-3 font-mono text-3xl font-semibold text-white">~15 min</div>
            <p className="mt-1.5 text-sm text-forest-100/80">Only the four farmers booked before you are ahead.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function OfficialsBand() {
  return (
    <section className="kf-container py-16">
      <div className="kf-card flex flex-col items-start gap-6 p-8 md:flex-row md:items-center md:justify-between">
        <div className="max-w-2xl">
          <p className="kf-eyebrow">For procurement authorities</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-forest-900">
            A control room for the whole district.
          </h2>
          <p className="mt-3 text-ink-soft">
            See load across every centre at a glance, call farmers to counters, and spot congestion before it becomes a
            crowd at the gate. The same live data farmers see, from the operator's side.
          </p>
        </div>
        <Link to="/official" className="kf-btn-primary kf-btn-lg shrink-0">
          Open the control room
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="kf-container flex flex-col items-start justify-between gap-4 py-8 sm:flex-row sm:items-center">
        <Wordmark size={26} />
        <p className="max-w-md text-xs leading-relaxed text-ink-muted">
          A working prototype built for Smart India Hackathon 2026 (PS&nbsp;26032). Payment figures use illustrative MSP
          values and are labelled as demo data.
        </p>
      </div>
    </footer>
  );
}

export default function Landing() {
  return (
    <div className="min-h-screen bg-paper">
      <TopBar />
      <Hero />
      <StatsStrip />
      <HowItWorks />
      <InsightBand />
      <OfficialsBand />
      <Footer />
    </div>
  );
}
