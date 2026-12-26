-- ============================================================================
-- FuelRescue AI — Supabase PostgreSQL Initial Schema & RLS Policies
-- Team: VISION HUNTERS | Aurora Deemed to Be University, Bhongir
-- NOTE: All accounts, devices, gateways, and requests in this prototype are
-- synthetic/simulated. Do NOT use for real emergency dispatch or fuel payments.
-- ============================================================================

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- Enum types
do $$ begin
  create type user_role as enum ('traveller', 'provider', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type request_status as enum (
    'submitted',
    'queued_offline',
    'delivery_failed',
    'delivered',
    'acknowledged',
    'accepted',
    'in_progress',
    'completed',
    'cancelled',
    'declined'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type comm_scenario as enum (
    'internet_available',
    'gateway_reachable',
    'no_gateway'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type request_priority as enum ('low', 'medium', 'high', 'critical');
exception when duplicate_object then null; end $$;

do $$ begin
  create type device_status as enum ('online', 'offline', 'degraded', 'simulated_idle');
exception when duplicate_object then null; end $$;

-- 1. USERS (Profiles extending Supabase auth.users)
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique, -- Links to auth.users.id when Supabase Auth is active
  email text unique not null,
  full_name text not null,
  role user_role not null default 'traveller',
  phone_masked text, -- Masked placeholder only; avoid collecting real PII
  is_demo boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. PROVIDER DEMO ACCOUNTS
create table if not exists public.providers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete cascade,
  service_name text not null,
  service_types text[] not null default array['fuel_delivery', 'towing', 'battery_jump'],
  base_lat double precision not null,
  base_lng double precision not null,
  base_label text not null,
  coverage_radius_km numeric(6,2) not null default 25.0,
  is_available boolean not null default true,
  rating numeric(3,2) not null default 4.70,
  completed_jobs integer not null default 0,
  avg_response_min numeric(6,2) not null default 14.5,
  is_simulated boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. SIMULATED GATEWAYS
create table if not exists public.simulated_gateways (
  id uuid primary key default gen_random_uuid(),
  gateway_code text unique not null,
  name text not null,
  location_label text not null,
  lat double precision not null,
  lng double precision not null,
  coverage_radius_km numeric(6,2) not null default 12.0,
  status device_status not null default 'online',
  backhaul_type text not null default '4G/Fiber (Simulated)',
  uptime_pct numeric(5,2) not null default 99.1,
  last_heartbeat_at timestamptz not null default now(),
  is_simulated boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4. SIMULATED DEVICES (Future ESP32 + GPS + LoRa nodes)
create table if not exists public.simulated_devices (
  id uuid primary key default gen_random_uuid(),
  device_code text unique not null,
  label text not null,
  owner_user_id uuid references public.users(id) on delete set null,
  paired_gateway_id uuid references public.simulated_gateways(id) on delete set null,
  hardware_profile text not null default 'ESP32 + NEO-6M GPS + SX1278 LoRa (Simulated)',
  firmware_version text not null default 'sim-0.1.0',
  battery_pct integer not null default 88 check (battery_pct between 0 and 100),
  rssi_dbm integer,
  snr_db numeric(5,2),
  last_lat double precision,
  last_lng double precision,
  status device_status not null default 'online',
  last_seen_at timestamptz not null default now(),
  is_simulated boolean not null default true,
  created_at timestamptz not null default now()
);

-- 5. ASSISTANCE REQUESTS
create table if not exists public.assistance_requests (
  id uuid primary key default gen_random_uuid(),
  reference_code text unique not null,
  traveller_id uuid references public.users(id) on delete set null,
  traveller_name text not null,
  assigned_provider_id uuid references public.providers(id) on delete set null,
  device_id uuid references public.simulated_devices(id) on delete set null,
  gateway_id uuid references public.simulated_gateways(id) on delete set null,
  vehicle_type text not null,
  category text not null,
  description text not null,
  lat double precision not null,
  lng double precision not null,
  location_label text not null,
  status request_status not null default 'submitted',
  comm_scenario comm_scenario not null default 'internet_available',
  transport_channel text not null default 'HTTPS (Simulated)',
  delivery_attempts integer not null default 1,
  last_delivery_error text,
  -- Rule-based AI triage fields (clearly labeled, human-reviewable)
  ai_suggested_category text,
  ai_suggested_priority request_priority not null default 'medium',
  ai_classification_source text not null default 'rule_based_v1',
  ai_confidence_note text,
  ai_summary text,
  ai_missing_info_flags text[] not null default array[]::text[],
  ai_needs_human_review boolean not null default false,
  reviewed_by_provider boolean not null default false,
  final_priority request_priority not null default 'medium',
  eta_minutes integer,
  submitted_at timestamptz not null default now(),
  delivered_at timestamptz,
  acknowledged_at timestamptz,
  accepted_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  is_simulated boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 6. REQUEST STATUS HISTORY
create table if not exists public.request_status_history (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.assistance_requests(id) on delete cascade,
  from_status request_status,
  to_status request_status not null,
  actor_name text not null,
  actor_role text not null,
  note text,
  channel text,
  created_at timestamptz not null default now()
);

-- 7. MESSAGE LOGS (Simulated IoT / LoRa / HTTPS packets)
create table if not exists public.message_logs (
  id uuid primary key default gen_random_uuid(),
  request_id uuid references public.assistance_requests(id) on delete set null,
  device_id uuid references public.simulated_devices(id) on delete set null,
  gateway_id uuid references public.simulated_gateways(id) on delete set null,
  direction text not null check (direction in ('uplink', 'downlink')),
  channel text not null,
  scenario comm_scenario not null,
  payload jsonb not null default '{}'::jsonb,
  delivery_status text not null check (delivery_status in ('delivered', 'acknowledged', 'queued', 'failed', 'retrying')),
  latency_ms integer,
  rssi_dbm integer,
  snr_db numeric(5,2),
  attempt_number integer not null default 1,
  error_reason text,
  is_simulated boolean not null default true,
  created_at timestamptz not null default now()
);

-- 8. NOTIFICATIONS
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete cascade,
  role_target text, -- 'traveller' | 'provider' | 'admin' | null
  request_id uuid references public.assistance_requests(id) on delete cascade,
  title text not null,
  body text not null,
  severity text not null default 'info' check (severity in ('info', 'warning', 'error', 'success')),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 9. ANALYTICS EVENTS
create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  request_id uuid references public.assistance_requests(id) on delete set null,
  actor_role text,
  metadata jsonb not null default '{}'::jsonb,
  is_simulated boolean not null default true,
  created_at timestamptz not null default now()
);

-- Useful indexes
create index if not exists idx_requests_status on public.assistance_requests(status);
create index if not exists idx_requests_traveller on public.assistance_requests(traveller_id);
create index if not exists idx_requests_provider on public.assistance_requests(assigned_provider_id);
create index if not exists idx_requests_submitted_at on public.assistance_requests(submitted_at desc);
create index if not exists idx_history_request on public.request_status_history(request_id, created_at);
create index if not exists idx_msglogs_request on public.message_logs(request_id, created_at desc);
create index if not exists idx_notifications_user on public.notifications(user_id, is_read, created_at desc);

-- Updated-at trigger helper
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_users_updated on public.users;
create trigger trg_users_updated before update on public.users
  for each row execute function public.set_updated_at();

drop trigger if exists trg_providers_updated on public.providers;
create trigger trg_providers_updated before update on public.providers
  for each row execute function public.set_updated_at();

drop trigger if exists trg_requests_updated on public.assistance_requests;
create trigger trg_requests_updated before update on public.assistance_requests
  for each row execute function public.set_updated_at();

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
alter table public.users enable row level security;
alter table public.providers enable row level security;
alter table public.simulated_gateways enable row level security;
alter table public.simulated_devices enable row level security;
alter table public.assistance_requests enable row level security;
alter table public.request_status_history enable row level security;
alter table public.message_logs enable row level security;
alter table public.notifications enable row level security;
alter table public.analytics_events enable row level security;

-- Helper function returning current user's app role
create or replace function public.current_app_role()
returns text language sql stable security definer as $$
  select role::text from public.users where auth_user_id = auth.uid() limit 1;
$$;

-- Helper function returning current user's app UUID
create or replace function public.current_app_user_id()
returns uuid language sql stable security definer as $$
  select id from public.users where auth_user_id = auth.uid() limit 1;
$$;

-- Users policies
create policy "Users can view own profile or admins view all"
  on public.users for select
  using (auth_user_id = auth.uid() or public.current_app_role() = 'admin');

create policy "Users can update own profile"
  on public.users for update
  using (auth_user_id = auth.uid())
  with check (auth_user_id = auth.uid());

-- Providers policies (authenticated users can view available providers)
create policy "Authenticated users read providers"
  on public.providers for select
  using (auth.role() = 'authenticated');

create policy "Providers update own record or admin"
  on public.providers for update
  using (user_id = public.current_app_user_id() or public.current_app_role() = 'admin');

-- Gateways & devices readable by authenticated users, writable by admins
create policy "Authenticated read gateways"
  on public.simulated_gateways for select
  using (auth.role() = 'authenticated');

create policy "Admin manage gateways"
  on public.simulated_gateways for all
  using (public.current_app_role() = 'admin');

create policy "Authenticated read devices"
  on public.simulated_devices for select
  using (auth.role() = 'authenticated');

create policy "Admin manage devices"
  on public.simulated_devices for all
  using (public.current_app_role() = 'admin');

-- Assistance requests policies
create policy "Traveller reads own requests, provider reads open/assigned, admin reads all"
  on public.assistance_requests for select
  using (
    traveller_id = public.current_app_user_id()
    or public.current_app_role() in ('provider', 'admin')
  );

create policy "Travellers and admins insert requests"
  on public.assistance_requests for insert
  with check (
    traveller_id = public.current_app_user_id()
    or public.current_app_role() = 'admin'
  );

create policy "Owner can cancel or provider/admin update requests"
  on public.assistance_requests for update
  using (
    traveller_id = public.current_app_user_id()
    or public.current_app_role() in ('provider', 'admin')
  );

-- Status history readable by authorized viewers
create policy "Read status history for visible requests"
  on public.request_status_history for select
  using (
    exists (
      select 1 from public.assistance_requests r
      where r.id = request_id
        and (
          r.traveller_id = public.current_app_user_id()
          or public.current_app_role() in ('provider', 'admin')
        )
    )
  );

create policy "Authenticated insert status history"
  on public.request_status_history for insert
  with check (auth.role() = 'authenticated');

-- Message logs
create policy "Providers and admins read all message logs, travellers read own"
  on public.message_logs for select
  using (
    public.current_app_role() in ('provider', 'admin')
    or exists (
      select 1 from public.assistance_requests r
      where r.id = request_id and r.traveller_id = public.current_app_user_id()
    )
  );

create policy "Admin or service inserts message logs"
  on public.message_logs for insert
  with check (public.current_app_role() in ('admin', 'traveller', 'provider'));

-- Notifications
create policy "Users read own or role-targeted notifications"
  on public.notifications for select
  using (
    user_id = public.current_app_user_id()
    or role_target = public.current_app_role()
    or public.current_app_role() = 'admin'
  );

create policy "Users mark own notifications read"
  on public.notifications for update
  using (user_id = public.current_app_user_id() or public.current_app_role() = 'admin');

-- Analytics events
create policy "Admin reads analytics events"
  on public.analytics_events for select
  using (public.current_app_role() = 'admin');

-- Realtime publication (ignore errors if already added)
do $$ begin
  alter publication supabase_realtime add table public.assistance_requests;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.request_status_history;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.message_logs;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.simulated_gateways;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.simulated_devices;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null; end $$;
