"""Authentication & demo role-access endpoints."""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.config import settings
from app.database import get_db, utc_now_iso
from app.schemas import DemoLoginRequest, LoginRequest, RegisterRequest
from app.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _user_response(row: Any, token: str) -> dict[str, Any]:
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": row["id"],
            "email": row["email"],
            "full_name": row["full_name"],
            "role": row["role"],
            "phone_masked": row["phone_masked"],
            "is_demo": bool(row["is_demo"]),
        },
    }


@router.post("/login")
def login(payload: LoginRequest) -> dict[str, Any]:
    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM users WHERE lower(email) = lower(?)",
            (payload.email.strip(),),
        ).fetchone()
    if not row or not verify_password(payload.password, row["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password."
        )
    if not row["is_active"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Account is suspended."
        )
    token = create_access_token(row["id"], row["role"], row["email"], row["full_name"])
    return _user_response(row, token)


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest) -> dict[str, Any]:
    now = utc_now_iso()
    user_id = str(uuid.uuid4())
    email = payload.email.strip().lower()
    with get_db() as conn:
        exists = conn.execute("SELECT 1 FROM users WHERE lower(email) = ?", (email,)).fetchone()
        if exists:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists.",
            )
        conn.execute(
            """
            INSERT INTO users (id, email, password_hash, full_name, role, phone_masked, is_demo, is_active, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, '+91-XXXXX-DEMO', 1, 1, ?, ?)
            """,
            (user_id, email, hash_password(payload.password), payload.full_name.strip(), payload.role, now, now),
        )
        if payload.role == "provider":
            conn.execute(
                """
                INSERT INTO providers (
                  id, user_id, service_name, service_types_json, base_lat, base_lng, base_label,
                  coverage_radius_km, is_available, rating, completed_jobs, avg_response_min,
                  is_simulated, created_at, updated_at
                ) VALUES (?, ?, ?, '["fuel_delivery","flat_tyre","battery_jump"]', 17.5146, 78.8880, 'Bhongir Demo Zone', 20.0, 1, 5.0, 0, 15.0, 1, ?, ?)
                """,
                (str(uuid.uuid4()), user_id, payload.service_name or f"{payload.full_name.strip()} Unit (Sim)", now, now),
            )
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    token = create_access_token(row["id"], row["role"], row["email"], row["full_name"])
    return _user_response(row, token)


@router.post("/demo-login")
def demo_login(payload: DemoLoginRequest) -> dict[str, Any]:
    if not settings.demo_mode:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo mode is disabled in this environment.",
        )
    demo_emails = {
        "traveller": "traveller.demo@fuelrescue.local",
        "provider": "provider.demo@fuelrescue.local",
        "admin": "admin.demo@fuelrescue.local",
    }
    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM users WHERE email = ?", (demo_emails[payload.role],)
        ).fetchone()
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Demo account not found. Try resetting demo data.",
        )
    token = create_access_token(row["id"], row["role"], row["email"], row["full_name"])
    return _user_response(row, token)


@router.get("/me")
def me(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return {"user": user}
