"""Pydantic v2 schemas for FuelRescue AI API."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

UserRole = Literal["traveller", "provider", "admin"]
CommScenario = Literal["internet_available", "gateway_reachable", "no_gateway"]
RequestStatus = Literal[
    "submitted",
    "queued_offline",
    "delivery_failed",
    "delivered",
    "acknowledged",
    "accepted",
    "in_progress",
    "completed",
    "cancelled",
    "declined",
]
Priority = Literal["low", "medium", "high", "critical"]
AssistanceCategory = Literal[
    "fuel_delivery",
    "flat_tyre",
    "battery_jump",
    "engine_issue",
    "towing",
    "lockout",
    "medical_escalate",
    "other",
]
VehicleType = Literal["two_wheeler", "hatchback", "sedan", "suv", "ev_car", "commercial_van", "truck"]


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=160)
    password: str = Field(min_length=4, max_length=128)


class RegisterRequest(BaseModel):
    email: str = Field(min_length=5, max_length=160)
    password: str = Field(min_length=6, max_length=128)
    full_name: str = Field(min_length=2, max_length=100)
    role: Literal["traveller", "provider"] = "traveller"
    service_name: str | None = Field(default=None, max_length=120)


class DemoLoginRequest(BaseModel):
    role: UserRole


class AIClassifyRequest(BaseModel):
    description: str = Field(default="", max_length=1500)
    selected_category: str | None = None
    vehicle_type: str | None = None
    location_label: str | None = None
    comm_scenario: CommScenario = "internet_available"


class AIClassifyResponse(BaseModel):
    suggested_category: str
    suggested_priority: Priority
    classification_source: str = "rule_based_v1"
    classification_label: str = "Rule-Based Classifier v1.0 (Not a Trained ML Model)"
    matched_rules: list[str]
    missing_info_flags: list[str]
    needs_human_review: bool
    confidence_note: str
    operator_summary: str


class CreateAssistanceRequest(BaseModel):
    vehicle_type: VehicleType
    category: AssistanceCategory
    description: str = Field(min_length=3, max_length=1500)
    lat: float = Field(ge=-90.0, le=90.0)
    lng: float = Field(ge=-180.0, le=180.0)
    location_label: str = Field(min_length=2, max_length=180)
    comm_scenario: CommScenario = "internet_available"
    device_id: str | None = None


class UpdateRequestStatusPayload(BaseModel):
    status: RequestStatus
    note: str | None = Field(default=None, max_length=400)
    final_priority: Priority | None = None
    reviewed_by_provider: bool | None = None
    eta_minutes: int | None = Field(default=None, ge=1, le=300)


class ProviderAvailabilityPayload(BaseModel):
    is_available: bool


class RetryMessagePayload(BaseModel):
    comm_scenario: CommScenario | None = None


class SimulateGatewayTogglePayload(BaseModel):
    status: Literal["online", "offline", "degraded"]


class SimulatePacketPayload(BaseModel):
    device_id: str
    scenario: CommScenario
    category: str = "fuel_delivery"
    lat: float = Field(default=17.5146, ge=-90.0, le=90.0)
    lng: float = Field(default=78.8880, ge=-180.0, le=180.0)
    note: str = Field(default="Manual IoT simulation ping", max_length=240)


class HardwareIngestPacket(BaseModel):
    """Documented future contract for supervised ESP32 + GPS + LoRa gateway testing."""

    device_code: str = Field(min_length=3, max_length=40)
    gateway_code: str = Field(min_length=3, max_length=40)
    gps_lat: float = Field(ge=-90.0, le=90.0)
    gps_lng: float = Field(ge=-180.0, le=180.0)
    battery_pct: int = Field(ge=0, le=100)
    rssi_dbm: int | None = None
    snr_db: float | None = None
    category_code: str = Field(min_length=2, max_length=32)
    payload_seq: int = Field(ge=0)
    raw_metadata: dict[str, Any] = Field(default_factory=dict)
