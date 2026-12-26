# FuelRescue AI — API Documentation

> **Prototype Base URL (Local):** `http://127.0.0.1:8000`
> **Interactive OpenAPI Docs:** `/docs` and `/redoc`
> All endpoints handle **simulated** assistance requests, synthetic locations, and virtual IoT/LoRa messages.

## Authentication & RBAC

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/login` | Public | Email/password login returning HS256 JWT + user profile |
| `POST` | `/api/auth/register` | Public | Register a new demo `traveller` or `provider` |
| `POST` | `/api/auth/demo-login` | Public (if `DEMO_MODE=true`) | One-click reviewer login (`traveller`, `provider`, or `admin`) |
| `GET` | `/api/auth/me` | Bearer JWT | Return current authenticated user profile |

Demo credentials (all passwords `Demo@1234`):
- `traveller.demo@fuelrescue.local`
- `provider.demo@fuelrescue.local`
- `provider2.demo@fuelrescue.local`
- `admin.demo@fuelrescue.local`

## Assistance Requests

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/requests` | Bearer JWT | List requests (travellers see own; providers/admins see all). Filters: `status`, `category`, `priority`, `search`, `mine_only` |
| `GET` | `/api/requests/{id}` | Bearer JWT | Fetch request detail, full status audit trail, and message packet logs |
| `POST` | `/api/requests` | Bearer JWT | Create simulated SOS request, run Rule-Based AI triage, simulate delivery for chosen scenario |
| `PATCH` | `/api/requests/{id}/status` | Bearer JWT | Validated state-machine transition (blocks acknowledging/accepting `delivery_failed` requests) |
| `POST` | `/api/requests/{id}/retry-delivery` | Bearer JWT | Retry delivery for a `delivery_failed` or `queued_offline` request |

## AI Classification (Rule-Based v1.0)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/ai/classify` | Public | Deterministic rule-based category, priority, missing-info flags, and operator summary |
| `GET` | `/api/ai/info` | Public | Classifier metadata confirming `is_trained_ml_model: false` |

## Providers

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/providers` | Public | List simulated NH-163 assistance providers |
| `GET` | `/api/providers/me` | Provider / Admin | Fetch current provider profile |
| `PATCH` | `/api/providers/{id}/availability` | Provider / Admin | Toggle simulated availability status |

## IoT & LoRa Simulation

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/iot/overview` | Public | List virtual gateways, simulated devices, message logs, and latency stats |
| `PATCH` | `/api/iot/gateways/{id}/status` | Provider / Admin | Set virtual gateway to `online`, `degraded`, or `offline` |
| `POST` | `/api/iot/simulate-packet` | Bearer JWT | Transmit a simulated telemetry packet for any of the 3 scenarios |

## Admin & Demo Controls

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/admin/metrics` | Provider / Admin | Live DB-derived KPIs and chart breakdowns |
| `GET` | `/api/admin/users` | Admin | List user accounts (without password hashes) |
| `GET` | `/api/admin/notifications` | Bearer JWT | Fetch role/user notifications |
| `PATCH` | `/api/admin/notifications/{id}/read` | Bearer JWT | Mark notification as read |
| `POST` | `/api/admin/reset-demo` | Admin | Reset database to deterministic synthetic baseline (8 sample requests) |

## Future Hardware Integration

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/hardware/spec` | Public | Hardware stack, ingestion contract, and compliance guidance |
| `POST` | `/api/hardware/ingest` | `X-Gateway-Api-Key` | Guarded ingestion endpoint (`503` unless `ALLOW_LIVE_HARDWARE_INGEST=true`) |
