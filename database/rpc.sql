-- ============================================================
-- ClassRescue Transactional RPC Functions (Supabase PostgreSQL)
-- Ensures atomic timetable confirmations, optimistic version checks,
-- dated overrides, and safe transactional undo rollbacks
-- ============================================================

CREATE OR REPLACE FUNCTION public.apply_reschedule_batch(
  p_batch_id UUID,
  p_disruption_id UUID,
  p_disruption_message TEXT,
  p_performed_by TEXT,
  p_changes JSONB,
  p_notices JSONB,
  p_expected_version INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_change JSONB;
  v_notice JSONB;
  v_applied_count INTEGER := 0;
  v_schedule_date DATE;
  v_current_version INTEGER;
  v_new_version INTEGER;
BEGIN
  -- 1. Validate disruption exists and get its schedule date
  SELECT disruption_date INTO v_schedule_date
  FROM public.disruptions
  WHERE id = p_disruption_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Disruption % not found', p_disruption_id;
  END IF;

  -- 2. Lock the day's schedule version row and verify optimistic concurrency
  INSERT INTO public.schedule_versions (schedule_date, version)
  VALUES (v_schedule_date, 1)
  ON CONFLICT (schedule_date) DO NOTHING;

  SELECT version INTO v_current_version
  FROM public.schedule_versions
  WHERE schedule_date = v_schedule_date
  FOR UPDATE;

  IF p_expected_version IS NOT NULL AND v_current_version <> p_expected_version THEN
    RAISE EXCEPTION 'STALE_PROPOSAL: Proposal built on version %, but current schedule version is %',
      p_expected_version, v_current_version;
  END IF;

  -- 3. Apply every lecture change and record dated override inside one atomic transaction
  FOR v_change IN SELECT * FROM jsonb_array_elements(p_changes) LOOP
    UPDATE public.timetable
    SET
      start_time = (v_change->'updated'->>'startTime')::TIME,
      end_time = (v_change->'updated'->>'endTime')::TIME,
      faculty_id = (v_change->'updated'->>'facultyId')::UUID,
      room_id = (v_change->'updated'->>'roomId')::UUID,
      status = 'rescheduled',
      is_modified = TRUE,
      original_start_time = COALESCE(original_start_time, (v_change->'original'->>'startTime')::TIME),
      original_end_time = COALESCE(original_end_time, (v_change->'original'->>'endTime')::TIME),
      original_faculty_id = COALESCE(original_faculty_id, (v_change->'original'->>'facultyId')::UUID),
      original_room_id = COALESCE(original_room_id, (v_change->'original'->>'roomId')::UUID),
      last_change_reason = v_change->>'reason',
      last_disruption_id = p_disruption_id
    WHERE id = (v_change->>'timetableId')::UUID;

    INSERT INTO public.timetable_overrides (
      schedule_date,
      timetable_id,
      disruption_id,
      batch_id,
      start_time,
      end_time,
      faculty_id,
      room_id,
      reason,
      is_active
    ) VALUES (
      v_schedule_date,
      (v_change->>'timetableId')::UUID,
      p_disruption_id,
      p_batch_id,
      (v_change->'updated'->>'startTime')::TIME,
      (v_change->'updated'->>'endTime')::TIME,
      (v_change->'updated'->>'facultyId')::UUID,
      (v_change->'updated'->>'roomId')::UUID,
      v_change->>'reason',
      TRUE
    );

    INSERT INTO public.rescheduling_history (
      batch_id,
      disruption_id,
      timetable_id,
      disruption_message,
      class_name,
      subject_name,
      original_allocation,
      updated_allocation,
      change_reason,
      is_repair,
      coordinator_action,
      status,
      performed_by
    ) VALUES (
      p_batch_id,
      p_disruption_id,
      (v_change->>'timetableId')::UUID,
      p_disruption_message,
      v_change->>'className',
      v_change->>'subjectName',
      v_change->'original',
      v_change->'updated',
      v_change->>'reason',
      COALESCE((v_change->>'isRepair')::BOOLEAN, FALSE),
      'applied',
      'applied',
      p_performed_by
    );

    v_applied_count := v_applied_count + 1;
  END LOOP;

  -- 4. Insert generated student notices
  FOR v_notice IN SELECT * FROM jsonb_array_elements(p_notices) LOOP
    INSERT INTO public.notifications (
      disruption_id,
      timetable_id,
      batch_id,
      class_name,
      subject_name,
      notice_text,
      original_details,
      updated_details,
      schedule_time,
      new_faculty,
      new_room,
      status
    ) VALUES (
      p_disruption_id,
      NULLIF(v_notice->>'timetableId', '')::UUID,
      p_batch_id,
      v_notice->>'className',
      v_notice->>'subjectName',
      v_notice->>'noticeText',
      v_notice->>'originalDetails',
      v_notice->>'updatedDetails',
      v_notice->>'scheduleTime',
      v_notice->>'newFaculty',
      v_notice->>'newRoom',
      'draft'
    );
  END LOOP;

  -- 5. Update disruption status to applied & bump schedule version
  UPDATE public.disruptions
  SET status = 'applied', affected_count = v_applied_count
  WHERE id = p_disruption_id;

  v_new_version := v_current_version + 1;
  UPDATE public.schedule_versions
  SET version = v_new_version
  WHERE schedule_date = v_schedule_date;

  RETURN jsonb_build_object(
    'batchId', p_batch_id,
    'appliedCount', v_applied_count,
    'scheduleVersion', v_new_version
  );
END;
$$;

-- Transactional Undo of the latest applied batch only
CREATE OR REPLACE FUNCTION public.undo_last_batch(
  p_performed_by TEXT DEFAULT 'Coordinator'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_latest RECORD;
  v_row RECORD;
  v_prev RECORD;
  v_reverted_count INTEGER := 0;
  v_schedule_date DATE;
  v_new_version INTEGER := 1;
BEGIN
  SELECT * INTO v_latest
  FROM public.rescheduling_history
  WHERE status = 'applied'
  ORDER BY created_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No applied rescheduling change is available to undo.';
  END IF;

  SELECT disruption_date INTO v_schedule_date
  FROM public.disruptions
  WHERE id = v_latest.disruption_id;

  -- Lock schedule version row
  INSERT INTO public.schedule_versions (schedule_date, version)
  VALUES (v_schedule_date, 1)
  ON CONFLICT (schedule_date) DO NOTHING;

  SELECT version + 1 INTO v_new_version
  FROM public.schedule_versions
  WHERE schedule_date = v_schedule_date
  FOR UPDATE;

  -- Deactivate overrides for this batch
  UPDATE public.timetable_overrides
  SET is_active = FALSE
  WHERE batch_id = v_latest.batch_id;

  -- Restore each entry in this batch (preserving any earlier active change)
  FOR v_row IN
    SELECT * FROM public.rescheduling_history
    WHERE batch_id = v_latest.batch_id AND status = 'applied'
  LOOP
    SELECT * INTO v_prev
    FROM public.rescheduling_history
    WHERE timetable_id = v_row.timetable_id
      AND batch_id <> v_latest.batch_id
      AND status = 'applied'
    ORDER BY created_at DESC
    LIMIT 1;

    IF FOUND THEN
      UPDATE public.timetable
      SET
        start_time = (v_row.original_allocation->>'startTime')::TIME,
        end_time = (v_row.original_allocation->>'endTime')::TIME,
        faculty_id = (v_row.original_allocation->>'facultyId')::UUID,
        room_id = (v_row.original_allocation->>'roomId')::UUID,
        status = 'rescheduled',
        is_modified = TRUE,
        last_change_reason = v_prev.change_reason,
        last_disruption_id = v_prev.disruption_id
      WHERE id = v_row.timetable_id;
    ELSE
      UPDATE public.timetable
      SET
        start_time = (v_row.original_allocation->>'startTime')::TIME,
        end_time = (v_row.original_allocation->>'endTime')::TIME,
        faculty_id = (v_row.original_allocation->>'facultyId')::UUID,
        room_id = (v_row.original_allocation->>'roomId')::UUID,
        status = 'scheduled',
        is_modified = FALSE,
        original_start_time = NULL,
        original_end_time = NULL,
        original_faculty_id = NULL,
        original_room_id = NULL,
        last_change_reason = NULL,
        last_disruption_id = NULL
      WHERE id = v_row.timetable_id;
    END IF;

    UPDATE public.rescheduling_history
    SET status = 'reverted', coordinator_action = 'reverted', reverted_at = NOW()
    WHERE id = v_row.id;

    v_reverted_count := v_reverted_count + 1;
  END LOOP;

  UPDATE public.disruptions
  SET status = 'reverted'
  WHERE id = v_latest.disruption_id;

  DELETE FROM public.notifications
  WHERE batch_id = v_latest.batch_id;

  UPDATE public.schedule_versions
  SET version = v_new_version
  WHERE schedule_date = v_schedule_date;

  RETURN jsonb_build_object(
    'batchId', v_latest.batch_id,
    'revertedCount', v_reverted_count,
    'disruptionMessage', v_latest.disruption_message,
    'scheduleVersion', v_new_version
  );
END;
$$;
