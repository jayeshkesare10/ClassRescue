-- ============================================================
-- ClassRescue Transactional RPC Functions (Supabase PostgreSQL)
-- Ensures atomic timetable confirmations and undo rollbacks
-- ============================================================

CREATE OR REPLACE FUNCTION public.apply_reschedule_batch(
  p_batch_id UUID,
  p_disruption_id UUID,
  p_disruption_message TEXT,
  p_performed_by TEXT,
  p_changes JSONB,
  p_notices JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_change JSONB;
  v_notice JSONB;
  v_applied_count INTEGER := 0;
BEGIN
  -- 1. Validate disruption exists
  IF NOT EXISTS (SELECT 1 FROM public.disruptions WHERE id = p_disruption_id) THEN
    RAISE EXCEPTION 'Disruption % not found', p_disruption_id;
  END IF;

  -- 2. Apply every lecture change inside one atomic transaction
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

  -- 3. Insert generated student notices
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

  -- 4. Update disruption status to applied
  UPDATE public.disruptions
  SET status = 'applied', affected_count = v_applied_count
  WHERE id = p_disruption_id;

  RETURN jsonb_build_object('batchId', p_batch_id, 'appliedCount', v_applied_count);
END;
$$;
