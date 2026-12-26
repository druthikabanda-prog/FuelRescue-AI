export type UserRole = "traveller" | "provider" | "admin";

export type CommScenario = "internet_available" | "gateway_reachable" | "no_gateway";

export type RequestStatus =
  | "submitted"
  | "queued_offline"
  | "delivery_failed"
  | "delivered"
  | "acknowledged"
  | "accepted"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "declined";

export type Priority = "low" | "medium" | "high" | "critical";

export type AssistanceCategory =
  | "fuel_delivery"
  | "flat_tyre"
  | "battery_jump"
  | "engine_issue"
  | "towing"
  | "lockout"
  | "medical_escalate"
  | "other";

export type VehicleType =
  | "two_wheeler"
  | "hatchback"
  | "sedan"
  | "suv"
  | "ev_car"
  | "commercial_van"
  | "truck";

export type DeviceStatus = "online" | "offline" | "degraded" | "simulated_idle";

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  phone_masked?: string | null;
  is_demo: boolean;
  is_active?: boolean;
  created_at?: string;
}

export interface ProviderProfile {
  id: string;
  user_id?: string | null;
  service_name: string;
  service_types: string[];
  base_lat: number;
  base_lng: number;
  base_label: string;
  coverage_radius_km: number;
  is_available: boolean;
  rating: number;
  completed_jobs: number;
  avg_response_min: number;
  is_simulated: boolean;
}

export interface SimulatedGateway {
  id: string;
  gateway_code: string;
  name: string;
  location_label: string;
  lat: number;
  lng: number;
  coverage_radius_km: number;
  status: DeviceStatus;
  backhaul_type: string;
  uptime_pct: number;
  last_heartbeat_at: string;
  is_simulated: boolean;
}

export interface SimulatedDevice {
  id: string;
  device_code: string;
  label: string;
  owner_user_id?: string | null;
  paired_gateway_id?: string | null;
  hardware_profile: string;
  firmware_version: string;
  battery_pct: number;
  rssi_dbm: number | null;
  snr_db: number | null;
  last_lat: number | null;
  last_lng: number | null;
  status: DeviceStatus;
  last_seen_at: string;
  is_simulated: boolean;
}

export interface AssistanceRequest {
  id: string;
  reference_code: string;
  traveller_id: string | null;
  traveller_name: string;
  assigned_provider_id: string | null;
  device_id: string | null;
  gateway_id: string | null;
  vehicle_type: VehicleType;
  category: AssistanceCategory;
  description: string;
  lat: number;
  lng: number;
  location_label: string;
  status: RequestStatus;
  comm_scenario: CommScenario;
  transport_channel: string;
  delivery_attempts: number;
  last_delivery_error: string | null;
  ai_suggested_category: string | null;
  ai_suggested_priority: Priority;
  ai_classification_source: string;
  ai_confidence_note: string | null;
  ai_summary: string | null;
  ai_missing_info_flags: string[];
  ai_needs_human_review: boolean;
  reviewed_by_provider: boolean;
  final_priority: Priority;
  eta_minutes: number | null;
  submitted_at: string;
  delivered_at: string | null;
  acknowledged_at: string | null;
  accepted_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  is_simulated: boolean;
  updated_at: string;
}

export interface StatusHistoryItem {
  id: string;
  request_id: string;
  from_status: RequestStatus | null;
  to_status: RequestStatus;
  actor_name: string;
  actor_role: string;
  note: string | null;
  channel: string | null;
  created_at: string;
}

export interface MessageLog {
  id: string;
  request_id: string | null;
  device_id: string | null;
  gateway_id: string | null;
  direction: "uplink" | "downlink";
  channel: string;
  scenario: CommScenario;
  payload: Record<string, unknown>;
  delivery_status: "delivered" | "acknowledged" | "queued" | "failed" | "retrying";
  latency_ms: number | null;
  rssi_dbm: number | null;
  snr_db: number | null;
  attempt_number: number;
  error_reason: string | null;
  is_simulated: boolean;
  created_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string | null;
  role_target: string | null;
  request_id: string | null;
  title: string;
  body: string;
  severity: "info" | "warning" | "error" | "success";
  is_read: boolean;
  created_at: string;
}

export interface AIClassificationResult {
  suggested_category: string;
  suggested_priority: Priority;
  classification_source: string;
  classification_label: string;
  matched_rules: string[];
  missing_info_flags: string[];
  needs_human_review: boolean;
  confidence_note: string;
  operator_summary: string;
}

export interface AdminMetrics {
  data_source: string;
  is_simulated: boolean;
  kpis: {
    total_requests: number;
    pending_requests: number;
    active_cases: number;
    completed_requests: number;
    failed_comm_requests: number;
    connected_devices: number;
    total_devices: number;
    online_gateways: number;
    total_gateways: number;
    available_providers: number;
    total_providers: number;
    avg_acknowledgement_min: number | null;
    delivery_success_rate_pct: number;
    comm_failure_count: number;
    total_messages: number;
  };
  charts: {
    by_category: { category: string; count: number }[];
    by_scenario: { scenario: string; count: number }[];
    by_status: { status: string; count: number }[];
  };
}

export interface IoTOverview {
  is_simulated: boolean;
  simulation_disclaimer: string;
  gateways: SimulatedGateway[];
  devices: SimulatedDevice[];
  message_logs: MessageLog[];
  stats: {
    total_messages: number;
    delivered_messages: number;
    failed_messages: number;
    delivery_success_rate_pct: number;
    avg_latency_ms: number | null;
    online_gateways: number;
    total_gateways: number;
    online_devices: number;
    total_devices: number;
  };
}
