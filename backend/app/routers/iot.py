"""Simulated IoT devices, LoRa gateways, message logs, and packet simulator endpoints."""

from __future__ import annotations

import json
import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from app.database import get_db, log_analytics, utc_now_iso
from app.iot_simulator import simulate_delivery
from app.schemas import SimulateGatewayTogglePayload, SimulatePacketPayload
from app.security import get_current_user, require_roles

router = APIRouter(prefix="/api/iot", tags=["IoT & LoRa Simulation"])


@router.get("/overview")
def get_iot_overview() -> dict[str, Any]:
    with get_db() as conn:
        gateways = [
            {**dict(g), "is_simulated": bool(g["is_simulated"])}
            for g in conn.execute("SELECT * FROM simulated_gateways ORDER BY gateway_code").fetchall()
        ]
        devices = [
            {**dict(d), "is_simulated": bool(d["is_simulated"])}
            for d in conn.execute("SELECT * FROM simulated_devices ORDER BY device_code").fetchall()
        ]
        logs = [
            {**dict(m), "payload": json.loads(m["payload_json"] or "{}"), "is_simulated": bool(m["is_simulated"])}
            for m in conn.execute(
                "SELECT * FROM message_logs ORDER BY created_at DESC LIMIT 80"
            ).fetchall()
        ]

    latencies = [m["latency_ms"] for m in logs if m["latency_ms"] is not None]
    delivered_count = sum(1 for m in logs if m["delivery_status"] in ("delivered", "acknowledged"))
    failed_count = sum(1 for m in logs if m["delivery_status"] == "failed")
    total_logs = len(logs)

    return {
        "is_simulated": True,
        "simulation_disclaimer": (
            "All devices, gateways, RSSI/SNR metrics, and LoRa messages are software-simulated. "
            "Browser software alone cannot establish LoRa RF connectivity."
        ),
        "gateways": gateways,
        "devices": devices,
        "message_logs": logs,
        "stats": {
            "total_messages": total_logs,
            "delivered_messages": delivered_count,
            "failed_messages": failed_count,
            "delivery_success_rate_pct": round((delivered_count / total_logs) * 100, 1) if total_logs else 0.0,
            "avg_latency_ms": round(sum(latencies) / len(latencies), 0) if latencies else None,
            "online_gateways": sum(1 for g in gateways if g["status"] == "online"),
            "total_gateways": len(gateways),
            "online_devices": sum(1 for d in devices if d["status"] == "online"),
            "total_devices": len(devices),
        },
    }


@router.patch("/gateways/{gateway_id}/status")
def set_gateway_status(
    gateway_id: str,
    payload: SimulateGatewayTogglePayload,
    user: dict[str, Any] = Depends(require_roles("admin", "provider")),
) -> dict[str, Any]:
    now = utc_now_iso()
    with get_db() as conn:
        row = conn.execute("SELECT * FROM simulated_gateways WHERE id = ?", (gateway_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Simulated gateway not found.")
        conn.execute(
            "UPDATE simulated_gateways SET status = ?, last_heartbeat_at = ? WHERE id = ?",
            (payload.status, now, gateway_id),
        )
        log_analytics(conn, str(uuid.uuid4()), "gateway_status_changed", user["role"], metadata={"gateway_code": row["gateway_code"], "status": payload.status})
        updated = conn.execute("SELECT * FROM simulated_gateways WHERE id = ?", (gateway_id,)).fetchone()
    return {"gateway": {**dict(updated), "is_simulated": bool(updated["is_simulated"])}}


@router.post("/simulate-packet")
def simulate_packet(
    payload: SimulatePacketPayload,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    now = utc_now_iso()
    with get_db() as conn:
        device = conn.execute("SELECT * FROM simulated_devices WHERE id = ?", (payload.device_id,)).fetchone()
        if not device:
            raise HTTPException(status_code=404, detail="Simulated device not found.")
        gateways = [dict(g) for g in conn.execute("SELECT * FROM simulated_gateways").fetchall()]
        sim = simulate_delivery(payload.scenario, payload.lat, payload.lng, gateways, attempt_number=1)

        msg_id = str(uuid.uuid4())
        conn.execute(
            """
            INSERT INTO message_logs (
              id, request_id, device_id, gateway_id, direction, channel, scenario,
              payload_json, delivery_status, latency_ms, rssi_dbm, snr_db,
              attempt_number, error_reason, is_simulated, created_at
            ) VALUES (?, NULL, ?, ?, 'uplink', ?, ?, ?, ?, ?, ?, ?, 1, ?, 1, ?)
            """,
            (
                msg_id,
                payload.device_id,
                sim["gateway_id"],
                sim["channel"],
                payload.scenario,
                json.dumps(
                    {
                        "device_code": device["device_code"],
                        "category": payload.category,
                        "lat": round(payload.lat, 5),
                        "lng": round(payload.lng, 5),
                        "note": payload.note,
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
        # Update device telemetry
        dev_status = "online" if sim["delivery_status"] == "delivered" else "offline"
        conn.execute(
            """
            UPDATE simulated_devices
            SET last_lat = ?, last_lng = ?, rssi_dbm = ?, snr_db = ?, status = ?, last_seen_at = ?
            WHERE id = ?
            """,
            (payload.lat, payload.lng, sim["rssi_dbm"], sim["snr_db"], dev_status, now, payload.device_id),
        )
        log = conn.execute("SELECT * FROM message_logs WHERE id = ?", (msg_id,)).fetchone()
    return {
        "message": {**dict(log), "payload": json.loads(log["payload_json"] or "{}")},
        "simulation": sim,
    }
