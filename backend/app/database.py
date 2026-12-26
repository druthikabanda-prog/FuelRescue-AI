"""SQLite database layer mirroring the Supabase PostgreSQL schema."""

from __future__ import annotations

import json
import sqlite3
import threading
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator

from app.config import settings

_lock = threading.RLock()


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _configure_connection(conn: sqlite3.Connection) -> sqlite3.Connection:
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    return conn


@contextmanager
def get_db() -> Iterator[sqlite3.Connection]:
    Path(settings.db_path).parent.mkdir(parents=True, exist_ok=True)
    with _lock:
        conn = _configure_connection(sqlite3.connect(settings.db_path, check_same_thread=False))
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('traveller', 'provider', 'admin')),
  phone_masked TEXT,
  is_demo INTEGER NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS providers (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  service_name TEXT NOT NULL,
  service_types_json TEXT NOT NULL,
  base_lat REAL NOT NULL,
  base_lng REAL NOT NULL,
  base_label TEXT NOT NULL,
  coverage_radius_km REAL NOT NULL DEFAULT 25.0,
  is_available INTEGER NOT NULL DEFAULT 1,
  rating REAL NOT NULL DEFAULT 4.7,
  completed_jobs INTEGER NOT NULL DEFAULT 0,
  avg_response_min REAL NOT NULL DEFAULT 14.0,
  is_simulated INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS simulated_gateways (
  id TEXT PRIMARY KEY,
  gateway_code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  location_label TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  coverage_radius_km REAL NOT NULL DEFAULT 12.0,
  status TEXT NOT NULL CHECK (status IN ('online', 'offline', 'degraded', 'simulated_idle')),
  backhaul_type TEXT NOT NULL,
  uptime_pct REAL NOT NULL DEFAULT 99.0,
  last_heartbeat_at TEXT NOT NULL,
  is_simulated INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS simulated_devices (
  id TEXT PRIMARY KEY,
  device_code TEXT UNIQUE NOT NULL,
  label TEXT NOT NULL,
  owner_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  paired_gateway_id TEXT REFERENCES simulated_gateways(id) ON DELETE SET NULL,
  hardware_profile TEXT NOT NULL,
  firmware_version TEXT NOT NULL,
  battery_pct INTEGER NOT NULL DEFAULT 88,
  rssi_dbm INTEGER,
  snr_db REAL,
  last_lat REAL,
  last_lng REAL,
  status TEXT NOT NULL CHECK (status IN ('online', 'offline', 'degraded', 'simulated_idle')),
  last_seen_at TEXT NOT NULL,
  is_simulated INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS assistance_requests (
  id TEXT PRIMARY KEY,
  reference_code TEXT UNIQUE NOT NULL,
  traveller_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  traveller_name TEXT NOT NULL,
  assigned_provider_id TEXT REFERENCES providers(id) ON DELETE SET NULL,
  device_id TEXT REFERENCES simulated_devices(id) ON DELETE SET NULL,
  gateway_id TEXT REFERENCES simulated_gateways(id) ON DELETE SET NULL,
  vehicle_type TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  location_label TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN (
    'submitted','queued_offline','delivery_failed','delivered',
    'acknowledged','accepted','in_progress','completed','cancelled','declined'
  )),
  comm_scenario TEXT NOT NULL CHECK (comm_scenario IN (
    'internet_available','gateway_reachable','no_gateway'
  )),
  transport_channel TEXT NOT NULL,
  delivery_attempts INTEGER NOT NULL DEFAULT 1,
  last_delivery_error TEXT,
  ai_suggested_category TEXT,
  ai_suggested_priority TEXT NOT NULL DEFAULT 'medium',
  ai_classification_source TEXT NOT NULL DEFAULT 'rule_based_v1',
  ai_confidence_note TEXT,
  ai_summary TEXT,
  ai_missing_info_flags_json TEXT NOT NULL DEFAULT '[]',
  ai_needs_human_review INTEGER NOT NULL DEFAULT 0,
  reviewed_by_provider INTEGER NOT NULL DEFAULT 0,
  final_priority TEXT NOT NULL DEFAULT 'medium',
  eta_minutes INTEGER,
  submitted_at TEXT NOT NULL,
  delivered_at TEXT,
  acknowledged_at TEXT,
  accepted_at TEXT,
  completed_at TEXT,
  cancelled_at TEXT,
  is_simulated INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS request_status_history (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL REFERENCES assistance_requests(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  note TEXT,
  channel TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS message_logs (
  id TEXT PRIMARY KEY,
  request_id TEXT REFERENCES assistance_requests(id) ON DELETE SET NULL,
  device_id TEXT REFERENCES simulated_devices(id) ON DELETE SET NULL,
  gateway_id TEXT REFERENCES simulated_gateways(id) ON DELETE SET NULL,
  direction TEXT NOT NULL CHECK (direction IN ('uplink', 'downlink')),
  channel TEXT NOT NULL,
  scenario TEXT NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}',
  delivery_status TEXT NOT NULL CHECK (delivery_status IN ('delivered', 'acknowledged', 'queued', 'failed', 'retrying')),
  latency_ms INTEGER,
  rssi_dbm INTEGER,
  snr_db REAL,
  attempt_number INTEGER NOT NULL DEFAULT 1,
  error_reason TEXT,
  is_simulated INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  role_target TEXT,
  request_id TEXT REFERENCES assistance_requests(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info',
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS analytics_events (
  id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  request_id TEXT REFERENCES assistance_requests(id) ON DELETE SET NULL,
  actor_role TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  is_simulated INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_req_status ON assistance_requests(status);
CREATE INDEX IF NOT EXISTS idx_req_traveller ON assistance_requests(traveller_id);
CREATE INDEX IF NOT EXISTS idx_req_submitted ON assistance_requests(submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_hist_req ON request_status_history(request_id, created_at);
CREATE INDEX IF NOT EXISTS idx_msg_req ON message_logs(request_id, created_at DESC);
"""


def init_db() -> None:
    with get_db() as conn:
        conn.executescript(SCHEMA_SQL)


def log_analytics(
    conn: sqlite3.Connection,
    event_id: str,
    event_type: str,
    actor_role: str,
    request_id: str | None = None,
    metadata: dict[str, Any] | None = None,
) -> None:
    conn.execute(
        """
        INSERT INTO analytics_events (id, event_type, request_id, actor_role, metadata_json, is_simulated, created_at)
        VALUES (?, ?, ?, ?, ?, 1, ?)
        """,
        (event_id, event_type, request_id, actor_role, json.dumps(metadata or {}), utc_now_iso()),
    )
