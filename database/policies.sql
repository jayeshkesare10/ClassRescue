-- ============================================================
-- ClassRescue Row Level Security (RLS) Policies
-- ============================================================

-- Enable RLS on all 10 tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faculty ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetable ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resource_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.disruptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rescheduling_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Helper: check if authenticated user is a coordinator or admin
CREATE OR REPLACE FUNCTION public.is_coordinator()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('admin', 'coordinator')
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- PROFILES: users read/update only their own profile
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid());

CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid());

CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- MASTER REFERENCE TABLES: authenticated read, coordinator write
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'faculty', 'classes', 'subjects', 'rooms', 'resource_availability'
  ] LOOP
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (true);', tbl || '_read_auth', tbl);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (public.is_coordinator());', tbl || '_insert_coord', tbl);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (public.is_coordinator()) WITH CHECK (public.is_coordinator());', tbl || '_update_coord', tbl);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (public.is_coordinator());', tbl || '_delete_coord', tbl);
  END LOOP;
END $$;

-- SCHEDULE & AUDIT TABLES: authenticated read, coordinator write
-- Note: Backend service_role bypasses RLS for atomic server-verified transactions.
CREATE POLICY "timetable_read_auth" ON public.timetable
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "timetable_write_coord" ON public.timetable
  FOR ALL TO authenticated USING (public.is_coordinator()) WITH CHECK (public.is_coordinator());

CREATE POLICY "disruptions_read_auth" ON public.disruptions
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "disruptions_write_coord" ON public.disruptions
  FOR ALL TO authenticated USING (public.is_coordinator()) WITH CHECK (public.is_coordinator());

CREATE POLICY "history_read_auth" ON public.rescheduling_history
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "history_insert_coord" ON public.rescheduling_history
  FOR INSERT TO authenticated WITH CHECK (public.is_coordinator());
CREATE POLICY "history_update_coord" ON public.rescheduling_history
  FOR UPDATE TO authenticated USING (public.is_coordinator()) WITH CHECK (public.is_coordinator());

CREATE POLICY "notifications_read_auth" ON public.notifications
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "notifications_write_coord" ON public.notifications
  FOR ALL TO authenticated USING (public.is_coordinator()) WITH CHECK (public.is_coordinator());

-- VERSIONING & OVERRIDES
ALTER TABLE public.schedule_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetable_overrides ENABLE ROW LEVEL SECURITY;

CREATE POLICY "schedule_versions_read_auth" ON public.schedule_versions
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "schedule_versions_write_coord" ON public.schedule_versions
  FOR ALL TO authenticated USING (public.is_coordinator()) WITH CHECK (public.is_coordinator());

CREATE POLICY "timetable_overrides_read_auth" ON public.timetable_overrides
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "timetable_overrides_write_coord" ON public.timetable_overrides
  FOR ALL TO authenticated USING (public.is_coordinator()) WITH CHECK (public.is_coordinator());

