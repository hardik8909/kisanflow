# KisanFlow — Smart Procurement Queue & Slot Intelligence

**Smart India Hackathon 2026 · Problem Statement 26032 · Full-stack working prototype**

KisanFlow is an end-to-end digital procurement queue system for the mandi. Farmers
book a *time slot* at a procurement centre and get a digital token; the centre runs
a live, slot-ordered queue that officials advance from an operations board; and the
farmers see their exact place in line, live, on their phone. The whole system is a
**real, working demo** — every number on screen comes from an actual backend API and
every update is pushed instantly over a realtime Server-Sent Events stream.

---

## What makes this different

Walking into a busy mandi can mean hours of waiting. KisanFlow's key insight: the
queue advances in **slot order**, so booking an early slot at a busy centre is often
far faster than turning up and waiting. A "smart centre comparison" makes that
explicit (and explains *why*) rather than treating any centre as a black box.

- **Smart centre recommendation** — a transparent, deterministic weighted score
  (queue 40% · distance 30% · capacity 15% · slots 15%) that ranks nearby centres
  and shows the reason. It is deliberately *not* framed as "AI".
- **Slot booking + digital token** — pick a centre and a 1-hour slot, get a token.
- **Live queue board** — public, projected-style display of now-serving + waiting.
- **Procurement tracking** — an 8-stage journey from registration to payment, live.
- **Official control room** — district overview, centre monitoring, an interactive
  ops board (check-in → start → complete / no-show), and analytics dashboards.
- **Demo simulation** — one click and the backend walks a realistic day forward.

---

## Tech stack

| Layer | Choice |
| --- | --- |
| Backend | Node 22 built-ins only — `node:http`, `node:sqlite` (embedded DB), SSE. **Zero npm dependencies.** |
| Frontend | React 18 + TypeScript + Vite 5 + Tailwind 3, TanStack Query, Recharts, lucide icons. |
| Realtime | Server-Sent Events (`/api/events`) → precise TanStack Query cache invalidation. |

## Prerequisites

- **Node.js ≥ 22.6.0** (needed for the `node:sqlite` built-in used by the backend).
- npm.

## Quick start

```bash
cd kisanflow

# 1. Install frontend dependencies (backend has none).
npm run install:all
#   or just:  npm --prefix frontend install

# 2. Seed the database (creates data/kisanflow.db with demo farmers + centres).
npm run seed

# 3. Run everything together (backend + frontend).
npm run dev
```

Then open **http://localhost:5173**.

- The **Landing page** shows live queues right away.
- **Register** a farmer (or tap "Fill demo details", then *Create*).
- **Farmer portal** (`/app`) → compare centres → book a slot → track your token.
- **Control room** (`/official`) → overview, centres, ops board, analytics.

> Files:
> - Frontend runs on port **5173** (Vite proxies `/api` → `:4000`).
> - Backend listens on **http://localhost:4000**.
> - The database is created as `backend/data/kisanflow.db` on first run.

### Run backend & frontend separately

```bash
npm run dev:backend   # backend only (port 4000)
npm run dev:frontend  # frontend only (port 5173)
```

### Verify the backend

```bash
npm run smoke   # runs backend/smoke.ts — an end-to-end integration test
```

---

## Scripts (from the repo root)

| Script | What it does |
| --- | --- |
| `npm run dev` | Start backend + frontend together (via `concurrently`). |
| `npm run seed` | Seed (or reset) the database. Use `npm run reset` (`seed --force`) to wipe and re-seed. |
| `npm run smoke` | Run the backend end-to-end integration test. |
| `npm run build` / `typecheck` | Build / typecheck both packages. |

---

## Project layout

```
kisanflow/
  backend/
    src/
      http/        # router + SSE server
      routes/      # REST handlers
      services/    # booking, queue, recommendation, dashboard, notifications…
      simulation/  # demo harness that drives a realistic day
      data/        # crop catalogue (MSP)
      db/          # node:sqlite schema + seed
    smoke.ts       # end-to-end integration test (belongs in the shipped codebase)
  frontend/
    src/
      pages/       # landing, register, live board, farmer portal, control room
      components/  # layout, UI kit, live board, demo controls, toasts…
      lib/         # types, api client, hooks, realtime bridge, format, constants
```

---

## Notes for judges

- **Real, not faked.** Every reading is computed server-side from the actual DB and
  pushed over SSE. Nothing is held in React state to "simulate" behaviour.
- **Deterministic recommendation.** The centre score is a transparent weighted sum
  with a visible breakdown and plain-language reasons — easy for a panel to trust.
- **The demo harness** (`/official` → *Demo controls*) can run a full day on demand:
  enable the simulation to auto-tick, step it manually, or reset to a clean state.
- **Authorisation** is intentionally simplified (single in-memory session) so the
  demo focuses on the queue-intelligence story — see the backend routes for where
  real auth would slot in.