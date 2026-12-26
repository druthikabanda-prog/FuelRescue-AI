"""Documented ingestion interface for future supervised ESP32 + GPS + LoRa hardware testing."""

from __future__ import annotations

import hmac
from typing import Any

from fastapi import APIRouter, Header, HTTPException, status

from app.config import settings
from app.schemas import HardwareIngestPacket

router = APIRouter(prefix="/api/hardware", tags=["Future Hardware Integration"])


@router.get("/spec")
def hardware_integration_spec() -> dict[str, Any]:
    return {
        "status": "interface_ready_disabled_for_live_rf",
        "allow_live_hardware_ingest": settings.allow_live_hardware_ingest,
        "recommended_hardware_stack": [
            "ESP32-WROOM / Heltec LoRa 32 V3 (MCU + Wi-Fi/BLE)",
            "NEO-6M / NEO-M8N GNSS GPS Module (UART)",
            "SX1278 (433 MHz) or SX1262 (865–867 MHz India ISM Band) LoRa Transceiver",
            "Li-Ion 18650 Battery + TP4056 / Solar MPPT Charge Controller",
            "Relay / Gateway Node with 4G LTE or Fiber Backhaul",
        ],
        "endpoint": "POST /api/hardware/ingest",
        "required_header": "X-Gateway-Api-Key: <configured HARDWARE_INGEST_API_KEY>",
        "compliance_note": (
            "Before any outdoor RF test in India, verify permitted ISM frequency bands, "
            "power limits, and institutional supervision requirements."
        ),
        "sample_payload": {
            "device_code": "FR-NODE-101",
            "gateway_code": "GW-BHG-01",
            "gps_lat": 17.5146,
            "gps_lng": 78.888,
            "battery_pct": 87,
            "rssi_dbm": -78,
            "snr_db": 6.5,
            "category_code": "fuel_delivery",
            "payload_seq": 42,
            "raw_metadata": {"sf": 7, "bw_khz": 125},
        },
    }


@router.post("/ingest")
def ingest_hardware_packet(
    packet: HardwareIngestPacket,
    x_gateway_api_key: str | None = Header(default=None),
) -> dict[str, Any]:
    if not settings.allow_live_hardware_ingest:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Live hardware ingestion is disabled in prototype mode "
                "(set ALLOW_LIVE_HARDWARE_INGEST=true only for supervised lab testing)."
            ),
        )
    if not x_gateway_api_key or not hmac.compare_digest(
        x_gateway_api_key, settings.hardware_ingest_api_key
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing gateway API key.",
        )
    return {
        "accepted": True,
        "device_code": packet.device_code,
        "gateway_code": packet.gateway_code,
        "payload_seq": packet.payload_seq,
        "note": "Validated packet contract for future supervised ESP32/LoRa gateway integration.",
    }
