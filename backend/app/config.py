"""Environment-driven configuration for the FuelRescue AI backend."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def _load_dotenv_if_present(path: Path) -> None:
    if not path.exists():
        return
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        os.environ.setdefault(key, val)


_load_dotenv_if_present(BASE_DIR / ".env")


@dataclass(frozen=True)
class Settings:
    app_name: str = "FuelRescue AI API"
    app_version: str = "0.9.0-prototype"
    environment: str = field(default_factory=lambda: os.getenv("ENVIRONMENT", "development"))
    jwt_secret: str = field(
        default_factory=lambda: os.getenv(
            "JWT_SECRET", "fuelrescue-dev-only-secret-change-in-production-trilight-2026"
        )
    )
    jwt_algorithm: str = "HS256"
    jwt_exp_minutes: int = field(
        default_factory=lambda: int(os.getenv("JWT_EXP_MINUTES", "720"))
    )
    db_path: str = field(
        default_factory=lambda: os.getenv("SQLITE_DB_PATH", str(BASE_DIR / "fuelrescue.db"))
    )
    cors_origins: list[str] = field(
        default_factory=lambda: [
            o.strip()
            for o in os.getenv(
                "CORS_ORIGINS",
                "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173",
            ).split(",")
            if o.strip()
        ]
    )
    supabase_url: str = field(default_factory=lambda: os.getenv("SUPABASE_URL", ""))
    supabase_service_key: str = field(
        default_factory=lambda: os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
    )
    hardware_ingest_api_key: str = field(
        default_factory=lambda: os.getenv(
            "HARDWARE_INGEST_API_KEY", "sim-only-replace-before-field-test"
        )
    )
    allow_live_hardware_ingest: bool = field(
        default_factory=lambda: os.getenv("ALLOW_LIVE_HARDWARE_INGEST", "false").lower() == "true"
    )
    demo_mode: bool = field(
        default_factory=lambda: os.getenv("DEMO_MODE", "true").lower() == "true"
    )

    @property
    def db_backend(self) -> str:
        if self.supabase_url and self.supabase_service_key:
            return "supabase+sqlite_cache"
        return "sqlite_local"


settings = Settings()
