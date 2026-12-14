-- ============================================================
-- CivicAI Migration 003: Section 6 Workflow & Geospatial Fields
-- ============================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL;

ALTER TABLE public.complaints
  ADD COLUMN IF NOT EXISTS ward VARCHAR(100) NOT NULL DEFAULT 'Ward 1',
  ADD COLUMN IF NOT EXISTS upvotes INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS internal_notes TEXT,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
  ADD COLUMN IF NOT EXISTS reopen_reason TEXT,
  ADD COLUMN IF NOT EXISTS resolution_verification_status VARCHAR(32) NOT NULL DEFAULT 'unverified',
  ADD COLUMN IF NOT EXISTS sla_due_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ;

ALTER TABLE public.complaints DROP CONSTRAINT IF EXISTS complaints_status_check;
ALTER TABLE public.complaints
  ADD CONSTRAINT complaints_status_check
  CHECK (status IN ('submitted', 'under_review', 'assigned', 'in_progress', 'resolved', 'rejected', 'reopened'));

ALTER TABLE public.resolution_evidence
  ADD COLUMN IF NOT EXISTS verification_state VARCHAR(32) NOT NULL DEFAULT 'officer_submitted';

CREATE INDEX IF NOT EXISTS idx_complaints_lat_lng ON public.complaints(latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_complaints_ward ON public.complaints(ward);
CREATE INDEX IF NOT EXISTS idx_complaints_created_at ON public.complaints(created_at DESC);
