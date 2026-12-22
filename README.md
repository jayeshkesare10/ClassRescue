# ClassRescue — AI-Powered Smart Timetable Recovery System

> **Unexpected Changes. Intelligent Solutions.**  
> Built for **AIgnite 2026** — a full-stack academic timetable recovery platform combining **Google Gemini AI** natural-language understanding with a **deterministic conflict-free scheduling engine**.

---

## Key Features

- **Natural-Language Disruption Centre**: Type everyday English like *"Patil sir is on leave after 11."* or *"Lab 2 computers are not working today."*
- **Google Gemini AI Integration (Backend-Only)**: Converts natural language into structured JSON (`resourceType`, `resourceName`, `unavailableFrom`, `unavailableUntil`, `reason`, `requiresClarification`). Includes a transparent deterministic fallback parser labeled honestly in the UI when `GEMINI_API_KEY` is unavailable.
- **Independent Deterministic Scheduling Engine**:
  - Half-open interval-overlap checks (e.g., `10–11` and `11–12` do **not** collide).
  - Prevents **faculty**, **class**, and **room** clashes simultaneously.
  - Enforces **room-type matching** (a computer lab lecture can never move to a normal classroom).
  - Enforces **explicit resource availability** (a resource is free only during windows listed in `resource_availability`).
  - Uses backtracking search to jointly optimize multiple impacted lectures and minimize unnecessary changes.
- **Multi-Disruption Handling & Safe Undo**: Every new disruption starts from the **latest saved timetable**, respects previous active disruptions, detects repairs, persists atomically, and supports **Undo Last Change**.
- **Coordinator-First Approval**: Nothing touches the database until the coordinator clicks **Confirm and Apply Changes**.
- **Automatic Student Notices**: Copy-ready notice text with real clipboard copy and sent-history tracking (no fake WhatsApp/SMS dispatch claims).
- **Supabase PostgreSQL + Persistent Demo Mode**: Ships with complete 10-table SQL schema, seed data, RLS policies, and atomic RPC function. Automatically runs in persistent file-backed Demo Mode when Supabase credentials are not yet configured so judges can test immediately with zero setup.

---

## Official Sample Data (AIgnite 2026)

### Initial Timetable
| Time | Class | Subject | Faculty | Room |
|---|---|---|---|---|
| 10–11 | SY-A | DSA | Patil | Room 301 |
| 11–12 | SY-A | DBMS Lab | Kulkarni | Lab 2 |
| 11–12 | SY-B | DSA | Patil | Room 302 |
| 12–1 | SY-B | Maths | Joshi | Room 302 |

### Explicit Resource Availability
| Resource | Free Window |
|---|---|
| Joshi | 10–12 |
| Deshmukh | 11–1 |
| Kulkarni | 12–1 |
| Room 303 | 10–1 |
| Lab 1 | 12–1 |

---

## Project Structure

```text
classrescue/
├── frontend/                 # React 19 + Vite + TypeScript + Tailwind CSS v4
│   ├── src/
│   │   ├── components/       # Logo, UI primitives, HeroIllustration
│   │   ├── contexts/         # AuthContext, ToastContext
│   │   ├── layouts/          # Responsive DashboardLayout
│   │   ├── pages/            # Landing, Auth, Dashboard, Timetable, AI Centre, History, Notifications, Resources, Settings
│   │   ├── services/         # Typed REST API client & Supabase client
│   │   ├── types/
│   │   └── utils/
│   └── vercel.json           # SPA routing rewrites for Vercel
├── backend/                  # Node.js + Express + TypeScript
│   ├── src/
│   │   ├── ai/               # Gemini (@google/genai) parser + transparent fallback parser
│   │   ├── controllers/      # REST API controllers
│   │   ├── database/         # Repository interface, Supabase repo, persistent Local Demo repo, seed data
│   │   ├── middleware/       # Supabase JWT & signed demo session verification, error handler
│   │   ├── routes/           # Express router (/api/*)
│   │   ├── scheduling/       # Deterministic time utils, validator, backtracking engine & automated tests
│   │   ├── types/
│   │   ├── app.ts
│   │   └── server.ts
│   └── render.yaml           # Render deployment blueprint
├── database/
│   ├── schema.sql            # 10 normalized PostgreSQL tables + constraints + indexes + triggers
│   ├── seed.sql              # Official sample timetable & availability
│   ├── policies.sql          # Row Level Security (RLS) policies
│   └── rpc.sql               # Atomic transaction RPC function for confirmations
├── .env.example
├── .gitignore
└── README.md
```

---

## Local Setup

### 1. Prerequisites
- Node.js `>= 20.x`
- npm `>= 10.x`
- Optional: Supabase project & Google Gemini API key

### 2. Backend Setup
```bash
cd backend
npm install
cp .env.example .env
# Edit backend/.env to add GEMINI_API_KEY and Supabase credentials (optional for Demo Mode)
npm run dev
```
The API runs at `http://localhost:4000` (health check: `GET http://localhost:4000/api/health`).

### 3. Frontend Setup
```bash
cd frontend
npm install
cp .env.example .env
# Ensure VITE_API_BASE_URL=http://localhost:4000/api
npm run dev
```
Open `http://localhost:5173`. Click **Explore Dashboard** or **Continue as Demo Coordinator** to enter instantly.

> **Note for Windows folders containing `&` in the path:** if `npm run` fails via cmd shim, run directly with Node:
> `node backend/node_modules/tsx/dist/cli.mjs backend/src/server.ts`

---

## Automated Tests

Run the scheduling engine test suite (covers all 6 official scenarios, clash detection, lab rules, multi-disruption persistence, and undo):

```bash
cd backend
npm test
```

Verified scenarios:
1. `"Patil sir is on leave after 11."` → Replaces SY-B DSA (11–12) with **Deshmukh** in **Room 302**.
2. `"Room 302 is unavailable from 11 AM to 1 PM."` → Moves both lectures cleanly to **Room 303**.
3. `"Lab 2 computers are not working today."` → Moves SY-A DBMS Lab to **Lab 1** at **12–1** (never `11–12` or a classroom).
4. **Multi-disruption**: Applies Patil leave then Lab 2 outage using the **latest saved timetable**, preserves first change, persists across restarts, and cleanly supports **Undo Last Change**.
5. **No valid solution**: Reports unresolvable lecture clearly when no compatible lab/faculty exists.
6. **Ambiguous input**: Asks clarifying questions instead of guessing.
7. **Validator**: Detects faculty, class, room clashes and lab-in-classroom mismatches.

---

## Supabase Database Setup

1. Create a new Supabase project.
2. Open the **SQL Editor** and run these files in order:
   1. `database/schema.sql`
   2. `database/seed.sql`
   3. `database/policies.sql`
   4. `database/rpc.sql`
3. Copy your `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` into `backend/.env` (and `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` into `frontend/.env`).

---

## Deployment

### Backend → Render
1. Push repository to GitHub (`classrescue`).
2. Create a new **Web Service** on Render pointing to the repo with **Root Directory** = `backend` (or import `backend/render.yaml`).
   - Build Command: `npm install && npm run build`
   - Start Command: `npm start`
   - Health Check Path: `/api/health`
3. Set environment variables: `NODE_ENV=production`, `FRONTEND_ORIGIN`, `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.8-flash`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DEMO_JWT_SECRET`.

### Frontend → Vercel
1. Import the GitHub repository in Vercel.
2. Set **Root Directory** to `frontend`.
3. Add environment variables:
   - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api`
   - Optional: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
4. `frontend/vercel.json` handles SPA routing rewrites automatically so refreshing any route works cleanly.

---

## Environment Variables

See `.env.example` for the complete documented template. Never commit `.env` files or API keys to Git.
