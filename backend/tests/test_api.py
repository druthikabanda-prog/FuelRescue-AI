"""Automated API test suite for FuelRescue AI FastAPI backend."""

from __future__ import annotations

import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Use an isolated temporary SQLite database for tests
_tmp_db = Path(tempfile.gettempdir()) / "fuelrescue_test_suite.db"
os.environ["SQLITE_DB_PATH"] = str(_tmp_db)
os.environ["DEMO_MODE"] = "true"
os.environ["ALLOW_LIVE_HARDWARE_INGEST"] = "false"

from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    if _tmp_db.exists():
        _tmp_db.unlink()
    with TestClient(app) as c:
        yield c
    if _tmp_db.exists():
        _tmp_db.unlink()


def _demo_token(client: TestClient, role: str) -> str:
    res = client.post("/api/auth/demo-login", json={"role": role})
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def test_health_and_root(client: TestClient):
    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["ai_classifier"] == "rule_based_v1"
    assert body["iot_mode"] == "simulated"

    root = client.get("/")
    assert root.status_code == 200
    assert root.json()["team"] == "VISION HUNTERS"


def test_auth_login_and_rbac(client: TestClient):
    # Bad login fails cleanly
    bad = client.post(
        "/api/auth/login",
        json={"email": "traveller.demo@fuelrescue.local", "password": "wrong"},
    )
    assert bad.status_code == 401

    # Unauthenticated request rejected
    unauth = client.get("/api/requests")
    assert unauth.status_code == 401

    # Traveller cannot access admin users or metrics
    t_token = _demo_token(client, "traveller")
    t_headers = {"Authorization": f"Bearer {t_token}"}
    assert client.get("/api/admin/users", headers=t_headers).status_code == 403
    assert client.get("/api/admin/metrics", headers=t_headers).status_code == 403

    # Admin can access both
    a_token = _demo_token(client, "admin")
    a_headers = {"Authorization": f"Bearer {a_token}"}
    users = client.get("/api/admin/users", headers=a_headers)
    assert users.status_code == 200
    assert len(users.json()) >= 4


def test_register_new_traveller(client: TestClient):
    res = client.post(
        "/api/auth/register",
        json={
            "email": "student.test@aurora.edu.in",
            "password": "Password@123",
            "full_name": "Test Student",
            "role": "traveller",
        },
    )
    assert res.status_code == 201
    assert res.json()["user"]["role"] == "traveller"
    # Duplicate email returns 409
    dup = client.post(
        "/api/auth/register",
        json={
            "email": "student.test@aurora.edu.in",
            "password": "Password@123",
            "full_name": "Test Student",
            "role": "traveller",
        },
    )
    assert dup.status_code == 409


def test_ai_rule_based_classifier(client: TestClient):
    res = client.post(
        "/api/ai/classify",
        json={
            "description": "Ran out of petrol near NH-163 highway at night, completely alone.",
            "selected_category": "fuel_delivery",
            "vehicle_type": "hatchback",
            "location_label": "Near Aurora University, Bhongir",
            "comm_scenario": "gateway_reachable",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["suggested_category"] == "fuel_delivery"
    assert body["suggested_priority"] == "high"
    assert body["classification_source"] == "rule_based_v1"
    assert "Rule-Based" in body["classification_label"]

    # Safety escalation elevates to critical
    med = client.post(
        "/api/ai/classify",
        json={
            "description": "Car accident with smoke and injured passenger in middle of road.",
            "selected_category": "other",
            "vehicle_type": "sedan",
            "location_label": "Bibinagar",
            "comm_scenario": "internet_available",
        },
    )
    assert med.status_code == 200
    assert med.json()["suggested_category"] == "medical_escalate"
    assert med.json()["suggested_priority"] == "critical"
    assert med.json()["needs_human_review"] is True


def test_three_connectivity_scenarios_and_honest_failure(client: TestClient):
    t_token = _demo_token(client, "traveller")
    p_token = _demo_token(client, "provider")
    t_headers = {"Authorization": f"Bearer {t_token}"}
    p_headers = {"Authorization": f"Bearer {p_token}"}

    # Scenario 1: Internet available -> delivered
    r1 = client.post(
        "/api/requests",
        headers=t_headers,
        json={
            "vehicle_type": "sedan",
            "category": "battery_jump",
            "description": "Dead battery in college parking lot during daytime.",
            "lat": 17.515,
            "lng": 78.889,
            "location_label": "Aurora University Main Gate",
            "comm_scenario": "internet_available",
        },
    )
    assert r1.status_code == 201
    req1 = r1.json()["request"]
    assert req1["status"] == "delivered"
    assert req1["delivered_at"] is not None

    # Scenario 2: Internet unavailable, gateway reachable -> delivered via simulated LoRa
    r2 = client.post(
        "/api/requests",
        headers=t_headers,
        json={
            "vehicle_type": "two_wheeler",
            "category": "fuel_delivery",
            "description": "Out of petrol near Bibinagar toll road, hazard lights on.",
            "lat": 17.468,
            "lng": 78.799,
            "location_label": "Bibinagar Highway Turn",
            "comm_scenario": "gateway_reachable",
        },
    )
    assert r2.status_code == 201
    req2 = r2.json()["request"]
    assert req2["status"] == "delivered"
    assert "Simulated LoRa Relay" in req2["transport_channel"]

    # Scenario 3: No internet, no gateway -> NEVER marked delivered!
    r3 = client.post(
        "/api/requests",
        headers=t_headers,
        json={
            "vehicle_type": "suv",
            "category": "flat_tyre",
            "description": "Tyre burst on isolated highway stretch with zero signal.",
            "lat": 17.710,
            "lng": 79.150,
            "location_label": "Remote NH-163 East",
            "comm_scenario": "no_gateway",
        },
    )
    assert r3.status_code == 201
    req3 = r3.json()["request"]
    assert req3["status"] == "delivery_failed"
    assert req3["delivered_at"] is None
    assert req3["last_delivery_error"] is not None

    # Provider CANNOT acknowledge or accept an undelivered request
    illegal = client.patch(
        f"/api/requests/{req3['id']}/status",
        headers=p_headers,
        json={"status": "acknowledged"},
    )
    assert illegal.status_code == 409

    # Retry while gateway becomes reachable -> now delivered!
    retry = client.post(
        f"/api/requests/{req3['id']}/retry-delivery",
        headers=t_headers,
        json={"comm_scenario": "gateway_reachable"},
    )
    assert retry.status_code == 200
    assert retry.json()["request"]["status"] == "delivered"
    assert retry.json()["request"]["delivery_attempts"] == 2

    # Full provider workflow: delivered -> acknowledged -> accepted -> in_progress -> completed
    for next_status in ["acknowledged", "accepted", "in_progress", "completed"]:
        upd = client.patch(
            f"/api/requests/{req3['id']}/status",
            headers=p_headers,
            json={"status": next_status, "note": f"Test transition to {next_status}"},
        )
        assert upd.status_code == 200, upd.text
        assert upd.json()["request"]["status"] == next_status


def test_traveller_cancellation_and_iot_simulation(client: TestClient):
    t_token = _demo_token(client, "traveller")
    t_headers = {"Authorization": f"Bearer {t_token}"}
    created = client.post(
        "/api/requests",
        headers=t_headers,
        json={
            "vehicle_type": "hatchback",
            "category": "lockout",
            "description": "Keys locked inside hatchback at Bhongir market.",
            "lat": 17.510,
            "lng": 78.890,
            "location_label": "Bhongir Town Center",
            "comm_scenario": "internet_available",
        },
    ).json()["request"]

    cancelled = client.patch(
        f"/api/requests/{created['id']}/status",
        headers=t_headers,
        json={"status": "cancelled", "note": "Found spare key"},
    )
    assert cancelled.status_code == 200
    assert cancelled.json()["request"]["status"] == "cancelled"

    # IoT overview + simulated packet
    overview = client.get("/api/iot/overview")
    assert overview.status_code == 200
    assert overview.json()["is_simulated"] is True
    assert len(overview.json()["gateways"]) == 4

    pkt = client.post(
        "/api/iot/simulate-packet",
        headers=t_headers,
        json={
            "device_id": "40000000-0000-4000-8000-000000000001",
            "scenario": "no_gateway",
            "category": "fuel_delivery",
        },
    )
    assert pkt.status_code == 200
    assert pkt.json()["simulation"]["delivery_status"] == "failed"


def test_admin_metrics_and_hardware_guard(client: TestClient):
    a_token = _demo_token(client, "admin")
    a_headers = {"Authorization": f"Bearer {a_token}"}
    metrics = client.get("/api/admin/metrics", headers=a_headers)
    assert metrics.status_code == 200
    kpis = metrics.json()["kpis"]
    assert kpis["total_requests"] >= 8
    assert kpis["total_gateways"] == 4

    # Live hardware ingest is intentionally disabled in prototype mode
    spec = client.get("/api/hardware/spec")
    assert spec.status_code == 200
    assert spec.json()["allow_live_hardware_ingest"] is False

    hw = client.post(
        "/api/hardware/ingest",
        json={
            "device_code": "FR-NODE-101",
            "gateway_code": "GW-BHG-01",
            "gps_lat": 17.5146,
            "gps_lng": 78.8880,
            "battery_pct": 85,
            "category_code": "fuel_delivery",
            "payload_seq": 1,
        },
    )
    assert hw.status_code == 503

    # Demo reset restores clean deterministic baseline
    reset = client.post("/api/admin/reset-demo", headers=a_headers)
    assert reset.status_code == 200
    metrics_after = client.get("/api/admin/metrics", headers=a_headers).json()
    assert metrics_after["kpis"]["total_requests"] == 8
