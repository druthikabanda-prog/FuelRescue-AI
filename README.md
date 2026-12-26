# FuelRescue AI

**Intelligent Roadside Assistance & Low-Connectivity Emergency Communication Prototype**

- **Program:** NIAT TRILIGHT Physical AI Project
- **Team:** VISION HUNTERS
- **University:** Aurora Deemed to Be University, Bhongir
- **Members:** Druthika, Sunwith, Rahul, and Karthik

> **Simulation & Safety Disclaimer:** FuelRescue AI is a **student software prototype** built for demonstration and evaluation. All assistance requests, locations, provider accounts, AI rule-based classifications, road-route simulations, and LoRa/gateway messages are **synthetic and simulated**. It does **not** dispatch real emergency services, handle fuel transactions, or establish real LoRa radio links from a web browser.

---

## Features

1. **Public Landing Page** — Startup-style dark navy, electric cyan, and orange interface with problem overview, corridor simulation snapshot, interactive architecture diagram, one-click demo access, FAQ accordion, team section, and light/dark mode toggle.
2. **Traveller Portal** — Mobile-friendly SOS form with pickable OpenStreetMap/Leaflet map (NH-163 Bhongir corridor), **3 selectable connectivity scenarios**, honest delivery vs. failure status (`delivery_failed` is never falsely marked as delivered), retry & cancel actions, audit timeline, and **real road-following OSRM driving route + smooth animated rescue vehicle tracking** with Play/Pause/Reset, recenter, and fullscreen map controls.
3. **Assistance Provider Dashboard** — Incoming simulated queue, corridor map with road-following routes, transparent rule-based AI triage with human priority override, acknowledge/accept/decline/en-route/complete workflow, unit availability toggle, search/filters, and Recharts analytics.
4. **Admin Control Panel** — Every KPI and chart computed live from database records, geographical corridor map, virtual gateway status toggles (`online` / `degraded` / `offline`), user directory, activity ledger, and one-click **Reset Demo Data**.
5. **IoT & LoRa Simulation Lab** — 3-scenario packet simulator, virtual devices & gateways with coverage rings, simulated RSSI/SNR & latency charts, message delivery log, and future hardware integration specification.
6. **Transparent Rule-Based AI Engine** — `RuleBasedRequestClassifier` (`rule_based_v1`) implements `BaseRequestClassifier` so a future trained ML model can be plugged in cleanly without claiming an untrained model is ML.
7. **Interactive System Architecture** — Animated node pipeline showing `Traveller Device → Compatible Radio Relay → Connected Gateway → Backend Platform → Assistance Provider Dashboard → Request Status Update` with failure-mode inspection.
8. **Database & Security** — Full Supabase PostgreSQL schema + RLS policies + Realtime publication in [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) and zero-config local SQLite persistence in FastAPI.

## Technology Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Shadcn-style UI components, Framer Motion, Lucide Icons, Leaflet + OpenStreetMap + OSRM public driving routes, Recharts, Supabase JS
- **Backend:** FastAPI, Pydantic v2, SQLite (local zero-config) / Supabase PostgreSQL schema, PBKDF2-SHA256 password hashing + HS256 JWT RBAC
- **Testing & Deployment:** pytest, TypeScript + Vite production build (code-split), Vercel (`frontend/vercel.json`), Render (`backend/render.yaml`, `backend/Procfile`)

## Project Structure

```text
FuelRescue-AI/
├── backend/              # FastAPI API, rule-based AI engine, IoT simulator, pytest tests, Render configs
├── frontend/             # React + TypeScript + Vite app, Leaflet + OSRM map, Vercel config
├── supabase/             # PostgreSQL migration SQL (9 tables + RLS + Realtime) & seed SQL
├── docs/                 # API docs, future hardware guide, software test report
├── .env.example          # Root environment reference
├── .gitignore            # Excludes secrets, DBs, venv, node_modules, builds
└── README.md
```

## Local Setup Instructions

### 1. Start the FastAPI Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

- API Health: `http://127.0.0.1:8000/health`
- Swagger Docs: `http://127.0.0.1:8000/docs`

### 2. Start the React Frontend

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

- Open `http://127.0.0.1:5173` (or `http://localhost:5173`).

### Demo Mode Credentials (Password: `Demo@1234`)

- **Traveller:** `traveller.demo@fuelrescue.local`
- **Provider:** `provider.demo@fuelrescue.local`
- **Admin:** `admin.demo@fuelrescue.local`

Or click any one-click **Launch Demo** button on the landing page or sign-in screen.

## Running Tests & Production Build

```powershell
# Backend tests
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# Frontend type-check & production build
cd frontend
npm run build
```

## Deployment Overview

### Backend → Render
1. Connect this GitHub repository to Render (`render.yaml` blueprint is inside `backend/`).
2. Set Root Directory to `backend`, Build Command to `pip install -r requirements.txt`, Start Command to `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
3. Set `JWT_SECRET` (auto-generated or strong random string), `DEMO_MODE=true`, `ALLOW_LIVE_HARDWARE_INGEST=false`, and `CORS_ORIGINS` to your deployed Vercel domain.

### Frontend → Vercel
1. Import this GitHub repository in Vercel and set **Root Directory** to `frontend`.
2. Add environment variable `VITE_API_URL` pointing to your Render backend URL (e.g., `https://fuelrescue-ai-api.onrender.com`).
3. Optional: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` if connecting directly to Supabase.
4. Deploy (`frontend/vercel.json` handles SPA routing).

## Simulation Limitations

- **No Real Dispatch or Payments:** All requests, ETA values, and provider actions are synthetic demo data.
- **No Real Browser LoRa RF:** A web browser cannot establish LoRa radio connectivity. All relays, RSSI/SNR values, and gateway heartbeats are software-simulated. Real RF tests require supervised ESP32 + GPS + LoRa hardware (`POST /api/hardware/ingest`, disabled by default).
- **Rule-Based Triage Only:** AI classification uses transparent deterministic keyword/context rules with human review—not a trained ML model.
- **Routing Service:** Road-following routes use the public OSRM demo server; for high-traffic production use, deploy a self-hosted OSRM instance or commercial routing API.

## Documentation

- [API Documentation](docs/API_DOCUMENTATION.md)
- [Future Hardware Integration](docs/HARDWARE_INTEGRATION.md)
- [Software Test Report](docs/SOFTWARE_TEST_REPORT.md)
- [Supabase Migration Schema](supabase/migrations/001_initial_schema.sql)
