-- ============================================================
-- ClassRescue Database Schema (Supabase PostgreSQL)
-- AI-Powered Smart Timetable Recovery System
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper trigger function for updated_at timestamps
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. PROFILES (linked to Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'coordinator' CHECK (role IN ('admin', 'coordinator', 'viewer')),
  department TEXT DEFAULT 'Computer Engineering',
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. FACULTY
CREATE TABLE IF NOT EXISTS public.faculty (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  title TEXT DEFAULT 'Prof.',
  department TEXT NOT NULL DEFAULT 'Computer Engineering',
  email TEXT,
  qualified_subjects TEXT[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'on_leave', 'unavailable')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. CLASSES
CREATE TABLE IF NOT EXISTS public.classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  department TEXT NOT NULL DEFAULT 'Computer Engineering',
  semester INTEGER NOT NULL DEFAULT 3 CHECK (semester BETWEEN 1 AND 8),
  student_count INTEGER NOT NULL DEFAULT 60 CHECK (student_count > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. SUBJECTS
CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE,
  is_lab BOOLEAN NOT NULL DEFAULT FALSE,
  required_room_type TEXT NOT NULL DEFAULT 'classroom'
    CHECK (required_room_type IN ('classroom', 'computer_lab', 'other_lab')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. ROOMS
CREATE TABLE IF NOT EXISTS public.rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_number TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  room_type TEXT NOT NULL CHECK (room_type IN ('classroom', 'computer_lab', 'other_lab')),
  capacity INTEGER NOT NULL DEFAULT 60 CHECK (capacity > 0),
  building TEXT DEFAULT 'Main Academic Block',
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'maintenance', 'unavailable')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. TIMETABLE
CREATE TABLE IF NOT EXISTS public.timetable (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_date DATE NOT NULL DEFAULT CURRENT_DATE,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  faculty_id UUID NOT NULL REFERENCES public.faculty(id) ON DELETE RESTRICT,
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled', 'rescheduled', 'affected', 'cancelled')),
  is_modified BOOLEAN NOT NULL DEFAULT FALSE,
  original_start_time TIME,
  original_end_time TIME,
  original_faculty_id UUID REFERENCES public.faculty(id) ON DELETE SET NULL,
  original_room_id UUID REFERENCES public.rooms(id) ON DELETE SET NULL,
  last_change_reason TEXT,
  last_disruption_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT valid_time_range CHECK (end_time > start_time)
);

-- 7. RESOURCE_AVAILABILITY
-- Explicitly lists free periods during which a faculty member or room is available for allocation
CREATE TABLE IF NOT EXISTS public.resource_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_type TEXT NOT NULL CHECK (resource_type IN ('faculty', 'room')),
  faculty_id UUID REFERENCES public.faculty(id) ON DELETE CASCADE,
  room_id UUID REFERENCES public.rooms(id) ON DELETE CASCADE,
  available_date DATE NOT NULL DEFAULT CURRENT_DATE,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT valid_avail_time CHECK (end_time > start_time),
  CONSTRAINT exact_resource_ref CHECK (
    (resource_type = 'faculty' AND faculty_id IS NOT NULL AND room_id IS NULL) OR
    (resource_type = 'room' AND room_id IS NOT NULL AND faculty_id IS NULL)
  )
);

-- 8. DISRUPTIONS
CREATE TABLE IF NOT EXISTS public.disruptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message TEXT NOT NULL,
  disruption_date DATE NOT NULL DEFAULT CURRENT_DATE,
  resource_type TEXT NOT NULL CHECK (resource_type IN ('faculty', 'room', 'unknown')),
  resource_name TEXT,
  additional_resources JSONB NOT NULL DEFAULT '[]'::jsonb,
  faculty_id UUID REFERENCES public.faculty(id) ON DELETE SET NULL,
  room_id UUID REFERENCES public.rooms(id) ON DELETE SET NULL,
  unavailable_from TIME,
  unavailable_until TIME,
  reason TEXT,
  parser_source TEXT NOT NULL DEFAULT 'gemini' CHECK (parser_source IN ('gemini', 'fallback')),
  requires_clarification BOOLEAN NOT NULL DEFAULT FALSE,
  clarification_question TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'proposed', 'applied', 'rejected', 'needs_clarification', 'unresolvable', 'reverted')),
  affected_count INTEGER NOT NULL DEFAULT 0,
  base_schedule_version INTEGER,
  proposed_changes JSONB DEFAULT '[]'::jsonb,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Foreign key from timetable.last_disruption_id to disruptions.id
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_timetable_last_disruption'
  ) THEN
    ALTER TABLE public.timetable
      ADD CONSTRAINT fk_timetable_last_disruption
      FOREIGN KEY (last_disruption_id) REFERENCES public.disruptions(id) ON DELETE SET NULL;
  END IF;
END $$;

-- 9. RESCHEDULING_HISTORY
CREATE TABLE IF NOT EXISTS public.rescheduling_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL,
  disruption_id UUID NOT NULL REFERENCES public.disruptions(id) ON DELETE CASCADE,
  timetable_id UUID NOT NULL REFERENCES public.timetable(id) ON DELETE CASCADE,
  disruption_message TEXT NOT NULL,
  class_name TEXT NOT NULL,
  subject_name TEXT NOT NULL,
  original_allocation JSONB NOT NULL,
  updated_allocation JSONB NOT NULL,
  change_reason TEXT NOT NULL,
  is_repair BOOLEAN NOT NULL DEFAULT FALSE,
  coordinator_action TEXT NOT NULL DEFAULT 'applied' CHECK (coordinator_action IN ('applied', 'reverted', 'rejected')),
  status TEXT NOT NULL DEFAULT 'applied' CHECK (status IN ('applied', 'reverted')),
  performed_by TEXT,
  reverted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  disruption_id UUID REFERENCES public.disruptions(id) ON DELETE CASCADE,
  timetable_id UUID REFERENCES public.timetable(id) ON DELETE SET NULL,
  batch_id UUID,
  class_name TEXT NOT NULL,
  subject_name TEXT NOT NULL,
  notice_text TEXT NOT NULL,
  original_details TEXT NOT NULL,
  updated_details TEXT NOT NULL,
  schedule_time TEXT NOT NULL,
  new_faculty TEXT NOT NULL,
  new_room TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent')),
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. SCHEDULE_VERSIONS (optimistic concurrency control per day)
CREATE TABLE IF NOT EXISTS public.schedule_versions (
  schedule_date DATE PRIMARY KEY,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. TIMETABLE_OVERRIDES (dated overrides keeping base schedule history auditable)
CREATE TABLE IF NOT EXISTS public.timetable_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_date DATE NOT NULL DEFAULT CURRENT_DATE,
  timetable_id UUID NOT NULL REFERENCES public.timetable(id) ON DELETE CASCADE,
  disruption_id UUID NOT NULL REFERENCES public.disruptions(id) ON DELETE CASCADE,
  batch_id UUID NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  faculty_id UUID NOT NULL REFERENCES public.faculty(id) ON DELETE RESTRICT,
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE RESTRICT,
  reason TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT valid_override_time CHECK (end_time > start_time)
);

-- Indexes for fast querying and conflict detection
CREATE INDEX IF NOT EXISTS idx_timetable_date ON public.timetable(schedule_date);
CREATE INDEX IF NOT EXISTS idx_timetable_faculty_time ON public.timetable(faculty_id, start_time, end_time);
CREATE INDEX IF NOT EXISTS idx_timetable_room_time ON public.timetable(room_id, start_time, end_time);
CREATE INDEX IF NOT EXISTS idx_timetable_class_time ON public.timetable(class_id, start_time, end_time);
CREATE INDEX IF NOT EXISTS idx_avail_faculty ON public.resource_availability(faculty_id, available_date);
CREATE INDEX IF NOT EXISTS idx_avail_room ON public.resource_availability(room_id, available_date);
CREATE INDEX IF NOT EXISTS idx_disruptions_status ON public.disruptions(status, disruption_date);
CREATE INDEX IF NOT EXISTS idx_history_batch ON public.rescheduling_history(batch_id);
CREATE INDEX IF NOT EXISTS idx_history_created ON public.rescheduling_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_created ON public.notifications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_overrides_date_active ON public.timetable_overrides(schedule_date, is_active);
CREATE INDEX IF NOT EXISTS idx_overrides_batch ON public.timetable_overrides(batch_id);

-- Attach updated_at triggers
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles', 'faculty', 'classes', 'subjects', 'rooms',
    'timetable', 'resource_availability', 'disruptions',
    'rescheduling_history', 'notifications', 'schedule_versions',
    'timetable_overrides'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END $$;
