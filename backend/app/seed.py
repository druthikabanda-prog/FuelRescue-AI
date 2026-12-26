"""Deterministic synthetic demo dataset centered around Aurora University, Bhongir & NH-163."""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timedelta, timezone

from app.ai_engine import active_classifier
from app.security import hash_password

DEMO_USERS = [
    (
        "10000000-0000-4000-8000-000000000001",
        "traveller.demo@fuelrescue.local",
        "Demo@1234",
        "Aarav Sharma (Demo)",
        "traveller",
        "+91-XXXXX-0142",
    ),
    (
        "10000000-0000-4000-8000-000000000002",
        "provider.demo@fuelrescue.local",
        "Demo@1234",
        "Vikram Reddy (Demo)",
        "provider",
        "+91-XXXXX-0288",
    ),
    (
        "10000000-0000-4000-8000-000000000003",
        "provider2.demo@fuelrescue.local",
        "Demo@1234",
        "Ananya Rao (Demo)",
        "provider",
        "+91-XXXXX-0391",
    ),
    (
        "10000000-0000-4000-8000-000000000004",
        "admin.demo@fuelrescue.local",
        "Demo@1234",
        "Druthika — Admin (Demo)",
        "admin",
        "+91-XXXXX-0001",
    ),
]


def _iso_ago(minutes: int) -> str:
    return (datetime.now(timezone.utc) - timedelta(minutes=minutes)).isoformat()


def seed_database(conn: sqlite3.Connection, force_reset: bool = False) -> None:
    if force_reset:
        for table in [
            "analytics_events",
            "notifications",
            "message_logs",
            "request_status_history",
            "assistance_requests",
            "simulated_devices",
            "simulated_gateways",
            "providers",
            "users",
        ]:
            conn.execute(f"DELETE FROM {table}")

    existing_users = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
    if existing_users > 0 and not force_reset:
        return

    now = _iso_ago(0)

    # 1. Users
    for uid, email, pwd, name, role, phone in DEMO_USERS:
        conn.execute(
            """
            INSERT INTO users (id, email, password_hash, full_name, role, phone_masked, is_demo, is_active, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, 1, 1, ?, ?)
            """,
            (uid, email, hash_password(pwd), name, role, phone, _iso_ago(4320), now),
        )

    # 2. Providers
    providers = [
        (
            "20000000-0000-4000-8000-000000000001",
            "10000000-0000-4000-8000-000000000002",
            "NH-163 Rapid RoadAssist (Sim)",
            ["fuel_delivery", "battery_jump", "flat_tyre", "towing"],
            17.5105,
            78.8912,
            "Bhongir Bypass Depot",
            28.0,
            1,
            4.8,
            42,
            12.5,
        ),
        (
            "20000000-0000-4000-8000-000000000002",
            "10000000-0000-4000-8000-000000000003",
            "Aurora Corridor Rescue Unit (Sim)",
            ["fuel_delivery", "engine_issue", "medical_escalate", "towing"],
            17.4628,
            78.7905,
            "Bibinagar Highway Hub",
            22.0,
            1,
            4.7,
            29,
            15.2,
        ),
    ]
    for p in providers:
        conn.execute(
            """
            INSERT INTO providers (
              id, user_id, service_name, service_types_json, base_lat, base_lng, base_label,
              coverage_radius_km, is_available, rating, completed_jobs, avg_response_min,
              is_simulated, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
            """,
            (p[0], p[1], p[2], json.dumps(p[3]), p[4], p[5], p[6], p[7], p[8], p[9], p[10], p[11], _iso_ago(4000), now),
        )

    # 3. Simulated Gateways
    gateways = [
        ("30000000-0000-4000-8000-000000000001", "GW-BHG-01", "Aurora Campus Relay Gateway", "Aurora University, Bhongir", 17.5146, 78.8880, 14.0, "online", "Fiber + 4G Failover (Sim)", 99.4, 1),
        ("30000000-0000-4000-8000-000000000002", "GW-BIB-02", "Bibinagar Toll Plaza Gateway", "NH-163 Bibinagar", 17.4662, 78.7950, 12.0, "online", "4G LTE Backhaul (Sim)", 98.2, 2),
        ("30000000-0000-4000-8000-000000000003", "GW-ALR-03", "Alair Sector Relay Gateway", "NH-163 Alair Corridor", 17.6410, 79.0510, 13.0, "degraded", "Solar + 3G Backup (Sim)", 91.8, 9),
        ("30000000-0000-4000-8000-000000000004", "GW-YDG-04", "Yadagirigutta Ridge Gateway", "Yadagirigutta Link Road", 17.5880, 78.9430, 11.0, "offline", "Solar + LoRa Backhaul (Sim)", 84.5, 48),
    ]
    for g in gateways:
        conn.execute(
            """
            INSERT INTO simulated_gateways (
              id, gateway_code, name, location_label, lat, lng, coverage_radius_km,
              status, backhaul_type, uptime_pct, last_heartbeat_at, is_simulated, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
            """,
            (g[0], g[1], g[2], g[3], g[4], g[5], g[6], g[7], g[8], g[9], _iso_ago(g[10]), _iso_ago(4300)),
        )

    # 4. Simulated Devices
    devices = [
        ("40000000-0000-4000-8000-000000000001", "FR-NODE-101", "Traveller Dash Beacon #101", "10000000-0000-4000-8000-000000000001", "30000000-0000-4000-8000-000000000001", 91, -74, 8.2, 17.5162, 78.8944, "online", 1),
        ("40000000-0000-4000-8000-000000000002", "FR-NODE-102", "Highway Patrol Relay #102", None, "30000000-0000-4000-8000-000000000002", 78, -86, 4.1, 17.4690, 78.8020, "online", 3),
        ("40000000-0000-4000-8000-000000000003", "FR-NODE-103", "Two-Wheeler Compact Pod #103", None, "30000000-0000-4000-8000-000000000003", 42, -109, -4.5, 17.6380, 79.0480, "degraded", 12),
        ("40000000-0000-4000-8000-000000000004", "FR-NODE-104", "Remote Stretch Beacon #104", None, None, 24, None, None, 17.6915, 79.1320, "offline", 76),
    ]
    for d in devices:
        conn.execute(
            """
            INSERT INTO simulated_devices (
              id, device_code, label, owner_user_id, paired_gateway_id, hardware_profile,
              firmware_version, battery_pct, rssi_dbm, snr_db, last_lat, last_lng,
              status, last_seen_at, is_simulated, created_at
            ) VALUES (?, ?, ?, ?, ?, 'ESP32 + NEO-6M GPS + SX1278 LoRa (Simulated)', 'sim-0.1.0', ?, ?, ?, ?, ?, ?, ?, 1, ?)
            """,
            (d[0], d[1], d[2], d[3], d[4], d[5], d[6], d[7], d[8], d[9], d[10], _iso_ago(d[11]), _iso_ago(4200)),
        )

    # 5. Realistic Synthetic Assistance Requests along NH-163
    sample_requests = [
        {
            "id": "50000000-0000-4000-8000-000000000001",
            "ref": "FR-2026-1001",
            "traveller_name": "Aarav Sharma (Demo)",
            "provider_id": "20000000-0000-4000-8000-000000000001",
            "device_id": "40000000-0000-4000-8000-000000000001",
            "gateway_id": "30000000-0000-4000-8000-000000000001",
            "vehicle_type": "hatchback",
            "category": "fuel_delivery",
            "description": "Ran out of petrol near Aurora University outer turn on NH-163. Parked on shoulder with hazard lights on. Need 5 litres petrol.",
            "lat": 17.5198,
            "lng": 78.8985,
            "location_label": "NH-163 near Aurora Univ. Turn, Bhongir",
            "status": "in_progress",
            "scenario": "gateway_reachable",
            "channel": "Simulated LoRa Relay → GW-BHG-01",
            "eta": 9,
            "sub_min": 42,
            "del_min": 41,
            "ack_min": 38,
            "acc_min": 34,
            "comp_min": None,
            "latency": 1280,
            "rssi": -76,
            "snr": 7.6,
            "err": None,
            "reviewed": 1,
        },
        {
            "id": "50000000-0000-4000-8000-000000000002",
            "ref": "FR-2026-1002",
            "traveller_name": "Meera Nair (Synthetic)",
            "provider_id": None,
            "device_id": "40000000-0000-4000-8000-000000000002",
            "gateway_id": None,
            "vehicle_type": "sedan",
            "category": "battery_jump",
            "description": "Dead battery after stopping near Bibinagar toll plaza at night. Vehicle won't crank, hazard lights flickering.",
            "lat": 17.4685,
            "lng": 78.7998,
            "location_label": "Bibinagar Toll Plaza Layby, NH-163",
            "status": "delivered",
            "scenario": "internet_available",
            "channel": "Cellular / Internet HTTPS (Simulated)",
            "eta": 16,
            "sub_min": 14,
            "del_min": 14,
            "ack_min": None,
            "acc_min": None,
            "comp_min": None,
            "latency": 182,
            "rssi": -64,
            "snr": 11.4,
            "err": None,
            "reviewed": 0,
        },
        {
            "id": "50000000-0000-4000-8000-000000000003",
            "ref": "FR-2026-1003",
            "traveller_name": "Kiran Patel (Synthetic)",
            "provider_id": None,
            "device_id": "40000000-0000-4000-8000-000000000004",
            "gateway_id": None,
            "vehicle_type": "two_wheeler",
            "category": "fuel_delivery",
            "description": "Empty tank on isolated stretch past Alair at night. No cellular bars on phone.",
            "lat": 17.6915,
            "lng": 79.1320,
            "location_label": "NH-163 Remote Stretch East of Alair",
            "status": "delivery_failed",
            "scenario": "no_gateway",
            "channel": "Local Device Queue (No Internet / No Gateway)",
            "eta": None,
            "sub_min": 22,
            "del_min": None,
            "ack_min": None,
            "acc_min": None,
            "comp_min": None,
            "latency": None,
            "rssi": None,
            "snr": None,
            "err": "Communication unavailable: no cellular internet and no compatible gateway within simulated radio range. Stored locally as NOT DELIVERED.",
            "reviewed": 0,
        },
        {
            "id": "50000000-0000-4000-8000-000000000004",
            "ref": "FR-2026-1004",
            "traveller_name": "Sneha Kulkarni (Synthetic)",
            "provider_id": "20000000-0000-4000-8000-000000000002",
            "device_id": "40000000-0000-4000-8000-000000000002",
            "gateway_id": "30000000-0000-4000-8000-000000000002",
            "vehicle_type": "suv",
            "category": "engine_issue",
            "description": "White smoke and engine overheating near Ghatkesar highway overpass. Pulled safely into service lane.",
            "lat": 17.4492,
            "lng": 78.6860,
            "location_label": "Ghatkesar Overpass Service Lane",
            "status": "acknowledged",
            "scenario": "gateway_reachable",
            "channel": "Simulated LoRa Relay → GW-BIB-02",
            "eta": 20,
            "sub_min": 28,
            "del_min": 27,
            "ack_min": 24,
            "acc_min": None,
            "comp_min": None,
            "latency": 1640,
            "rssi": -92,
            "snr": 1.8,
            "err": None,
            "reviewed": 1,
        },
        {
            "id": "50000000-0000-4000-8000-000000000005",
            "ref": "FR-2026-1005",
            "traveller_name": "Rohan Verma (Synthetic)",
            "provider_id": "20000000-0000-4000-8000-000000000001",
            "device_id": "40000000-0000-4000-8000-000000000001",
            "gateway_id": None,
            "vehicle_type": "sedan",
            "category": "flat_tyre",
            "description": "Rear left tyre puncture in safe parking bay near Bhongir Fort base road.",
            "lat": 17.5082,
            "lng": 78.8871,
            "location_label": "Bhongir Fort Base Road Parking",
            "status": "completed",
            "scenario": "internet_available",
            "channel": "Cellular / Internet HTTPS (Simulated)",
            "eta": 11,
            "sub_min": 210,
            "del_min": 210,
            "ack_min": 206,
            "acc_min": 202,
            "comp_min": 168,
            "latency": 144,
            "rssi": -61,
            "snr": 12.1,
            "err": None,
            "reviewed": 1,
        },
        {
            "id": "50000000-0000-4000-8000-000000000006",
            "ref": "FR-2026-1006",
            "traveller_name": "Priya Deshmukh (Synthetic)",
            "provider_id": "20000000-0000-4000-8000-000000000001",
            "device_id": "40000000-0000-4000-8000-000000000001",
            "gateway_id": "30000000-0000-4000-8000-000000000001",
            "vehicle_type": "ev_car",
            "category": "battery_jump",
            "description": "Low EV charge near Bhongir bypass junction, 4 km range remaining. Need flatbed tow to nearest charger.",
            "lat": 17.5290,
            "lng": 78.9070,
            "location_label": "Bhongir East Bypass Junction",
            "status": "completed",
            "scenario": "gateway_reachable",
            "channel": "Simulated LoRa Relay → GW-BHG-01",
            "eta": 18,
            "sub_min": 360,
            "del_min": 359,
            "ack_min": 355,
            "acc_min": 351,
            "comp_min": 302,
            "latency": 1120,
            "rssi": -79,
            "snr": 6.4,
            "err": None,
            "reviewed": 1,
        },
        {
            "id": "50000000-0000-4000-8000-000000000007",
            "ref": "FR-2026-1007",
            "traveller_name": "Siddharth Rao (Synthetic)",
            "provider_id": "20000000-0000-4000-8000-000000000002",
            "device_id": "40000000-0000-4000-8000-000000000003",
            "gateway_id": "30000000-0000-4000-8000-000000000003",
            "vehicle_type": "commercial_van",
            "category": "towing",
            "description": "Van stuck in mud shoulder off Alair service road after rain.",
            "lat": 17.6380,
            "lng": 79.0480,
            "location_label": "Alair Service Road, NH-163",
            "status": "accepted",
            "scenario": "gateway_reachable",
            "channel": "Simulated LoRa Relay → GW-ALR-03",
            "eta": 22,
            "sub_min": 55,
            "del_min": 54,
            "ack_min": 50,
            "acc_min": 46,
            "comp_min": None,
            "latency": 2150,
            "rssi": -108,
            "snr": -4.2,
            "err": None,
            "reviewed": 1,
        },
        {
            "id": "50000000-0000-4000-8000-000000000008",
            "ref": "FR-2026-1008",
            "traveller_name": "Aarav Sharma (Demo)",
            "provider_id": "20000000-0000-4000-8000-000000000001",
            "device_id": "40000000-0000-4000-8000-000000000001",
            "gateway_id": None,
            "vehicle_type": "hatchback",
            "category": "fuel_delivery",
            "description": "Diesel reserve warning while heading toward Yadagirigutta. Safely parked at petrol station approach.",
            "lat": 17.5840,
            "lng": 78.9400,
            "location_label": "Yadagirigutta Approach Road",
            "status": "completed",
            "scenario": "internet_available",
            "channel": "Cellular / Internet HTTPS (Simulated)",
            "eta": 13,
            "sub_min": 1440,
            "del_min": 1440,
            "ack_min": 1437,
            "acc_min": 1432,
            "comp_min": 1390,
            "latency": 165,
            "rssi": -68,
            "snr": 9.8,
            "err": None,
            "reviewed": 1,
        },
    ]

    for idx, req in enumerate(sample_requests):
        ai = active_classifier.classify(
            description=req["description"],
            selected_category=req["category"],
            vehicle_type=req["vehicle_type"],
            location_label=req["location_label"],
            comm_scenario=req["scenario"],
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
              final_priority, eta_minutes, submitted_at, delivered_at, acknowledged_at,
              accepted_at, completed_at, cancelled_at, is_simulated, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 1, ?)
            """,
            (
                req["id"],
                req["ref"],
                "10000000-0000-4000-8000-000000000001" if "Aarav" in req["traveller_name"] else None,
                req["traveller_name"],
                req["provider_id"],
                req["device_id"],
                req["gateway_id"],
                req["vehicle_type"],
                req["category"],
                req["description"],
                req["lat"],
                req["lng"],
                req["location_label"],
                req["status"],
                req["scenario"],
                req["channel"],
                2 if req["status"] == "delivery_failed" else 1,
                req["err"],
                ai["suggested_category"],
                ai["suggested_priority"],
                ai["classification_source"],
                ai["confidence_note"],
                ai["operator_summary"],
                json.dumps(ai["missing_info_flags"]),
                1 if ai["needs_human_review"] else 0,
                req["reviewed"],
                ai["suggested_priority"],
                req["eta"],
                _iso_ago(req["sub_min"]),
                _iso_ago(req["del_min"]) if req["del_min"] is not None else None,
                _iso_ago(req["ack_min"]) if req["ack_min"] is not None else None,
                _iso_ago(req["acc_min"]) if req["acc_min"] is not None else None,
                _iso_ago(req["comp_min"]) if req["comp_min"] is not None else None,
                _iso_ago(req["comp_min"] or req["acc_min"] or req["ack_min"] or req["del_min"] or req["sub_min"]),
            ),
        )

        # Status history trail
        conn.execute(
            """
            INSERT INTO request_status_history (id, request_id, from_status, to_status, actor_name, actor_role, note, channel, created_at)
            VALUES (?, ?, NULL, 'submitted', ?, 'traveller', 'Simulated assistance request initiated.', ?, ?)
            """,
            (f"60000000-0000-4000-8000-{idx+1:012d}", req["id"], req["traveller_name"], req["channel"], _iso_ago(req["sub_min"])),
        )
        if req["status"] == "delivery_failed":
            conn.execute(
                """
                INSERT INTO request_status_history (id, request_id, from_status, to_status, actor_name, actor_role, note, channel, created_at)
                VALUES (?, ?, 'submitted', 'delivery_failed', 'IoT Simulator', 'system', ?, ?, ?)
                """,
                (f"60000000-0000-4000-8100-{idx+1:012d}", req["id"], req["err"], req["channel"], _iso_ago(req["sub_min"] - 1)),
            )
        else:
            if req["del_min"] is not None:
                conn.execute(
                    """
                    INSERT INTO request_status_history (id, request_id, from_status, to_status, actor_name, actor_role, note, channel, created_at)
                    VALUES (?, ?, 'submitted', 'delivered', 'IoT Simulator', 'system', 'Simulated packet verified by backend platform.', ?, ?)
                    """,
                    (f"60000000-0000-4000-8100-{idx+1:012d}", req["id"], req["channel"], _iso_ago(req["del_min"])),
                )
            if req["ack_min"] is not None:
                conn.execute(
                    """
                    INSERT INTO request_status_history (id, request_id, from_status, to_status, actor_name, actor_role, note, channel, created_at)
                    VALUES (?, ?, 'delivered', 'acknowledged', 'Vikram Reddy (Demo)', 'provider', 'Operator acknowledged request and reviewed AI summary.', 'Dashboard', ?)
                    """,
                    (f"60000000-0000-4000-8200-{idx+1:012d}", req["id"], _iso_ago(req["ack_min"])),
                )
            if req["acc_min"] is not None:
                conn.execute(
                    """
                    INSERT INTO request_status_history (id, request_id, from_status, to_status, actor_name, actor_role, note, channel, created_at)
                    VALUES (?, ?, 'acknowledged', 'accepted', 'Vikram Reddy (Demo)', 'provider', 'Demo provider accepted request (simulated dispatch).', 'Dashboard', ?)
                    """,
                    (f"60000000-0000-4000-8300-{idx+1:012d}", req["id"], _iso_ago(req["acc_min"])),
                )
            if req["status"] == "in_progress":
                conn.execute(
                    """
                    INSERT INTO request_status_history (id, request_id, from_status, to_status, actor_name, actor_role, note, channel, created_at)
                    VALUES (?, ?, 'accepted', 'in_progress', 'Vikram Reddy (Demo)', 'provider', 'Simulated rescue unit en route along NH-163.', 'Dashboard', ?)
                    """,
                    (f"60000000-0000-4000-8400-{idx+1:012d}", req["id"], _iso_ago(req["acc_min"] - 4)),
                )
            if req["comp_min"] is not None:
                conn.execute(
                    """
                    INSERT INTO request_status_history (id, request_id, from_status, to_status, actor_name, actor_role, note, channel, created_at)
                    VALUES (?, ?, 'accepted', 'completed', 'Vikram Reddy (Demo)', 'provider', 'Demo request marked completed (no real fuel/payment handled).', 'Dashboard', ?)
                    """,
                    (f"60000000-0000-4000-8500-{idx+1:012d}", req["id"], _iso_ago(req["comp_min"])),
                )

        # Message log entry
        conn.execute(
            """
            INSERT INTO message_logs (
              id, request_id, device_id, gateway_id, direction, channel, scenario,
              payload_json, delivery_status, latency_ms, rssi_dbm, snr_db,
              attempt_number, error_reason, is_simulated, created_at
            ) VALUES (?, ?, ?, ?, 'uplink', ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
            """,
            (
                f"70000000-0000-4000-8000-{idx+1:012d}",
                req["id"],
                req["device_id"],
                req["gateway_id"],
                req["channel"],
                req["scenario"],
                json.dumps({
                    "ref": req["ref"],
                    "category": req["category"],
                    "lat": req["lat"],
                    "lng": req["lng"],
                    "simulated": True,
                }),
                "failed" if req["status"] == "delivery_failed" else "delivered",
                req["latency"],
                req["rssi"],
                req["snr"],
                2 if req["status"] == "delivery_failed" else 1,
                req["err"],
                _iso_ago(req["del_min"] or req["sub_min"]),
            ),
        )

    # 6. Notifications
    notifs = [
        ("80000000-0000-4000-8000-000000000001", "10000000-0000-4000-8000-000000000001", "traveller", "50000000-0000-4000-8000-000000000001", "Simulated Rescue En Route", "FR-2026-1001 is in progress via NH-163 Rapid RoadAssist (Sim).", "info", 0, 30),
        ("80000000-0000-4000-8000-000000000002", None, "provider", "50000000-0000-4000-8000-000000000002", "New Delivered Demo Request", "FR-2026-1002 (Battery Jump) awaiting acknowledgement near Bibinagar.", "warning", 0, 14),
        ("80000000-0000-4000-8000-000000000003", None, "admin", "50000000-0000-4000-8000-000000000003", "Communication Failure Simulated", "FR-2026-1003 failed delivery (no internet, no gateway). Queued locally.", "error", 0, 22),
    ]
    for n in notifs:
        conn.execute(
            """
            INSERT INTO notifications (id, user_id, role_target, request_id, title, body, severity, is_read, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (n[0], n[1], n[2], n[3], n[4], n[5], n[6], n[7], _iso_ago(n[8])),
        )

    # 7. Analytics Events
    for i, ev in enumerate([
        ("request_submitted", "50000000-0000-4000-8000-000000000001", "traveller", 42),
        ("gateway_relay_delivered", "50000000-0000-4000-8000-000000000001", "system", 41),
        ("delivery_failed", "50000000-0000-4000-8000-000000000003", "system", 22),
        ("request_completed", "50000000-0000-4000-8000-000000000005", "provider", 168),
        ("request_completed", "50000000-0000-4000-8000-000000000006", "provider", 302),
    ]):
        conn.execute(
            """
            INSERT INTO analytics_events (id, event_type, request_id, actor_role, metadata_json, is_simulated, created_at)
            VALUES (?, ?, ?, ?, '{"seeded": true}', 1, ?)
            """,
            (f"90000000-0000-4000-8000-{i+1:012d}", ev[0], ev[1], ev[2], _iso_ago(ev[3])),
        )
