"""FuelRescue AI — FastAPI Backend Entry Point."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import get_db, init_db
from app.routers import admin, ai, auth, hardware, iot, providers, requests
from app.seed import seed_database


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    with get_db() as conn:
        seed_database(conn, force_reset=False)
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "Intelligent roadside assistance & low-connectivity emergency communication prototype "
        "by Team VISION HUNTERS (Aurora Deemed to Be University, Bhongir). "
        "All requests, devices, gateways, and LoRa transmissions are simulated."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins if settings.cors_origins else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(requests.router)
app.include_router(providers.router)
app.include_router(iot.router)
app.include_router(ai.router)
app.include_router(admin.router)
app.include_router(hardware.router)


@app.get("/", tags=["Health"])
def root() -> dict[str, object]:
    return {
        "service": settings.app_name,
        "version": settings.app_version,
        "team": "VISION HUNTERS",
        "university": "Aurora Deemed to Be University, Bhongir",
        "prototype_mode": True,
        "db_backend": settings.db_backend,
        "docs": "/docs",
    }


@app.get("/health", tags=["Health"])
def health() -> dict[str, object]:
    return {
        "status": "ok",
        "environment": settings.environment,
        "db_backend": settings.db_backend,
        "demo_mode": settings.demo_mode,
        "ai_classifier": "rule_based_v1",
        "iot_mode": "simulated",
    }
