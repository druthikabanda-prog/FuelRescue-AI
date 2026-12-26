"""Provider dashboard & availability endpoints."""

from __future__ import annotations

import json
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from app.database import get_db, utc_now_iso
from app.schemas import ProviderAvailabilityPayload
from app.security import get_current_user, require_roles

router = APIRouter(prefix="/api/providers", tags=["Providers"])


def _serialize_provider(row: Any) -> dict[str, Any]:
    d = dict(row)
    return {
        "id": d["id"],
        "user_id": d["user_id"],
        "service_name": d["service_name"],
        "service_types": json.loads(d["service_types_json"] or "[]"),
        "base_lat": d["base_lat"],
        "base_lng": d["base_lng"],
        "base_label": d["base_label"],
        "coverage_radius_km": d["coverage_radius_km"],
        "is_available": bool(d["is_available"]),
        "rating": d["rating"],
        "completed_jobs": d["completed_jobs"],
        "avg_response_min": d["avg_response_min"],
        "is_simulated": bool(d["is_simulated"]),
    }


@router.get("")
def list_providers() -> list[dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM providers ORDER BY rating DESC").fetchall()
    return [_serialize_provider(r) for r in rows]


@router.get("/me")
def my_provider_profile(
    user: dict[str, Any] = Depends(require_roles("provider", "admin")),
) -> dict[str, Any]:
    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM providers WHERE user_id = ? LIMIT 1", (user["id"],)
        ).fetchone()
        if not row:
            row = conn.execute("SELECT * FROM providers LIMIT 1").fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="No provider profile found.")
    return {"provider": _serialize_provider(row)}


@router.patch("/{provider_id}/availability")
def toggle_availability(
    provider_id: str,
    payload: ProviderAvailabilityPayload,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    if user["role"] not in ("provider", "admin"):
        raise HTTPException(status_code=403, detail="Only providers or admins may toggle availability.")
    now = utc_now_iso()
    with get_db() as conn:
        row = conn.execute("SELECT * FROM providers WHERE id = ?", (provider_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Provider not found.")
        conn.execute(
            "UPDATE providers SET is_available = ?, updated_at = ? WHERE id = ?",
            (1 if payload.is_available else 0, now, provider_id),
        )
        updated = conn.execute("SELECT * FROM providers WHERE id = ?", (provider_id,)).fetchone()
    return {"provider": _serialize_provider(updated)}
