# FuelRescue AI — Software Test Report

> **Date:** 2026-12-27  
> **Environment:** Windows (Node `v24.15.0`, npm `11.12.1`, Python `3.14.0`, pytest `8.4.2`, Vite `6.4.6`)  
> **Scope:** Software-only automated API tests and frontend production build verification. **No physical RF/LoRa hardware field tests, customer interviews, or real emergency dispatch tests were performed.**

## 1. Backend Automated Test Suite (`pytest`)

Command executed:
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

Result: **7 passed, 1 warning in 3.75s** (Exit code `0`)

| Test Case | Coverage | Status |
| --- | --- | --- |
| `test_health_and_root` | `/health` and `/` metadata, `rule_based_v1` and `simulated` flags | PASSED |
| `test_auth_login_and_rbac` | Invalid login (`401`), unauthenticated access (`401`), Traveller blocked from Admin routes (`403`), Admin allowed (`200`) | PASSED |
| `test_register_new_traveller` | New account creation (`201`), duplicate email conflict (`409`) | PASSED |
| `test_ai_rule_based_classifier` | Category & priority rules, `medical_escalate` critical escalation, human review flag, transparent non-ML label | PASSED |
| `test_three_connectivity_scenarios_and_honest_failure` | Scenario 1 (`internet_available` → `delivered`), Scenario 2 (`gateway_reachable` → simulated LoRa relay `delivered`), Scenario 3 (`no_gateway` → `delivery_failed`, `delivered_at=None`), illegal acknowledgement blocked (`409`), retry recovery (`delivery_attempts=2`), full provider transition chain to `completed` | PASSED |
| `test_traveller_cancellation_and_iot_simulation` | Traveller cancellation, `/api/iot/overview` simulated flag & 4 gateways, `/api/iot/simulate-packet` failure verification | PASSED |
| `test_admin_metrics_and_hardware_guard` | DB-derived KPIs, `/api/hardware/spec` disabled flag, `/api/hardware/ingest` returns `503` in prototype mode, `/api/admin/reset-demo` restores 8 baseline records | PASSED |

Warning observed (non-blocking):
- `StarletteDeprecationWarning`: `Using httpx with starlette.testclient is deprecated; install httpx2 instead.`

## 2. Frontend Type-Check & Production Build

Command executed:
```powershell
cd frontend
npm run build   # runs tsc -b && vite build
```

Result: **Succeeded in 5.98s** (Exit code `0`, `0` TypeScript errors)

- `dist/index.html` — `1.24 kB` (`gzip: 0.67 kB`)
- `dist/assets/index-DuzmBVf7.css` — `31.36 kB` (`gzip: 6.49 kB`)
- `dist/assets/index-CQT2Ak2R.js` — `1,033.86 kB` (`gzip: 300.10 kB`)

Note observed (non-blocking):
- Vite reported a bundle size warning (`> 500 kB`) because Leaflet, Recharts, and Framer Motion are bundled in a single chunk; route-level code splitting is recommended as a follow-up optimization.

## 3. Dependency Audit

- `frontend`: `npm install` completed with `found 0 vulnerabilities`.
- `backend`: Installed inside isolated `backend/.venv` using prebuilt Python 3.14 wheels (`fastapi`, `uvicorn`, `pydantic`, `httpx`, `pytest`).

## 4. What Was NOT Tested (Explicitly Out of Scope)

- Real ESP32 / NEO-6M GPS / SX1278 LoRa hardware range, power draw, or RF link budgets.
- Live Supabase cloud deployment (schema & RLS migration SQL provided in `supabase/migrations/001_initial_schema.sql`; tested locally against the mirrored SQLite persistence layer).
- Real roadside assistance providers, fuel payments, or emergency notifications.
