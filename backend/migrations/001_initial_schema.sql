-- ============================================================
-- CivicAI Supabase PostgreSQL Schema & Row Level Security (RLS)
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. profiles
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(40),
    role VARCHAR(20) NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'officer', 'admin')),
    preferred_language VARCHAR(10) NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'hi', 'mr')),
    password_hash TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. departments
CREATE TABLE IF NOT EXISTS public.departments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(120) UNIQUE NOT NULL,
    description TEXT NOT NULL DEFAULT ''
);

-- 2. complaints
CREATE TABLE IF NOT EXISTS public.complaints (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    complaint_number VARCHAR(32) UNIQUE NOT NULL,
    citizen_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    category VARCHAR(64) NOT NULL,
    severity VARCHAR(20) NOT NULL DEFAULT 'Medium' CHECK (severity IN ('Low', 'Medium', 'High', 'Critical')),
    urgency_score INTEGER NOT NULL DEFAULT 50 CHECK (urgency_score >= 0 AND urgency_score <= 100),
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    address VARCHAR(255) NOT NULL,
    image_url TEXT,
    status VARCHAR(32) NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'acknowledged', 'in_progress', 'resolved', 'rejected')),
    assigned_department UUID REFERENCES public.departments(id) ON DELETE SET NULL,
    assigned_officer UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    ai_analysis JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_complaints_citizen_id ON public.complaints(citizen_id);
CREATE INDEX IF NOT EXISTS idx_complaints_status ON public.complaints(status);
CREATE INDEX IF NOT EXISTS idx_complaints_category ON public.complaints(category);
CREATE INDEX IF NOT EXISTS idx_complaints_assigned_officer ON public.complaints(assigned_officer);

-- 3. complaint_updates
CREATE TABLE IF NOT EXISTS public.complaint_updates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    complaint_id UUID NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
    updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    previous_status VARCHAR(32),
    new_status VARCHAR(32) NOT NULL,
    comment TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_complaint_updates_complaint_id ON public.complaint_updates(complaint_id);

-- 4. complaint_duplicates
CREATE TABLE IF NOT EXISTS public.complaint_duplicates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    complaint_id UUID NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
    possible_duplicate_id UUID NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
    similarity_score DOUBLE PRECISION NOT NULL CHECK (similarity_score >= 0 AND similarity_score <= 1),
    UNIQUE (complaint_id, possible_duplicate_id)
);

-- 6. notifications
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    complaint_id UUID REFERENCES public.complaints(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);

-- 7. resolution_evidence
CREATE TABLE IF NOT EXISTS public.resolution_evidence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    complaint_id UUID NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
    image_url TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- Row Level Security (RLS) Policies for Supabase
-- ============================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_duplicates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resolution_evidence ENABLE ROW LEVEL SECURITY;

-- Helper function to read current user's role from profiles
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Profiles: users read/update own profile; admins read all
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.current_user_role() = 'admin');

CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (id = auth.uid());

-- Departments: readable by all authenticated users; writable by admins
CREATE POLICY "departments_select_all" ON public.departments
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "departments_admin_all" ON public.departments
  FOR ALL USING (public.current_user_role() = 'admin');

-- Complaints:
-- Citizens: only own complaints
-- Officers: only assigned complaints
-- Admins: all complaints
CREATE POLICY "complaints_select_rbac" ON public.complaints
  FOR SELECT USING (
    citizen_id = auth.uid()
    OR (public.current_user_role() = 'officer' AND assigned_officer = auth.uid())
    OR public.current_user_role() = 'admin'
  );

CREATE POLICY "complaints_insert_citizen" ON public.complaints
  FOR INSERT WITH CHECK (citizen_id = auth.uid());

CREATE POLICY "complaints_update_officer_or_admin" ON public.complaints
  FOR UPDATE USING (
    (public.current_user_role() = 'officer' AND assigned_officer = auth.uid())
    OR public.current_user_role() = 'admin'
  );

-- Complaint Updates: visible to complaint owner, assigned officer, or admin
CREATE POLICY "updates_select_rbac" ON public.complaint_updates
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.complaints c
      WHERE c.id = complaint_id
      AND (c.citizen_id = auth.uid() OR c.assigned_officer = auth.uid() OR public.current_user_role() = 'admin')
    )
  );

CREATE POLICY "updates_insert_officer_or_admin" ON public.complaint_updates
  FOR INSERT WITH CHECK (public.current_user_role() IN ('officer', 'admin'));

-- Notifications: strictly own notifications
CREATE POLICY "notifications_own_only" ON public.notifications
  FOR ALL USING (user_id = auth.uid());

-- Resolution Evidence: visible to complaint owner, assigned officer, or admin; insertable by officer/admin
CREATE POLICY "evidence_select_rbac" ON public.resolution_evidence
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.complaints c
      WHERE c.id = complaint_id
      AND (c.citizen_id = auth.uid() OR c.assigned_officer = auth.uid() OR public.current_user_role() = 'admin')
    )
  );

CREATE POLICY "evidence_insert_officer_or_admin" ON public.resolution_evidence
  FOR INSERT WITH CHECK (public.current_user_role() IN ('officer', 'admin'));
