-- ============================================================
-- CivicAI Demonstration Seed Data (Idempotent)
-- ============================================================

INSERT INTO public.departments (id, name, description) VALUES
  ('11111111-1111-1111-1111-111111111101', 'Roads & Highways', 'Carriageway potholes, resurfacing, and road structural repairs'),
  ('11111111-1111-1111-1111-111111111102', 'Sanitation & Solid Waste', 'Municipal waste collection, bin clearance, and street sweeping'),
  ('11111111-1111-1111-1111-111111111103', 'Street Lighting & Electrical', 'Public street lighting poles, feeder lines, and electrical safety'),
  ('11111111-1111-1111-1111-111111111104', 'Water Supply & Plumbing', 'Potable water distribution pipelines, valves, and leak repairs'),
  ('11111111-1111-1111-1111-111111111105', 'Stormwater & Drainage', 'Stormwater drains, sewage lines, and desilting operations'),
  ('11111111-1111-1111-1111-111111111106', 'Traffic Engineering & Signals', 'Traffic signals, intersections, and pedestrian crossings')
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.profiles (id, full_name, email, phone, role, preferred_language) VALUES
  ('22222222-2222-2222-2222-222222222201', 'Aarav Sharma', 'citizen@civicai.demo', '+91-9876543210', 'citizen', 'en'),
  ('22222222-2222-2222-2222-222222222202', 'Priya Nair', 'priya@civicai.demo', '+91-9876543211', 'citizen', 'hi'),
  ('22222222-2222-2222-2222-222222222203', 'Eng. Rajesh Verma', 'officer@civicai.demo', '+91-9876543212', 'officer', 'en'),
  ('22222222-2222-2222-2222-222222222204', 'Dr. Meera Iyer', 'admin@civicai.demo', '+91-9876543213', 'admin', 'en')
ON CONFLICT (email) DO NOTHING;
