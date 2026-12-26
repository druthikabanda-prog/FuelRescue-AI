"""
IoT & LoRa communication simulation engine for FuelRescue AI.

SIMULATION NOTICE:
Every device, gateway, RSSI/SNR value, and LoRa packet in this module is
strictly software-simulated. Browser software alone does NOT establish LoRa
radio connectivity. Real RF communication requires physical ESP32 + LoRa
transceivers and a connected gateway under supervised testing.
"""

from __future__ import annotations

import math
import random
from typing import Any


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lng = math.radians(lng2 - lng1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(d_lng / 2) ** 2
    )
    return r * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def find_best_gateway(
    lat: float, lng: float, gateways: list[dict[str, Any]]
) -> tuple[dict[str, Any] | None, float | None]:
    """Return nearest online/degraded gateway within coverage (or nearest active if slightly outside)."""
    active = [g for g in gateways if g["status"] in ("online", "degraded")]
    if not active:
        return None, None
    ranked = sorted(
        ((g, haversine_km(lat, lng, g["lat"], g["lng"])) for g in active),
        key=lambda item: item[1],
    )
    return ranked[0]


def simulate_delivery(
    scenario: str,
    lat: float,
    lng: float,
    gateways: list[dict[str, Any]],
    attempt_number: int = 1,
) -> dict[str, Any]:
    """
    Simulate message delivery for one of three explicit scenarios:
    1. internet_available  -> delivered via HTTPS (Simulated)
    2. gateway_reachable   -> delivered via LoRa 433/865MHz Relay -> Virtual Gateway (Simulated)
    3. no_gateway          -> delivery_failed / queued_offline (NEVER marked delivered!)
    """
    if scenario == "internet_available":
        latency = random.randint(95, 290)
        return {
            "request_status": "delivered",
            "delivery_status": "delivered",
            "channel": "Cellular / Internet HTTPS (Simulated)",
            "gateway_id": None,
            "gateway_name": None,
            "latency_ms": latency,
            "rssi_dbm": random.randint(-76, -58),
            "snr_db": round(random.uniform(7.5, 13.8), 1),
            "error_reason": None,
            "attempt_number": attempt_number,
        }

    if scenario == "gateway_reachable":
        gateway, dist_km = find_best_gateway(lat, lng, gateways)
        if not gateway:
            return {
                "request_status": "delivery_failed",
                "delivery_status": "failed",
                "channel": "Simulated LoRa Relay (No Active Gateway)",
                "gateway_id": None,
                "gateway_name": None,
                "latency_ms": None,
                "rssi_dbm": None,
                "snr_db": None,
                "error_reason": "All virtual gateways are currently offline; packet queued locally for retry.",
                "attempt_number": attempt_number,
            }
        dist = max(0.4, min(dist_km or 3.5, 22.0))
        # Rough synthetic attenuation curve for demonstration only (not RF field measurement)
        rssi = int(-62 - dist * 2.4 + random.randint(-4, 4))
        snr = round(max(-9.5, 10.5 - dist * 0.7 + random.uniform(-1.0, 1.0)), 1)
        degraded_penalty = 450 if gateway["status"] == "degraded" else 0
        latency = random.randint(850, 1950) + degraded_penalty
        return {
            "request_status": "delivered",
            "delivery_status": "delivered",
            "channel": f"Simulated LoRa Relay → {gateway['gateway_code']}",
            "gateway_id": gateway["id"],
            "gateway_name": gateway["name"],
            "latency_ms": latency,
            "rssi_dbm": max(-122, min(-55, rssi)),
            "snr_db": snr,
            "error_reason": None,
            "attempt_number": attempt_number,
        }

    # Scenario 3: no_gateway — strictly honest failure state!
    return {
        "request_status": "delivery_failed",
        "delivery_status": "failed",
        "channel": "Local Device Queue (No Internet / No Gateway)",
        "gateway_id": None,
        "gateway_name": None,
        "latency_ms": None,
        "rssi_dbm": None,
        "snr_db": None,
        "error_reason": (
            "Communication unavailable: no cellular internet and no compatible gateway within simulated radio range. "
            "Request is stored locally as NOT DELIVERED."
        ),
        "attempt_number": attempt_number,
    }
