import crypto from 'node:crypto';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  ActiveUnavailabilityBlock,
  ClassRecord,
  DisruptionRecord,
  FacultyRecord,
  HistoryRecord,
  NotificationRecord,
  ResourceAvailabilityRecord,
  RoomRecord,
  SubjectRecord,
  TimetableEntry,
} from '../types/index.js';
import { getTodayISODate, parseTimeToMinutes } from '../scheduling/timeUtils.js';
import {
  ApplyBatchInput,
  CreateDisruptionInput,
  DataRepository,
  StaleProposalError,
} from './repository.js';

function hhmm(val: string | null | undefined): string {
  if (!val) return '';
  return val.slice(0, 5);
}

/**
 * Production Supabase PostgreSQL Repository.
 * Activated automatically when SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided.
 */
export class SupabaseRepository implements DataRepository {
  public readonly mode = 'supabase' as const;
  private readonly client: SupabaseClient;

  constructor(url: string, serviceRoleKey: string) {
    this.client = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  async init(): Promise<void> {
    const { error } = await this.client.from('faculty').select('id').limit(1);
    if (error) {
      throw new Error(`Supabase connection check failed: ${error.message}`);
    }
  }

  async getFaculty(): Promise<FacultyRecord[]> {
    const { data, error } = await this.client.from('faculty').select('*').order('name');
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      title: row.title ?? 'Prof.',
      department: row.department,
      email: row.email,
      qualifiedSubjects: row.qualified_subjects ?? [],
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  async getClasses(): Promise<ClassRecord[]> {
    const { data, error } = await this.client.from('classes').select('*').order('name');
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      department: row.department,
      semester: row.semester,
      studentCount: row.student_count,
    }));
  }

  async getSubjects(): Promise<SubjectRecord[]> {
    const { data, error } = await this.client.from('subjects').select('*').order('name');
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      id: row.id,
      code: row.code,
      name: row.name,
      isLab: row.is_lab,
      requiredRoomType: row.required_room_type,
    }));
  }

  async getRooms(): Promise<RoomRecord[]> {
    const { data, error } = await this.client.from('rooms').select('*').order('room_number');
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      id: row.id,
      roomNumber: row.room_number,
      displayName: row.display_name,
      roomType: row.room_type,
      capacity: row.capacity,
      building: row.building ?? 'Main Block',
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  async getTimetable(date?: string): Promise<TimetableEntry[]> {
    const targetDate = date ?? getTodayISODate();
    let query = this.client
      .from('timetable')
      .select(
        `
        *,
        classes(name),
        subjects(name, is_lab, required_room_type),
        faculty:faculty_id(name),
        rooms:room_id(display_name, room_type),
        orig_faculty:original_faculty_id(name),
        orig_room:original_room_id(display_name)
      `
      )
      .order('start_time');

    if (targetDate) {
      // Allow matching target date; fallback to all if table only has seeded date
      const { data: dated, error: datedErr } = await query.eq('schedule_date', targetDate);
      if (datedErr) throw new Error(datedErr.message);
      if (dated && dated.length > 0) {
        return this.mapTimetableRows(dated);
      }
    }

    const { data, error } = await this.client
      .from('timetable')
      .select(
        `
        *,
        classes(name),
        subjects(name, is_lab, required_room_type),
        faculty:faculty_id(name),
        rooms:room_id(display_name, room_type),
        orig_faculty:original_faculty_id(name),
        orig_room:original_room_id(display_name)
      `
      )
      .order('start_time');
    if (error) throw new Error(error.message);
    return this.mapTimetableRows(data ?? []);
  }

  private mapTimetableRows(rows: any[]): TimetableEntry[] {
    return rows
      .map((r) => ({
        id: r.id,
        scheduleDate: r.schedule_date,
        startTime: hhmm(r.start_time),
        endTime: hhmm(r.end_time),
        classId: r.class_id,
        className: r.classes?.name ?? '',
        subjectId: r.subject_id,
        subjectName: r.subjects?.name ?? '',
        isLab: Boolean(r.subjects?.is_lab),
        requiredRoomType: r.subjects?.required_room_type ?? 'classroom',
        facultyId: r.faculty_id,
        facultyName: r.faculty?.name ?? '',
        roomId: r.room_id,
        roomName: r.rooms?.display_name ?? '',
        roomType: r.rooms?.room_type ?? 'classroom',
        status: r.status,
        isModified: Boolean(r.is_modified),
        originalStartTime: r.original_start_time ? hhmm(r.original_start_time) : null,
        originalEndTime: r.original_end_time ? hhmm(r.original_end_time) : null,
        originalFacultyId: r.original_faculty_id ?? null,
        originalFacultyName: r.orig_faculty?.name ?? null,
        originalRoomId: r.original_room_id ?? null,
        originalRoomName: r.orig_room?.display_name ?? null,
        lastChangeReason: r.last_change_reason ?? null,
        lastDisruptionId: r.last_disruption_id ?? null,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }))
      .sort((a, b) => {
        const diff = parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime);
        return diff !== 0 ? diff : a.className.localeCompare(b.className);
      });
  }

  async getAvailability(_date?: string): Promise<ResourceAvailabilityRecord[]> {
    const { data, error } = await this.client
      .from('resource_availability')
      .select('*, faculty(name), rooms(display_name)')
      .eq('is_active', true)
      .order('start_time');
    if (error) throw new Error(error.message);
    return (data ?? []).map((r: any) => ({
      id: r.id,
      resourceType: r.resource_type,
      facultyId: r.faculty_id,
      roomId: r.room_id,
      resourceName: r.resource_type === 'faculty' ? r.faculty?.name ?? '' : r.rooms?.display_name ?? '',
      availableDate: r.available_date,
      startTime: hhmm(r.start_time),
      endTime: hhmm(r.end_time),
      isActive: r.is_active,
      notes: r.notes,
    }));
  }

  async getActiveUnavailabilityBlocks(): Promise<ActiveUnavailabilityBlock[]> {
    const [{ data, error }, faculty, rooms] = await Promise.all([
      this.client.from('disruptions').select('*').eq('status', 'applied'),
      this.getFaculty(),
      this.getRooms(),
    ]);
    if (error) throw new Error(error.message);
    const blocks: ActiveUnavailabilityBlock[] = [];
    for (const d of data ?? []) {
      if (!d.unavailable_from || !d.unavailable_until) continue;
      if ((d.resource_type === 'faculty' || d.resource_type === 'room') && (d.faculty_id || d.room_id)) {
        blocks.push({
          resourceType: d.resource_type,
          resourceId: d.resource_type === 'faculty' ? d.faculty_id : d.room_id,
          resourceName: d.resource_name ?? 'Unknown',
          from: hhmm(d.unavailable_from),
          until: hhmm(d.unavailable_until),
          reason: d.reason ?? 'Unavailable',
          disruptionId: d.id,
        });
      }
      const extras = Array.isArray(d.additional_resources) ? d.additional_resources : [];
      for (const extra of extras) {
        if (extra.resourceType === 'faculty') {
          const f = faculty.find((x) => x.name.toLowerCase() === String(extra.resourceName).toLowerCase());
          if (f) {
            blocks.push({
              resourceType: 'faculty',
              resourceId: f.id,
              resourceName: f.name,
              from: hhmm(d.unavailable_from),
              until: hhmm(d.unavailable_until),
              reason: d.reason ?? 'Unavailable',
              disruptionId: d.id,
            });
          }
        } else if (extra.resourceType === 'room') {
          const r = rooms.find((x) => x.displayName.toLowerCase() === String(extra.resourceName).toLowerCase());
          if (r) {
            blocks.push({
              resourceType: 'room',
              resourceId: r.id,
              resourceName: r.displayName,
              from: hhmm(d.unavailable_from),
              until: hhmm(d.unavailable_until),
              reason: d.reason ?? 'Unavailable',
              disruptionId: d.id,
            });
          }
        }
      }
    }
    return blocks;
  }

  async getScheduleVersion(date?: string): Promise<number> {
    const targetDate = date ?? getTodayISODate();
    const { data, error } = await this.client
      .from('schedule_versions')
      .select('version')
      .eq('schedule_date', targetDate)
      .maybeSingle();
    if (error) return 1;
    return data?.version ?? 1;
  }

  async updateFacultyStatus(id: string, status: FacultyRecord['status']): Promise<FacultyRecord> {
    const { data, error } = await this.client
      .from('faculty')
      .update({ status })
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return {
      id: data.id,
      name: data.name,
      title: data.title ?? 'Prof.',
      department: data.department,
      email: data.email,
      qualifiedSubjects: data.qualified_subjects ?? [],
      status: data.status,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  async updateRoomStatus(id: string, status: RoomRecord['status']): Promise<RoomRecord> {
    const { data, error } = await this.client
      .from('rooms')
      .update({ status })
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return {
      id: data.id,
      roomNumber: data.room_number,
      displayName: data.display_name,
      roomType: data.room_type,
      capacity: data.capacity,
      building: data.building ?? 'Main Block',
      status: data.status,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  async addAvailability(input: {
    resourceType: 'faculty' | 'room';
    facultyId: string | null;
    roomId: string | null;
    availableDate: string;
    startTime: string;
    endTime: string;
    notes: string | null;
  }): Promise<ResourceAvailabilityRecord> {
    const { data, error } = await this.client
      .from('resource_availability')
      .insert({
        resource_type: input.resourceType,
        faculty_id: input.facultyId,
        room_id: input.roomId,
        available_date: input.availableDate || getTodayISODate(),
        start_time: input.startTime,
        end_time: input.endTime,
        notes: input.notes,
        is_active: true,
      })
      .select('*, faculty(name), rooms(display_name)')
      .single();
    if (error) throw new Error(error.message);
    return {
      id: data.id,
      resourceType: data.resource_type,
      facultyId: data.faculty_id,
      roomId: data.room_id,
      resourceName: data.resource_type === 'faculty' ? data.faculty?.name ?? '' : data.rooms?.display_name ?? '',
      availableDate: data.available_date,
      startTime: hhmm(data.start_time),
      endTime: hhmm(data.end_time),
      isActive: data.is_active,
      notes: data.notes,
    };
  }

  async deleteAvailability(id: string): Promise<void> {
    const { error } = await this.client.from('resource_availability').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }

  private mapDisruption(d: any): DisruptionRecord {
    const payload = d.proposed_changes ?? {};
    const isArray = Array.isArray(payload);
    return {
      id: d.id,
      message: d.message,
      disruptionDate: d.disruption_date,
      resourceType: d.resource_type,
      resourceName: d.resource_name,
      additionalResources: Array.isArray(d.additional_resources) ? d.additional_resources : [],
      facultyId: d.faculty_id,
      roomId: d.room_id,
      unavailableFrom: d.unavailable_from ? hhmm(d.unavailable_from) : null,
      unavailableUntil: d.unavailable_until ? hhmm(d.unavailable_until) : null,
      reason: d.reason ?? '',
      parserSource: d.parser_source,
      requiresClarification: d.requires_clarification,
      clarificationQuestion: d.clarification_question,
      status: d.status,
      affectedCount: d.affected_count ?? 0,
      baseScheduleVersion: typeof d.base_schedule_version === 'number' ? d.base_schedule_version : undefined,
      proposedChanges: isArray ? payload : payload.changes ?? [],
      unresolvableLectures: isArray ? [] : payload.unresolvable ?? [],
      validationReport: isArray ? undefined : payload.validationReport,
      createdBy: d.created_by,
      createdAt: d.created_at,
      updatedAt: d.updated_at,
    };
  }

  async getDisruptions(): Promise<DisruptionRecord[]> {
    const { data, error } = await this.client
      .from('disruptions')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((d) => this.mapDisruption(d));
  }

  async getDisruptionById(id: string): Promise<DisruptionRecord | null> {
    const { data, error } = await this.client
      .from('disruptions')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? this.mapDisruption(data) : null;
  }

  async createDisruption(input: CreateDisruptionInput): Promise<DisruptionRecord> {
    const { data, error } = await this.client
      .from('disruptions')
      .insert({
        message: input.message,
        disruption_date: input.disruptionDate,
        resource_type: input.resourceType,
        resource_name: input.resourceName,
        additional_resources: input.additionalResources ?? [],
        faculty_id: input.facultyId,
        room_id: input.roomId,
        unavailable_from: input.unavailableFrom,
        unavailable_until: input.unavailableUntil,
        reason: input.reason,
        parser_source: input.parserSource,
        requires_clarification: input.requiresClarification,
        clarification_question: input.clarificationQuestion,
        status: input.status,
        affected_count: input.affectedCount,
        base_schedule_version: input.baseScheduleVersion ?? null,
        proposed_changes: {
          changes: input.proposedChanges,
          unresolvable: input.unresolvableLectures,
          validationReport: input.validationReport,
        },
        created_by: input.createdBy,
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return this.mapDisruption(data);
  }

  async updateDisruptionStatus(id: string, status: DisruptionRecord['status']): Promise<DisruptionRecord> {
    const { data, error } = await this.client
      .from('disruptions')
      .update({ status })
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return this.mapDisruption(data);
  }

  async applyRescheduleBatch(
    input: ApplyBatchInput
  ): Promise<{ batchId: string; appliedCount: number; scheduleVersion: number }> {
    const batchId = crypto.randomUUID();
    const { data, error } = await this.client.rpc('apply_reschedule_batch', {
      p_batch_id: batchId,
      p_disruption_id: input.disruptionId,
      p_disruption_message: input.disruptionMessage,
      p_performed_by: input.performedBy,
      p_changes: input.changes,
      p_notices: input.notices,
      p_expected_version: input.expectedScheduleVersion ?? null,
    });
    if (error) {
      if (error.message.includes('STALE_PROPOSAL')) {
        const match = error.message.match(/version (\d+).*version (\d+)/);
        throw new StaleProposalError(
          match ? Number(match[1]) : input.expectedScheduleVersion ?? 0,
          match ? Number(match[2]) : 0
        );
      }
      throw new Error(error.message);
    }
    return {
      batchId: data?.batchId ?? batchId,
      appliedCount: data?.appliedCount ?? input.changes.length,
      scheduleVersion: data?.scheduleVersion ?? (input.expectedScheduleVersion ?? 1) + 1,
    };
  }

  async undoLastBatch(
    performedBy: string
  ): Promise<{ batchId: string; revertedCount: number; disruptionMessage: string; scheduleVersion: number }> {
    const { data, error } = await this.client.rpc('undo_last_batch', {
      p_performed_by: performedBy,
    });
    if (error) throw new Error(error.message);
    return {
      batchId: data.batchId,
      revertedCount: data.revertedCount,
      disruptionMessage: data.disruptionMessage,
      scheduleVersion: data.scheduleVersion ?? 1,
    };
  }

  async getHistory(): Promise<HistoryRecord[]> {
    const { data, error } = await this.client
      .from('rescheduling_history')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((r: any) => ({
      id: r.id,
      batchId: r.batch_id,
      disruptionId: r.disruption_id,
      timetableId: r.timetable_id,
      disruptionMessage: r.disruption_message,
      className: r.class_name,
      subjectName: r.subject_name,
      originalAllocation: r.original_allocation,
      updatedAllocation: r.updated_allocation,
      changeReason: r.change_reason,
      isRepair: Boolean(r.is_repair),
      coordinatorAction: r.coordinator_action,
      status: r.status,
      performedBy: r.performed_by,
      revertedAt: r.reverted_at,
      createdAt: r.created_at,
    }));
  }

  async getNotifications(): Promise<NotificationRecord[]> {
    const { data, error } = await this.client
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((n: any) => ({
      id: n.id,
      disruptionId: n.disruption_id,
      timetableId: n.timetable_id,
      batchId: n.batch_id,
      className: n.class_name,
      subjectName: n.subject_name,
      noticeText: n.notice_text,
      originalDetails: n.original_details,
      updatedDetails: n.updated_details,
      scheduleTime: n.schedule_time,
      newFaculty: n.new_faculty,
      newRoom: n.new_room,
      status: n.status,
      sentAt: n.sent_at,
      createdAt: n.created_at,
    }));
  }

  async markNotificationSent(id: string): Promise<NotificationRecord> {
    const { data, error } = await this.client
      .from('notifications')
      .update({ status: 'sent', sent_at: new Date().toISOString() })
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return {
      id: data.id,
      disruptionId: data.disruption_id,
      timetableId: data.timetable_id,
      batchId: data.batch_id,
      className: data.class_name,
      subjectName: data.subject_name,
      noticeText: data.notice_text,
      originalDetails: data.original_details,
      updatedDetails: data.updated_details,
      scheduleTime: data.schedule_time,
      newFaculty: data.new_faculty,
      newRoom: data.new_room,
      status: data.status,
      sentAt: data.sent_at,
      createdAt: data.created_at,
    };
  }

  async resetDemoData(): Promise<void> {
    throw new Error('Demo reset is disabled in production Supabase mode. Use SQL seed scripts instead.');
  }
}

