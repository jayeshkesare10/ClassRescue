-- ============================================================
-- ClassRescue Official Seed Data (AIgnite 2026 Problem Statement)
-- Matches the exact initial timetable & resource availability
-- ============================================================

-- Clear existing seed tables safely if re-seeding in dev
-- (Commented out for production safety; uncomment only for fresh reset)
-- TRUNCATE public.notifications, public.rescheduling_history, public.disruptions,
--   public.resource_availability, public.timetable, public.subjects,
--   public.classes, public.rooms, public.faculty CASCADE;

-- FACULTY (no qualifications provided in source data — intentionally left empty)
INSERT INTO public.faculty (id, name, title, department, email, qualified_subjects, status)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'Patil', 'Prof.', 'Computer Engineering', 'patil@classrescue.edu', ARRAY[]::TEXT[], 'active'),
  ('11111111-1111-4111-8111-111111111102', 'Kulkarni', 'Prof.', 'Computer Engineering', 'kulkarni@classrescue.edu', ARRAY[]::TEXT[], 'active'),
  ('11111111-1111-4111-8111-111111111103', 'Joshi', 'Prof.', 'Computer Engineering', 'joshi@classrescue.edu', ARRAY[]::TEXT[], 'active'),
  ('11111111-1111-4111-8111-111111111104', 'Deshmukh', 'Prof.', 'Computer Engineering', 'deshmukh@classrescue.edu', ARRAY[]::TEXT[], 'active')
ON CONFLICT (name) DO NOTHING;

-- CLASSES
INSERT INTO public.classes (id, name, department, semester, student_count)
VALUES
  ('22222222-2222-4222-8222-222222222201', 'SY-A', 'Computer Engineering', 3, 60),
  ('22222222-2222-4222-8222-222222222202', 'SY-B', 'Computer Engineering', 3, 60)
ON CONFLICT (name) DO NOTHING;

-- SUBJECTS
INSERT INTO public.subjects (id, code, name, is_lab, required_room_type)
VALUES
  ('33333333-3333-4333-8333-333333333301', 'CS301', 'DSA', FALSE, 'classroom'),
  ('33333333-3333-4333-8333-333333333302', 'CS302L', 'DBMS Lab', TRUE, 'computer_lab'),
  ('33333333-3333-4333-8333-333333333303', 'MA301', 'Maths', FALSE, 'classroom')
ON CONFLICT (name) DO NOTHING;

-- ROOMS
INSERT INTO public.rooms (id, room_number, display_name, room_type, capacity, building, status)
VALUES
  ('44444444-4444-4444-8444-444444444401', '301', 'Room 301', 'classroom', 65, 'Block A', 'available'),
  ('44444444-4444-4444-8444-444444444402', '302', 'Room 302', 'classroom', 65, 'Block A', 'available'),
  ('44444444-4444-4444-8444-444444444403', '303', 'Room 303', 'classroom', 65, 'Block A', 'available'),
  ('44444444-4444-4444-8444-444444444404', 'Lab 1', 'Lab 1', 'computer_lab', 35, 'CS Lab Wing', 'available'),
  ('44444444-4444-4444-8444-444444444405', 'Lab 2', 'Lab 2', 'computer_lab', 35, 'CS Lab Wing', 'available')
ON CONFLICT (room_number) DO NOTHING;

-- INITIAL TIMETABLE (exact match to specification)
-- 1. 10–11 | SY-A | DSA      | Patil    | Room 301
-- 2. 11–12 | SY-A | DBMS Lab | Kulkarni | Lab 2
-- 3. 11–12 | SY-B | DSA      | Patil    | Room 302
-- 4. 12–1  | SY-B | Maths    | Joshi    | Room 302
INSERT INTO public.timetable (id, schedule_date, start_time, end_time, class_id, subject_id, faculty_id, room_id, status, is_modified)
VALUES
  (
    '55555555-5555-4555-8555-555555555501',
    (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE, '10:00', '11:00',
    '22222222-2222-4222-8222-222222222201', -- SY-A
    '33333333-3333-4333-8333-333333333301', -- DSA
    '11111111-1111-4111-8111-111111111101', -- Patil
    '44444444-4444-4444-8444-444444444401', -- Room 301
    'scheduled', FALSE
  ),
  (
    '55555555-5555-4555-8555-555555555502',
    (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE, '11:00', '12:00',
    '22222222-2222-4222-8222-222222222201', -- SY-A
    '33333333-3333-4333-8333-333333333302', -- DBMS Lab
    '11111111-1111-4111-8111-111111111102', -- Kulkarni
    '44444444-4444-4444-8444-444444444405', -- Lab 2
    'scheduled', FALSE
  ),
  (
    '55555555-5555-4555-8555-555555555503',
    (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE, '11:00', '12:00',
    '22222222-2222-4222-8222-222222222202', -- SY-B
    '33333333-3333-4333-8333-333333333301', -- DSA
    '11111111-1111-4111-8111-111111111101', -- Patil
    '44444444-4444-4444-8444-444444444402', -- Room 302
    'scheduled', FALSE
  ),
  (
    '55555555-5555-4555-8555-555555555504',
    (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE, '12:00', '13:00',
    '22222222-2222-4222-8222-222222222202', -- SY-B
    '33333333-3333-4333-8333-333333333303', -- Maths
    '11111111-1111-4111-8111-111111111103', -- Joshi
    '44444444-4444-4444-8444-444444444402', -- Room 302
    'scheduled', FALSE
  )
ON CONFLICT (id) DO NOTHING;

-- RESOURCE AVAILABILITY (exact match to specification)
-- Joshi: 10–12 | Deshmukh: 11–1 | Kulkarni: 12–1 | Room 303: 10–1 | Lab 1: 12–1
INSERT INTO public.resource_availability (id, resource_type, faculty_id, room_id, available_date, start_time, end_time, is_active, notes)
VALUES
  ('66666666-6666-4666-8666-666666666601', 'faculty', '11111111-1111-4111-8111-111111111103', NULL, (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE, '10:00', '12:00', TRUE, 'Free slot from official availability sheet'),
  ('66666666-6666-4666-8666-666666666602', 'faculty', '11111111-1111-4111-8111-111111111104', NULL, (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE, '11:00', '13:00', TRUE, 'Free slot from official availability sheet'),
  ('66666666-6666-4666-8666-666666666603', 'faculty', '11111111-1111-4111-8111-111111111102', NULL, (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE, '12:00', '13:00', TRUE, 'Free slot from official availability sheet'),
  ('66666666-6666-4666-8666-666666666604', 'room', NULL, '44444444-4444-4444-8444-444444444403', (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE, '10:00', '13:00', TRUE, 'Room 303 free all morning'),
  ('66666666-6666-4666-8666-666666666605', 'room', NULL, '44444444-4444-4444-8444-444444444404', (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE, '12:00', '13:00', TRUE, 'Lab 1 free 12:00–13:00 only')
ON CONFLICT (id) DO NOTHING;

-- INITIAL SCHEDULE VERSION (Asia/Kolkata day)
INSERT INTO public.schedule_versions (schedule_date, version)
VALUES ((NOW() AT TIME ZONE 'Asia/Kolkata')::DATE, 1)
ON CONFLICT (schedule_date) DO NOTHING;
