import {
  ActiveUnavailabilityBlock,
  FacultyRecord,
  ResourceAvailabilityRecord,
  RoomRecord,
  TimetableEntry,
  ValidationIssue,
  ValidationReport,
} from '../types/index.js';
import { intervalContains, intervalsOverlap, formatShortHourRange } from './timeUtils.js';

export interface ValidationContext {
  faculty: FacultyRecord[];
  rooms: RoomRecord[];
  availability: ResourceAvailabilityRecord[];
  activeBlocks: ActiveUnavailabilityBlock[];
  /**
   * Optional baseline timetable used to distinguish untouched original slots
   * from newly assigned faculty/room/time slots that MUST be explicitly listed
   * in resource_availability.
   */
  baselineTimetable?: TimetableEntry[];
}

export function isFacultyAvailableInTable(
  facultyId: string,
  startTime: string,
  endTime: string,
  availability: ResourceAvailabilityRecord[]
): boolean {
  return availability.some(
    (slot) =>
      slot.isActive &&
      slot.resourceType === 'faculty' &&
      slot.facultyId === facultyId &&
      intervalContains(slot.startTime, slot.endTime, startTime, endTime)
  );
}

export function isRoomAvailableInTable(
  roomId: string,
  startTime: string,
  endTime: string,
  availability: ResourceAvailabilityRecord[]
): boolean {
  return availability.some(
    (slot) =>
      slot.isActive &&
      slot.resourceType === 'room' &&
      slot.roomId === roomId &&
      intervalContains(slot.startTime, slot.endTime, startTime, endTime)
  );
}

export function isBlockedByDisruption(
  resourceType: 'faculty' | 'room',
  resourceId: string,
  startTime: string,
  endTime: string,
  activeBlocks: ActiveUnavailabilityBlock[]
): ActiveUnavailabilityBlock | undefined {
  return activeBlocks.find(
    (block) =>
      block.resourceType === resourceType &&
      block.resourceId === resourceId &&
      intervalsOverlap(block.from, block.until, startTime, endTime)
  );
}

/**
 * Deterministic full-timetable validator.
 * Independently verifies faculty clashes, class clashes, room clashes,
 * room type compatibility, explicit resource availability, subject qualification,
 * and active disruption blocks.
 */
export function validateTimetable(
  timetable: TimetableEntry[],
  ctx: ValidationContext
): ValidationReport {
  const issues: ValidationIssue[] = [];
  const facultyMap = new Map(ctx.faculty.map((f) => [f.id, f]));
  const roomMap = new Map(ctx.rooms.map((r) => [r.id, r]));
  const baselineMap = new Map((ctx.baselineTimetable ?? []).map((t) => [t.id, t]));

  const activeEntries = timetable.filter((t) => t.status !== 'cancelled');

  // 1. Pairwise clash checks: faculty, class, room
  for (let i = 0; i < activeEntries.length; i++) {
    for (let j = i + 1; j < activeEntries.length; j++) {
      const a = activeEntries[i];
      const b = activeEntries[j];

      if (!intervalsOverlap(a.startTime, a.endTime, b.startTime, b.endTime)) {
        continue;
      }

      if (a.facultyId === b.facultyId) {
        issues.push({
          type: 'faculty_clash',
          severity: 'error',
          timetableIds: [a.id, b.id],
          message: `Faculty clash: ${a.facultyName} is assigned to both ${a.className} ${a.subjectName} (${formatShortHourRange(a.startTime, a.endTime)}) and ${b.className} ${b.subjectName} (${formatShortHourRange(b.startTime, b.endTime)}).`,
        });
      }

      if (a.classId === b.classId) {
        issues.push({
          type: 'class_clash',
          severity: 'error',
          timetableIds: [a.id, b.id],
          message: `Class clash: ${a.className} has overlapping lectures ${a.subjectName} (${formatShortHourRange(a.startTime, a.endTime)}) and ${b.subjectName} (${formatShortHourRange(b.startTime, b.endTime)}).`,
        });
      }

      if (a.roomId === b.roomId) {
        issues.push({
          type: 'room_clash',
          severity: 'error',
          timetableIds: [a.id, b.id],
          message: `Room clash: ${a.roomName} is double-booked by ${a.className} ${a.subjectName} (${formatShortHourRange(a.startTime, a.endTime)}) and ${b.className} ${b.subjectName} (${formatShortHourRange(b.startTime, b.endTime)}).`,
        });
      }
    }
  }

  // 2. Per-lecture constraint checks
  for (const entry of activeEntries) {
    const room = roomMap.get(entry.roomId);
    const faculty = facultyMap.get(entry.facultyId);
    const base = baselineMap.get(entry.id);

    // Room type compatibility (mandatory for all lectures, especially labs)
    if (room && entry.requiredRoomType !== 'classroom' && room.roomType !== entry.requiredRoomType) {
      issues.push({
        type: 'room_type_mismatch',
        severity: 'error',
        timetableIds: [entry.id],
        message: `Room type mismatch: ${entry.subjectName} requires a ${entry.requiredRoomType.replace('_', ' ')}, but ${room.displayName} is a ${room.roomType.replace('_', ' ')}.`,
      });
    }

    // Active disruption block checks
    const facultyBlock = isBlockedByDisruption(
      'faculty',
      entry.facultyId,
      entry.startTime,
      entry.endTime,
      ctx.activeBlocks
    );
    if (facultyBlock) {
      issues.push({
        type: 'disruption_violation',
        severity: 'error',
        timetableIds: [entry.id],
        message: `Disruption conflict: ${entry.facultyName} is unavailable from ${formatShortHourRange(facultyBlock.from, facultyBlock.until)} (${facultyBlock.reason}).`,
      });
    }

    const roomBlock = isBlockedByDisruption(
      'room',
      entry.roomId,
      entry.startTime,
      entry.endTime,
      ctx.activeBlocks
    );
    if (roomBlock) {
      issues.push({
        type: 'disruption_violation',
        severity: 'error',
        timetableIds: [entry.id],
        message: `Disruption conflict: ${entry.roomName} is unavailable from ${formatShortHourRange(roomBlock.from, roomBlock.until)} (${roomBlock.reason}).`,
      });
    }

    // For modified assignments, enforce explicit resource_availability & qualification
    if (base) {
      const timeChanged =
        base.startTime !== entry.startTime || base.endTime !== entry.endTime;
      const facultyChanged = base.facultyId !== entry.facultyId;
      const roomChanged = base.roomId !== entry.roomId;

      if (facultyChanged && faculty && faculty.qualifiedSubjects.length > 0) {
        if (!faculty.qualifiedSubjects.includes(entry.subjectName)) {
          issues.push({
            type: 'subject_qualification',
            severity: 'error',
            timetableIds: [entry.id],
            message: `Qualification mismatch: ${faculty.name} is not listed as qualified to teach ${entry.subjectName}.`,
          });
        }
      }

      if ((facultyChanged || timeChanged) && !isFacultyAvailableInTable(entry.facultyId, entry.startTime, entry.endTime, ctx.availability)) {
        // Allow keeping the exact same faculty inside the exact same original time slot
        const keepsFacultyAndTime = !facultyChanged && !timeChanged;
        if (!keepsFacultyAndTime) {
          issues.push({
            type: 'availability_violation',
            severity: 'error',
            timetableIds: [entry.id],
            message: `Availability violation: ${entry.facultyName} is not explicitly listed as available during ${formatShortHourRange(entry.startTime, entry.endTime)}.`,
          });
        }
      }

      if ((roomChanged || timeChanged) && !isRoomAvailableInTable(entry.roomId, entry.startTime, entry.endTime, ctx.availability)) {
        const keepsRoomAndTime = !roomChanged && !timeChanged;
        if (!keepsRoomAndTime) {
          issues.push({
            type: 'availability_violation',
            severity: 'error',
            timetableIds: [entry.id],
            message: `Availability violation: ${entry.roomName} is not explicitly listed as available during ${formatShortHourRange(entry.startTime, entry.endTime)}.`,
          });
        }
      }
    }
  }

  return {
    isValid: issues.length === 0,
    checkedLectures: activeEntries.length,
    issues,
    summary:
      issues.length === 0
        ? `All ${activeEntries.length} lectures verified: zero faculty, class, or room clashes; all room types and availabilities satisfied.`
        : `Validation detected ${issues.length} scheduling conflict${issues.length === 1 ? '' : 's'}.`,
  };
}
