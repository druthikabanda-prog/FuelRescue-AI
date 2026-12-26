"""Admin analytics, notifications, user management, and demo data reset endpoints."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from app.database import get_db, utc_now_iso
from app.security import get_current_user, require_roles
from app.seed import seed_database

router = APIRouter(prefix="/api/admin", tags=["Admin & Analytics"])


def _parse_iso(ts: str | None) -> datetime | None:
    if not ts:
        return None
    try:
        return datetime.fromisoformat(ts.replace("Z", "+00:00"))
    except ValueError:
        return None


@router.get("/metrics")
def get_admin_metrics(
    user: dict[str, Any] = Depends(require_roles("admin", "provider")),
) -> dict[str, Any]:
    with get_db() as conn:
        requests = [dict(r) for r in conn.execute("SELECT * FROM assistance_requests").fetchall()]
        gateways = [dict(g) for g in conn.execute("SELECT * FROM simulated_gateways").fetchall()]
        devices = [dict(d) for d in conn.execute("SELECT * FROM simulated_devices").fetchall()]
        msg_logs = [dict(m) for m in conn.execute("SELECT * FROM message_logs").fetchall()]
        providers = [dict(p) for p in conn.execute("SELECT * FROM providers").fetchall()]

    total = len(requests)
    pending = sum(1 for r in requests if r["status"] in ("submitted", "delivered", "queued_offline", "delivery_failed"))
    active = sum(1 for r in requests if r["status"] in ("acknowledged", "accepted", "in_progress"))
    completed = sum(1 for r in requests if r["status"] == "completed")
    failed_comm = sum(1 for r in requests if r["status"] == "delivery_failed")

    # Average acknowledgement time computed strictly from actual DB timestamps
    ack_minutes: list[float] = []
    for r in requests:
        sub = _parse_iso(r["submitted_at"])
        ack = _parse_iso(r["acknowledged_at"])
        if sub and ack:
            diff_min = (ack - sub).total_seconds() / 60.0
            if diff_min >= 0:
                ack_minutes.append(diff_min)

    avg_ack_min = round(sum(ack_minutes) / len(ack_minutes), 1) if ack_minutes else None

    delivered_msgs = sum(1 for m in msg_logs if m["delivery_status"] in ("delivered", "acknowledged"))
    failed_msgs = sum(1 for m in msg_logs if m["delivery_status"] == "failed")
    total_msgs = len(msg_logs)
    delivery_rate = round((delivered_msgs / total_msgs) * 100, 1) if total_msgs else 0.0

    by_category: dict[str, int] = {}
    by_scenario: dict[str, int] = {}
    by_status: dict[str, int] = {}
    for r in requests:
        by_category[r["category"]] = by_category.get(r["category"], 0) + 1
        by_scenario[r["comm_scenario"]] = by_scenario.get(r["comm_scenario"], 0) + 1
        by_status[r["status"]] = by_status.get(r["status"], 0) + 1

    return {
        "data_source": "sqlite_database_synthetic_demo_records",
        "is_simulated": True,
        "kpis": {
            "total_requests": total,
            "pending_requests": pending,
            "active_cases": active,
            "completed_requests": completed,
            "failed_comm_requests": failed_comm,
            "connected_devices": sum(1 for d in devices if d["status"] == "online"),
            "total_devices": len(devices),
            "online_gateways": sum(1 for g in gateways if g["status"] == "online"),
            "total_gateways": len(gateways),
            "available_providers": sum(1 for p in providers if p["is_available"]),
            "total_providers": len(providers),
            "avg_acknowledgement_min": avg_ack_min,
            "delivery_success_rate_pct": delivery_rate,
            "comm_failure_count": failed_msgs,
            "total_messages": total_msgs,
        },
        "charts": {
            "by_category": [{"category": k, "count": v} for k, v in sorted(by_category.items())],
            "by_scenario": [{"scenario": k, "count": v} for k, v in by_scenario.items()],
            "by_status": [{"status": k, "count": v} for k, v in by_status.items()],
        },
    }


@router.get("/users")
def list_users(
    user: dict[str, Any] = Depends(require_roles("admin")),
) -> list[dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute(
            "SELECT id, email, full_name, role, phone_masked, is_demo, is_active, created_at FROM users ORDER BY created_at DESC"
        ).fetchall()
    return [
        {**dict(r), "is_demo": bool(r["is_demo"]), "is_active": bool(r["is_active"])}
        for r in rows
    ]


@router.get("/notifications")
def list_notifications(
    user: dict[str, Any] = Depends(get_current_user),
) -> list[dict[str, Any]]:
    with get_db() as conn:
        if user["role"] == "admin":
            rows = conn.execute(
                "SELECT * FROM notifications ORDER BY created_at DESC LIMIT 30"
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM notifications WHERE user_id = ? OR role_target = ? ORDER BY created_at DESC LIMIT 30",
                (user["id"], user["role"]),
            ).fetchall()
    return [{**dict(r), "is_read": bool(r["is_read"])} for r in rows]


@router.patch("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: str,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    with get_db() as conn:
        conn.execute("UPDATE notifications SET is_read = 1 WHERE id = ?", (notification_id,))
    return {"ok": True}


@router.post("/reset-demo")
def reset_demo_data(
    user: dict[str, Any] = Depends(require_roles("admin")),
) -> dict[str, Any]:
    with get_db() as conn:
        seed_database(conn, force_reset=True)
    return {"ok": True, "message": "Demo database reset to default synthetic seed.", "reset_at": utc_now_iso()}
