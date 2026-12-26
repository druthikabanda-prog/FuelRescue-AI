"""Assistance request CRUD, honest delivery simulation, retries, and workflow transitions."""

from __future__ import annotations

import json
import sqlite3
import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.ai_engine import active_classifier
from app.database import get_db, log_analytics, utc_now_iso
from app.iot_simulator import simulate_delivery
from app.schemas import (
    CreateAssistanceRequest,
    RetryMessagePayload,
    UpdateRequestStatusPayload,
)
from app.security import get_current_user

router = APIRouter(prefix="/api/requests", tags=["Assistance Requests"])

ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    "submitted": {"delivered", "delivery_failed", "queued_offline", "cancelled"},
    "queued_offline": {"delivered", "delivery_failed", "cancelled"},
    "delivery_failed": {"delivered", "delivery_failed", "cancelled"},
    "delivered": {"acknowledged", "declined", "cancelled"},
    "acknowledged": {"accepted", "declined", "cancelled"},
    "accepted": {"in_progress", "completed", "cancelled"},
    "in_progress": {"completed", "cancelled"},
    "completed": set(),
    "cancelled": set(),
    "declined": {"acknowledged", "cancelled"},
}


def serialize_request(row: sqlite3.Row) -> dict[str, Any]:
    d = dict(row)
    return {
        "id": d["id"],
        "reference_code": d["reference_code"],
        "traveller_id": d["traveller_id"],
        "traveller_name": d["traveller_name"],
        "assigned_provider_id": d["assigned_provider_id"],
        "device_id": d["device_id"],
        "gateway_id": d["gateway_id"],
        "vehicle_type": d["vehicle_type"],
        "category": d["category"],
        "description": d["description"],
        "lat": d["lat"],
        "lng": d["lng"],
        "location_label": d["location_label"],
        "status": d["status"],
        "comm_scenario": d["comm_scenario"],
        "transport_channel": d["transport_channel"],
        "delivery_attempts": d["delivery_attempts"],
        "last_delivery_error": d["last_delivery_error"],
        "ai_suggested_category": d["ai_suggested_category"],
        "ai_suggested_priority": d["ai_suggested_priority"],
        "ai_classification_source": d["ai_classification_source"],
        "ai_confidence_note": d["ai_confidence_note"],
        "ai_summary": d["ai_summary"],
        "ai_missing_info_flags": json.loads(d["ai_missing_info_flags_json"] or "[]"),
        "ai_needs_human_review": bool(d["ai_needs_human_review"]),
        "reviewed_by_provider": bool(d["reviewed_by_provider"]),
        "final_priority": d["final_priority"],
        "eta_minutes": d["eta_minutes"],
        "submitted_at": d["submitted_at"],
        "delivered_at": d["delivered_at"],
        "acknowledged_at": d["acknowledged_at"],
        "accepted_at": d["accepted_at"],
        "completed_at": d["completed_at"],
        "cancelled_at": d["cancelled_at"],
        "is_simulated": bool(d["is_simulated"]),
        "updated_at": d["updated_at"],
    }


def _generate_ref(conn: sqlite3.Connection) -> str:
    count = conn.execute("SELECT COUNT(*) FROM assistance_requests").fetchone()[0]
    return f"FR-2026-{1001 + count + 1:04d}-{str(uuid.uuid4())[:2].upper()}"


@router.get("")
def list_requests(
    status_filter: str | None = Query(default=None, alias="status"),
    category: str | None = Query(default=None),
    priority: str | None = Query(default=None),
    search: str | None = Query(default=None),
    mine_only: bool = Query(default=False),
    user: dict[str, Any] = Depends(get_current_user),
) -> list[dict[str, Any]]:
    clauses: list[str] = []
    params: list[Any] = []

    if user["role"] == "traveller" or mine_only:
        clauses.append("traveller_id = ?")
        params.append(user["id"])
    if status_filter and status_filter != "all":
        clauses.append("status = ?")
        params.append(status_filter)
    if category and category != "all":
        clauses.append("category = ?")
        params.append(category)
    if priority and priority != "all":
        clauses.append("final_priority = ?")
        params.append(priority)
    if search:
        like = f"%{search.strip()}%"
        clauses.append(
            "(reference_code LIKE ? OR description LIKE ? OR location_label LIKE ? OR traveller_name LIKE ?)"
        )
        params.extend([like, like, like, like])

    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with get_db() as conn:
        rows = conn.execute(
            f"SELECT * FROM assistance_requests {where} ORDER BY submitted_at DESC",
            params,
        ).fetchall()
    return [serialize_request(r) for r in rows]


@router.get("/{request_id}")
def get_request_detail(
    request_id: str,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM assistance_requests WHERE id = ?", (request_id,)
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Assistance request not found.")
        if user["role"] == "traveller" and row["traveller_id"] != user["id"]:
            raise HTTPException(status_code=403, detail="Access denied for this request.")
        history = [
            dict(h)
            for h in conn.execute(
                "SELECT * FROM request_status_history WHERE request_id = ? ORDER BY created_at ASC",
                (request_id,),
            ).fetchall()
        ]
        messages = [
            {**dict(m), "payload": json.loads(m["payload_json"] or "{}")}
            for m in conn.execute(
                "SELECT * FROM message_logs WHERE request_id = ? ORDER BY created_at DESC",
                (request_id,),
            ).fetchall()
        ]
    return {
        "request": serialize_request(row),
        "history": history,
        "messages": messages,
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def create_request(
    payload: CreateAssistanceRequest,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    now = utc_now_iso()
    req_id = str(uuid.uuid4())

    ai = active_classifier.classify(
        description=payload.description,
        selected_category=payload.category,
        vehicle_type=payload.vehicle_type,
        location_label=payload.location_label,
        comm_scenario=payload.comm_scenario,
    )

    with get_db() as conn:
        ref = _generate_ref(conn)
        gateways = [dict(g) for g in conn.execute("SELECT * FROM simulated_gateways").fetchall()]
        sim = simulate_delivery(
            scenario=payload.comm_scenario,
            lat=payload.lat,
            lng=payload.lng,
            gateways=gateways,
            attempt_number=1,
        )

        # Pick default device if not provided
        device_id = payload.device_id
        if not device_id:
            dev = conn.execute(
                "SELECT id FROM simulated_devices WHERE owner_user_id = ? LIMIT 1", (user["id"],)
            ).fetchone()
            device_id = dev["id"] if dev else "40000000-0000-4000-8000-000000000001"

        final_status = sim["request_status"]  # 'delivered' OR 'delivery_failed' (never fake!)
        delivered_at = now if final_status == "delivered" else None
        eta_est = 14 if final_status == "delivered" and payload.comm_scenario == "internet_available" else (
            19 if final_status == "delivered" else None
        )

        conn.execute(
            """
            INSERT INTO assistance_requests (
              id, reference_code, traveller_id, traveller_name, assigned_provider_id,
              device_id, gateway_id, vehicle_type, category, description, lat, lng,
              location_label, status, comm_scenario, transport_channel, delivery_attempts,
              last_delivery_error, ai_suggested_category, ai_suggested_priority,
              ai_classification_source, ai_confidence_note, ai_summary,
              ai_missing_info_flags_json, ai_needs_human_review, reviewed_by_provider,
              final_priority, eta_minutes, submitted_at, delivered_at,
              is_simulated, updated_at
            ) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, 1, ?)
            """,
            (
                req_id,
                ref,
                user["id"],
                user["full_name"],
                device_id,
                sim["gateway_id"],
                payload.vehicle_type,
                payload.category,
                payload.description.strip(),
                payload.lat,
                payload.lng,
                payload.location_label.strip(),
                final_status,
                payload.comm_scenario,
                sim["channel"],
                sim["error_reason"],
                ai["suggested_category"],
                ai["suggested_priority"],
                ai["classification_source"],
                ai["confidence_note"],
                ai["operator_summary"],
                json.dumps(ai["missing_info_flags"]),
                1 if ai["needs_human_review"] else 0,
                ai["suggested_priority"],
                eta_est,
                now,
                delivered_at,
                now,
            ),
        )

        # History: submitted
        conn.execute(
            """
            INSERT INTO request_status_history (id, request_id, from_status, to_status, actor_name, actor_role, note, channel, created_at)
            VALUES (?, ?, NULL, 'submitted', ?, ?, 'Simulated SOS request submitted by traveller.', ?, ?)
            """,
            (str(uuid.uuid4()), req_id, user["full_name"], user["role"], sim["channel"], now),
        )

        # History: honest delivery result
        conn.execute(
            """
            INSERT INTO request_status_history (id, request_id, from_status, to_status, actor_name, actor_role, note, channel, created_at)
            VALUES (?, ?, 'submitted', ?, 'IoT Simulator', 'system', ?, ?, ?)
            """,
            (
                str(uuid.uuid4()),
                req_id,
                final_status,
                (
                    f"Simulated delivery confirmed ({sim['latency_ms']} ms)."
                    if final_status == "delivered"
                    else sim["error_reason"]
                ),
                sim["channel"],
                now,
            ),
        )

        # Message log packet
        conn.execute(
            """
            INSERT INTO message_logs (
              id, request_id, device_id, gateway_id, direction, channel, scenario,
              payload_json, delivery_status, latency_ms, rssi_dbm, snr_db,
              attempt_number, error_reason, is_simulated, created_at
            ) VALUES (?, ?, ?, ?, 'uplink', ?, ?, ?, ?, ?, ?, ?, 1, ?, 1, ?)
            """,
            (
                str(uuid.uuid4()),
                req_id,
                device_id,
                sim["gateway_id"],
                sim["channel"],
                payload.comm_scenario,
                json.dumps(
                    {
                        "ref": ref,
                        "category": payload.category,
                        "priority_rule": ai["suggested_priority"],
                        "lat": round(payload.lat, 5),
                        "lng": round(payload.lng, 5),
                        "simulated": True,
                    }
                ),
                sim["delivery_status"],
                sim["latency_ms"],
                sim["rssi_dbm"],
                sim["snr_db"],
                sim["error_reason"],
                now,
            ),
        )

        # Notifications
        if final_status == "delivered":
            conn.execute(
                """
                INSERT INTO notifications (id, user_id, role_target, request_id, title, body, severity, is_read, created_at)
                VALUES (?, NULL, 'provider', ?, ?, ?, 'warning', 0, ?)
                """,
                (
                    str(uuid.uuid4()),
                    req_id,
                    f"New Delivered Demo Request ({ref})",
                    f"{payload.category.replace('_', ' ').title()} near {payload.location_label}. AI rule priority: {ai['suggested_priority'].upper()}.",
                    now,
                ),
            )
            log_analytics(conn, str(uuid.uuid4()), "request_delivered", user["role"], req_id, {"scenario": payload.comm_scenario, "latency_ms": sim["latency_ms"]})
        else:
            conn.execute(
                """
                INSERT INTO notifications (id, user_id, role_target, request_id, title, body, severity, is_read, created_at)
                VALUES (?, ?, 'traveller', ?, ?, ?, 'error', 0, ?)
                """,
                (
                    str(uuid.uuid4()),
                    user["id"],
                    req_id,
                    f"Delivery Failed ({ref})",
                    "No internet and no compatible gateway reachable. Your request is queued locally and NOT marked delivered.",
                    now,
                ),
            )
            conn.execute(
                """
                INSERT INTO notifications (id, user_id, role_target, request_id, title, body, severity, is_read, created_at)
                VALUES (?, NULL, 'admin', ?, ?, ?, 'error', 0, ?)
                """,
                (
                    str(uuid.uuid4()),
                    req_id,
                    f"Simulated Comm Failure ({ref})",
                    sim["error_reason"] or "Packet delivery failed.",
                    now,
                ),
            )
            log_analytics(conn, str(uuid.uuid4()), "delivery_failed", "system", req_id, {"scenario": payload.comm_scenario})

        row = conn.execute("SELECT * FROM assistance_requests WHERE id = ?", (req_id,)).fetchone()
    return {
        "request": serialize_request(row),
        "simulation": sim,
        "ai_triage": ai,
    }


@router.patch("/{request_id}/status")
def update_request_status(
    request_id: str,
    payload: UpdateRequestStatusPayload,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    now = utc_now_iso()
    with get_db() as conn:
        row = conn.execute("SELECT * FROM assistance_requests WHERE id = ?", (request_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Assistance request not found.")

        current = row["status"]
        target = payload.status

        # RBAC check
        if user["role"] == "traveller":
            if row["traveller_id"] != user["id"]:
                raise HTTPException(status_code=403, detail="You can only modify your own requests.")
            if target != "cancelled":
                raise HTTPException(status_code=403, detail="Travellers may only cancel their own requests.")
        elif user["role"] == "provider":
            if target in ("delivered", "delivery_failed"):
                raise HTTPException(status_code=400, detail="Delivery status is controlled by the communication simulator.")
        # Never allow jumping from delivery_failed straight to acknowledged/accepted/completed!
        if current in ("delivery_failed", "queued_offline") and target not in ("cancelled", "delivered", "delivery_failed"):
            raise HTTPException(
                status_code=409,
                detail="Cannot acknowledge or accept an undelivered request. Retry communication delivery first.",
            )
        if target != current and target not in ALLOWED_TRANSITIONS.get(current, set()):
            raise HTTPException(
                status_code=409,
                detail=f"Invalid transition from '{current}' to '{target}'.",
            )

        assigned_provider_id = row["assigned_provider_id"]
        if user["role"] == "provider" and target in ("acknowledged", "accepted", "in_progress", "completed"):
            prov = conn.execute("SELECT id FROM providers WHERE user_id = ? LIMIT 1", (user["id"],)).fetchone()
            if prov:
                assigned_provider_id = prov["id"]

        final_priority = payload.final_priority or row["final_priority"]
        reviewed = 1 if payload.reviewed_by_provider else row["reviewed_by_provider"]
        eta = payload.eta_minutes if payload.eta_minutes is not None else row["eta_minutes"]

        conn.execute(
            """
            UPDATE assistance_requests
            SET status = ?,
                assigned_provider_id = ?,
                final_priority = ?,
                reviewed_by_provider = ?,
                eta_minutes = ?,
                acknowledged_at = CASE WHEN ? = 'acknowledged' THEN COALESCE(acknowledged_at, ?) ELSE acknowledged_at END,
                accepted_at = CASE WHEN ? = 'accepted' THEN COALESCE(accepted_at, ?) ELSE accepted_at END,
                completed_at = CASE WHEN ? = 'completed' THEN COALESCE(completed_at, ?) ELSE completed_at END,
                cancelled_at = CASE WHEN ? = 'cancelled' THEN COALESCE(cancelled_at, ?) ELSE cancelled_at END,
                updated_at = ?
            WHERE id = ?
            """,
            (
                target,
                assigned_provider_id,
                final_priority,
                reviewed,
                eta,
                target, now,
                target, now,
                target, now,
                target, now,
                now,
                request_id,
            ),
        )

        if target == "completed" and assigned_provider_id:
            conn.execute(
                "UPDATE providers SET completed_jobs = completed_jobs + 1, updated_at = ? WHERE id = ?",
                (now, assigned_provider_id),
            )

        conn.execute(
            """
            INSERT INTO request_status_history (id, request_id, from_status, to_status, actor_name, actor_role, note, channel, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'Dashboard', ?)
            """,
            (
                str(uuid.uuid4()),
                request_id,
                current,
                target,
                user["full_name"],
                user["role"],
                payload.note or f"Status updated to {target.replace('_', ' ')}.",
                now,
            ),
        )

        # Notification for traveller
        if row["traveller_id"] and target in ("acknowledged", "accepted", "in_progress", "completed", "declined"):
            sev = "success" if target in ("accepted", "completed") else ("warning" if target == "declined" else "info")
            conn.execute(
                """
                INSERT INTO notifications (id, user_id, role_target, request_id, title, body, severity, is_read, created_at)
                VALUES (?, ?, 'traveller', ?, ?, ?, ?, 0, ?)
                """,
                (
                    str(uuid.uuid4()),
                    row["traveller_id"],
                    request_id,
                    f"Request {row['reference_code']}: {target.replace('_', ' ').title()}",
                    payload.note or f"Updated by {user['full_name']}.",
                    sev,
                    now,
                ),
            )

        log_analytics(conn, str(uuid.uuid4()), f"status_{target}", user["role"], request_id, {"from": current, "to": target})
        updated = conn.execute("SELECT * FROM assistance_requests WHERE id = ?", (request_id,)).fetchone()
    return {"request": serialize_request(updated)}


@router.post("/{request_id}/retry-delivery")
def retry_request_delivery(
    request_id: str,
    payload: RetryMessagePayload,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    now = utc_now_iso()
    with get_db() as conn:
        row = conn.execute("SELECT * FROM assistance_requests WHERE id = ?", (request_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Assistance request not found.")
        if user["role"] == "traveller" and row["traveller_id"] != user["id"]:
            raise HTTPException(status_code=403, detail="Access denied.")
        if row["status"] not in ("delivery_failed", "queued_offline"):
            raise HTTPException(
                status_code=409, detail="Retry is only available for failed or offline-queued requests."
            )

        scenario = payload.comm_scenario or row["comm_scenario"]
        attempt = int(row["delivery_attempts"]) + 1
        gateways = [dict(g) for g in conn.execute("SELECT * FROM simulated_gateways").fetchall()]
        sim = simulate_delivery(scenario, row["lat"], row["lng"], gateways, attempt_number=attempt)

        new_status = sim["request_status"]
        conn.execute(
            """
            UPDATE assistance_requests
            SET status = ?,
                comm_scenario = ?,
                transport_channel = ?,
                gateway_id = ?,
                delivery_attempts = ?,
                last_delivery_error = ?,
                delivered_at = CASE WHEN ? = 'delivered' THEN ? ELSE delivered_at END,
                eta_minutes = CASE WHEN ? = 'delivered' THEN COALESCE(eta_minutes, 18) ELSE eta_minutes END,
                updated_at = ?
            WHERE id = ?
            """,
            (
                new_status,
                scenario,
                sim["channel"],
                sim["gateway_id"],
                attempt,
                sim["error_reason"],
                new_status,
                now,
                new_status,
                now,
                request_id,
            ),
        )

        conn.execute(
            """
            INSERT INTO message_logs (
              id, request_id, device_id, gateway_id, direction, channel, scenario,
              payload_json, delivery_status, latency_ms, rssi_dbm, snr_db,
              attempt_number, error_reason, is_simulated, created_at
            ) VALUES (?, ?, ?, ?, 'uplink', ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
            """,
            (
                str(uuid.uuid4()),
                request_id,
                row["device_id"],
                sim["gateway_id"],
                sim["channel"],
                scenario,
                json.dumps({"ref": row["reference_code"], "retry": True, "attempt": attempt, "simulated": True}),
                sim["delivery_status"],
                sim["latency_ms"],
                sim["rssi_dbm"],
                sim["snr_db"],
                attempt,
                sim["error_reason"],
                now,
            ),
        )

        conn.execute(
            """
            INSERT INTO request_status_history (id, request_id, from_status, to_status, actor_name, actor_role, note, channel, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                str(uuid.uuid4()),
                request_id,
                row["status"],
                new_status,
                user["full_name"],
                user["role"],
                (
                    f"Retry #{attempt} succeeded via {sim['channel']} ({sim['latency_ms']} ms)."
                    if new_status == "delivered"
                    else f"Retry #{attempt} failed: {sim['error_reason']}"
                ),
                sim["channel"],
                now,
            ),
        )

        log_analytics(conn, str(uuid.uuid4()), "retry_delivery", user["role"], request_id, {"attempt": attempt, "result": new_status, "scenario": scenario})
        updated = conn.execute("SELECT * FROM assistance_requests WHERE id = ?", (request_id,)).fetchone()
    return {"request": serialize_request(updated), "simulation": sim}
