-- FuelRescue AI — Synthetic Demo Seed Data (Supabase PostgreSQL)
-- Corridor: NH-163 Hyderabad — Bhongir (Aurora University) — Warangal
-- All entities are explicitly synthetic/simulated for NIAT TRILIGHT demonstration.

insert into public.users (id, email, full_name, role, phone_masked, is_demo) values
  ('10000000-0000-4000-8000-000000000001', 'traveller.demo@fuelrescue.local', 'Aarav Sharma (Demo)', 'traveller', '+91-XXXXX-0142', true),
  ('10000000-0000-4000-8000-000000000002', 'provider.demo@fuelrescue.local', 'Vikram Reddy (Demo)', 'provider', '+91-XXXXX-0288', true),
  ('10000000-0000-4000-8000-000000000003', 'provider2.demo@fuelrescue.local', 'Ananya Rao (Demo)', 'provider', '+91-XXXXX-0391', true),
  ('10000000-0000-4000-8000-000000000004', 'admin.demo@fuelrescue.local', 'Druthika — Admin (Demo)', 'admin', '+91-XXXXX-0001', true)
on conflict (email) do nothing;

insert into public.providers (id, user_id, service_name, service_types, base_lat, base_lng, base_label, coverage_radius_km, is_available, rating, completed_jobs, avg_response_min, is_simulated) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'NH-163 Rapid RoadAssist (Sim)', array['fuel_delivery','battery_jump','flat_tyre','towing'], 17.5105, 78.8912, 'Bhongir Bypass Depot', 28.0, true, 4.80, 42, 12.5, true),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003', 'Aurora Corridor Rescue Unit (Sim)', array['fuel_delivery','engine_issue','medical_escalate','towing'], 17.4628, 78.7905, 'Bibinagar Highway Hub', 22.0, true, 4.70, 29, 15.2, true)
on conflict (id) do nothing;

insert into public.simulated_gateways (id, gateway_code, name, location_label, lat, lng, coverage_radius_km, status, backhaul_type, uptime_pct, is_simulated) values
  ('30000000-0000-4000-8000-000000000001', 'GW-BHG-01', 'Aurora Campus Relay Gateway', 'Aurora University, Bhongir', 17.5146, 78.8880, 14.0, 'online', 'Fiber + 4G Failover (Sim)', 99.4, true),
  ('30000000-0000-4000-8000-000000000002', 'GW-BIB-02', 'Bibinagar Toll Plaza Gateway', 'NH-163 Bibinagar', 17.4662, 78.7950, 12.0, 'online', '4G LTE Backhaul (Sim)', 98.2, true),
  ('30000000-0000-4000-8000-000000000003', 'GW-ALR-03', 'Alair Sector Relay Gateway', 'NH-163 Alair Corridor', 17.6410, 79.0510, 13.0, 'degraded', 'Solar + 3G Backup (Sim)', 91.8, true),
  ('30000000-0000-4000-8000-000000000004', 'GW-YDG-04', 'Yadagirigutta Ridge Gateway', 'Yadagirigutta Link Road', 17.5880, 78.9430, 11.0, 'offline', 'Solar + LoRa Backhaul (Sim)', 84.5, true)
on conflict (gateway_code) do nothing;

insert into public.simulated_devices (id, device_code, label, owner_user_id, paired_gateway_id, battery_pct, rssi_dbm, snr_db, last_lat, last_lng, status, is_simulated) values
  ('40000000-0000-4000-8000-000000000001', 'FR-NODE-101', 'Traveller Dash Beacon #101', '10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 91, -74, 8.2, 17.5162, 78.8944, 'online', true),
  ('40000000-0000-4000-8000-000000000002', 'FR-NODE-102', 'Highway Patrol Relay #102', null, '30000000-0000-4000-8000-000000000002', 78, -86, 4.1, 17.4690, 78.8020, 'online', true),
  ('40000000-0000-4000-8000-000000000003', 'FR-NODE-103', 'Two-Wheeler Compact Pod #103', null, '30000000-0000-4000-8000-000000000003', 42, -109, -4.5, 17.6380, 79.0480, 'degraded', true),
  ('40000000-0000-4000-8000-000000000004', 'FR-NODE-104', 'Remote Stretch Beacon #104', null, null, 24, null, null, 17.6915, 79.1320, 'offline', true)
on conflict (device_code) do nothing;
