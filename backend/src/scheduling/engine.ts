import {
  ActiveUnavailabilityBlock,
  AllocationSnapshot,
  ClassRecord,
  FacultyRecord,
  ProposedChange,
  ResourceAvailabilityRecord,
  RoomRecord,
  SchedulePlanResult,
  TimetableEntry,
  UnresolvableLecture,
} from '../types/index.js';
import {
  formatShortHourRange,
  formatTimeRange,
  intervalsOverlap,
  minutesToHHMM,
  parseTimeToMinutes,
} from './timeUtils.js';
import {
  isBlockedByDisruption,
  isFacultyAvailableInTable,
  isRoomAvailableInTable,
  validateTimetable,
} from './validator.js';

export interface PlanningInput {
  currentTimetable: TimetableEntry[];
  faculty: FacultyRecord[];
  rooms: RoomRecord[];
  classes: ClassRecord[];
  availability: ResourceAvailabilityRecord[];
  /** Previously confirmed active disruptions that must continue to be respected */
  existingActiveBlocks: ActiveUnavailabilityBlock[];
  /** Single new disruption block being analysed (convenience alias) */
  newBlock?: ActiveUnavailabilityBlock;
  /** Multiple new disruption blocks from a single message (e.g. "Lab 1 and Lab 2 down") */
  newBlocks?: ActiveUnavailabilityBlock[];
}

interface CandidateOption {
  startTime: string;
  endTime: string;
  faculty: FacultyRecord;
  room: RoomRecord;
  score: number; // Lower is better
  changedFields: Array<'time' | 'faculty' | 'room'>;
  reason: string;
  subjectExpertiseVerified: boolean;
}

function buildSnapshot(entry: TimetableEntry): AllocationSnapshot {
  return {
    startTime: entry.startTime,
    endTime: entry.endTime,
    facultyId: entry.facultyId,
    facultyName: entry.facultyName,
    roomId: entry.roomId,
    roomName: entry.roomName,
  };
}

export function generateStudentNotice(
  className: string,
  subjectName: string,
  original: AllocationSnapshot,
  updated: AllocationSnapshot
): string {
  const timeChanged =
    original.startTime !== updated.startTime || original.endTime !== updated.endTime;
  const facultyChanged = original.facultyId !== updated.facultyId;
  const roomChanged = original.roomId !== updated.roomId;

  const origTime = formatTimeRange(original.startTime, original.endTime).replace(' – ', ' to ');
  const newTime = formatTimeRange(updated.startTime, updated.endTime).replace(' – ', ' to ');

  if (timeChanged && facultyChanged && roomChanged) {
    return `Notice: ${className} ${subjectName} lecture originally scheduled from ${origTime} (${original.facultyName}, ${original.roomName}) has been rescheduled to ${newTime} and will be conducted by ${updated.facultyName} in ${updated.roomName}. Please follow the updated timetable.`;
  }
  if (timeChanged && roomChanged) {
    return `Notice: ${className} ${subjectName} lecture originally scheduled from ${origTime} in ${original.roomName} has been rescheduled to ${newTime} with ${updated.facultyName} in ${updated.roomName}. Please follow the updated timetable.`;
  }
  if (timeChanged && facultyChanged) {
    return `Notice: ${className} ${subjectName} lecture originally scheduled from ${origTime} has been moved to ${newTime} and will now be conducted by ${updated.facultyName} in ${updated.roomName}. Please follow the updated timetable.`;
  }
  if (timeChanged) {
    return `Notice: ${className} ${subjectName} lecture originally scheduled from ${origTime} has been rescheduled to ${newTime} in ${updated.roomName} with ${updated.facultyName}. Please follow the updated timetable.`;
  }
  if (facultyChanged && roomChanged) {
    return `Notice: ${className} ${subjectName} lecture scheduled from ${origTime} will now be conducted by ${updated.facultyName} in ${updated.roomName}. Please follow the updated timetable.`;
  }
  if (facultyChanged) {
    return `Notice: ${className} ${subjectName} lecture scheduled from ${origTime} will now be conducted by ${updated.facultyName} in ${updated.roomName}. Please follow the updated timetable.`;
  }
  return `Notice: ${className} ${subjectName} lecture scheduled from ${origTime} will now be held in ${updated.roomName} with ${updated.facultyName}. Please follow the updated timetable.`;
}

function collectCandidateTimeSlots(
  lecture: TimetableEntry,
  availability: ResourceAvailabilityRecord[]
): Array<{ startTime: string; endTime: string }> {
  const duration = parseTimeToMinutes(lecture.endTime) - parseTimeToMinutes(lecture.startTime);
  const slotMap = new Map<string, { startTime: string; endTime: string }>();

  const add = (s: string, e: string) => {
    const key = `${s}-${e}`;
    if (!slotMap.has(key)) slotMap.set(key, { startTime: s, endTime: e });
  };

  // Always consider the original slot first
  add(lecture.startTime, lecture.endTime);

  // Add standard hourly slices across the academic morning window (10:00–13:00)
  // plus slices derived from explicit availability records
  const minStart = 10 * 60;
  const maxEnd = 13 * 60;
  for (let start = minStart; start + duration <= maxEnd; start += 60) {
    add(minutesToHHMM(start), minutesToHHMM(start + duration));
  }

  for (const avail of availability) {
    if (!avail.isActive) continue;
    const s = parseTimeToMinutes(avail.startTime);
    const e = parseTimeToMinutes(avail.endTime);
    for (let cursor = s; cursor + duration <= e; cursor += 60) {
      add(minutesToHHMM(cursor), minutesToHHMM(cursor + duration));
    }
  }

  // Sort keeping original slot first, then chronologically
  return [...slotMap.values()].sort((a, b) => {
    const aIsOrig = a.startTime === lecture.startTime && a.endTime === lecture.endTime ? 0 : 1;
    const bIsOrig = b.startTime === lecture.startTime && b.endTime === lecture.endTime ? 0 : 1;
    if (aIsOrig !== bIsOrig) return aIsOrig - bIsOrig;
    return parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime);
  });
}

function buildReason(
  lecture: TimetableEntry,
  optionFaculty: FacultyRecord,
  optionRoom: RoomRecord,
  startTime: string,
  endTime: string,
  changedFields: Array<'time' | 'faculty' | 'room'>,
  isRepair: boolean,
  subjectExpertiseVerified: boolean
): string {
  const parts: string[] = [];
  const slotLabel = formatShortHourRange(startTime, endTime);

  if (isRepair) {
    parts.push('Repairs an earlier rescheduled allocation impacted by the new disruption.');
  }

  if (changedFields.includes('faculty')) {
    if (subjectExpertiseVerified) {
      parts.push(
        `${optionFaculty.name} is qualified for ${lecture.subjectName} and listed free during ${slotLabel} with no clash.`
      );
    } else {
      parts.push(
        `${optionFaculty.name} is listed free during ${slotLabel} with no clash (subject expertise not verified).`
      );
    }
  }
  if (changedFields.includes('room')) {
    if (lecture.isLab || lecture.requiredRoomType !== 'classroom') {
      parts.push(
        `${optionRoom.displayName} is a compatible ${optionRoom.roomType.replace('_', ' ')} listed free during ${slotLabel}.`
      );
    } else {
      parts.push(`${optionRoom.displayName} is listed free during ${slotLabel} with no clash.`);
    }
  } else {
    parts.push(`${optionRoom.displayName} remains available with no conflicting lecture during ${slotLabel}.`);
  }
  if (changedFields.includes('time')) {
    parts.push(
      `Moved from ${formatShortHourRange(lecture.startTime, lecture.endTime)} to ${slotLabel} to satisfy resource availability without class, faculty, or room clashes.`
    );
  }

  return parts.join(' ');
}

function generateValidCandidatesForLecture(
  lecture: TimetableEntry,
  fixedSchedule: TimetableEntry[],
  input: PlanningInput,
  allBlocks: ActiveUnavailabilityBlock[]
): { candidates: CandidateOption[]; blockedDetails: string[] } {
  const candidates: CandidateOption[] = [];
  const blockedReasons = new Set<string>();
  const timeSlots = collectCandidateTimeSlots(lecture, input.availability);
  const targetClass = input.classes.find((c) => c.id === lecture.classId);

  for (const slot of timeSlots) {
    const timeChanged = slot.startTime !== lecture.startTime || slot.endTime !== lecture.endTime;

    // 1. Class clash check against all fixed (already assigned / unaffected) lectures
    const classClash = fixedSchedule.find(
      (other) =>
        other.id !== lecture.id &&
        other.status !== 'cancelled' &&
        other.classId === lecture.classId &&
        intervalsOverlap(other.startTime, other.endTime, slot.startTime, slot.endTime)
    );
    if (classClash) {
      blockedReasons.add(
        `Class ${lecture.className} already has ${classClash.subjectName} during ${formatShortHourRange(slot.startTime, slot.endTime)}.`
      );
      continue;
    }

    for (const faculty of input.faculty) {
      const facultyChanged = faculty.id !== lecture.facultyId;

      // Qualification rule: only enforce if qualification data exists for this faculty member.
      // Never invent qualifications; mark replacements as unverified when empty.
      const hasQualificationData = faculty.qualifiedSubjects.length > 0;
      const subjectExpertiseVerified = hasQualificationData
        ? faculty.qualifiedSubjects.includes(lecture.subjectName)
        : !facultyChanged;
      if (facultyChanged && hasQualificationData && !faculty.qualifiedSubjects.includes(lecture.subjectName)) {
        continue;
      }

      // Disruption block check for faculty
      const facultyBlock = isBlockedByDisruption(
        'faculty',
        faculty.id,
        slot.startTime,
        slot.endTime,
        allBlocks
      );
      if (facultyBlock) {
        if (!facultyChanged) {
          blockedReasons.add(
            `${faculty.name} is unavailable during ${formatShortHourRange(slot.startTime, slot.endTime)} (${facultyBlock.reason}).`
          );
        }
        continue;
      }

      // Availability rule: any new faculty or moved time slot must be explicitly listed in resource_availability
      if ((facultyChanged || timeChanged) && !isFacultyAvailableInTable(faculty.id, slot.startTime, slot.endTime, input.availability)) {
        if (!facultyChanged) {
          blockedReasons.add(
            `${faculty.name} is not listed as available during ${formatShortHourRange(slot.startTime, slot.endTime)}.`
          );
        }
        continue;
      }

      // Faculty clash check
      const facultyClash = fixedSchedule.find(
        (other) =>
          other.id !== lecture.id &&
          other.status !== 'cancelled' &&
          other.facultyId === faculty.id &&
          intervalsOverlap(other.startTime, other.endTime, slot.startTime, slot.endTime)
      );
      if (facultyClash) {
        continue;
      }

      for (const room of input.rooms) {
        const roomChanged = room.id !== lecture.roomId;

        // Room type check: a lab lecture MUST stay in a matching lab
        if (lecture.requiredRoomType !== 'classroom' && room.roomType !== lecture.requiredRoomType) {
          continue;
        }
        // Conversely, prefer classrooms for theory lectures unless unavoidable
        if (lecture.requiredRoomType === 'classroom' && room.roomType !== 'classroom') {
          continue;
        }

        // Disruption block check for room
        const roomBlock = isBlockedByDisruption(
          'room',
          room.id,
          slot.startTime,
          slot.endTime,
          allBlocks
        );
        if (roomBlock) {
          if (!roomChanged) {
            blockedReasons.add(
              `${room.displayName} is unavailable during ${formatShortHourRange(slot.startTime, slot.endTime)} (${roomBlock.reason}).`
            );
          }
          continue;
        }

        // Availability rule: any new room or moved time slot must be explicitly listed in resource_availability
        if ((roomChanged || timeChanged) && !isRoomAvailableInTable(room.id, slot.startTime, slot.endTime, input.availability)) {
          if (room.roomType === lecture.requiredRoomType && roomChanged) {
            blockedReasons.add(
              `${room.displayName} is not listed as available during ${formatShortHourRange(slot.startTime, slot.endTime)}.`
            );
          }
          continue;
        }

        // Room clash check
        const roomClash = fixedSchedule.find(
          (other) =>
            other.id !== lecture.id &&
            other.status !== 'cancelled' &&
            other.roomId === room.id &&
            intervalsOverlap(other.startTime, other.endTime, slot.startTime, slot.endTime)
        );
        if (roomClash) {
          if (roomChanged) {
            blockedReasons.add(
              `${room.displayName} is already occupied during ${formatShortHourRange(slot.startTime, slot.endTime)}.`
            );
          }
          continue;
        }

        const changedFields: Array<'time' | 'faculty' | 'room'> = [];
        if (timeChanged) changedFields.push('time');
        if (facultyChanged) changedFields.push('faculty');
        if (roomChanged) changedFields.push('room');

        // Priority scoring (lower is better):
        // 1. Keep original time (+10000 penalty if moved)
        // 2. Keep original room (+200 penalty if changed)
        // 3. Keep original faculty (+100 penalty if changed)
        // 4. Fewest changes (+10 per changed field)
        // 5. Capacity fit (small penalty if room smaller than class)
        let score = 0;
        if (timeChanged) score += 10000 + Math.abs(parseTimeToMinutes(slot.startTime) - parseTimeToMinutes(lecture.startTime)) / 10;
        if (roomChanged) score += 200;
        if (facultyChanged) score += 100;
        score += changedFields.length * 10;
        if (targetClass && lecture.requiredRoomType === 'classroom' && room.capacity < targetClass.studentCount) {
          score += 5;
        }

        const reason = buildReason(
          lecture,
          faculty,
          room,
          slot.startTime,
          slot.endTime,
          changedFields,
          lecture.isModified,
          subjectExpertiseVerified
        );

        candidates.push({
          startTime: slot.startTime,
          endTime: slot.endTime,
          faculty,
          room,
          score,
          changedFields,
          reason,
          subjectExpertiseVerified,
        });
      }
    }
  }

  // Deterministic ordering
  candidates.sort((a, b) => {
    if (a.score !== b.score) return a.score - b.score;
    if (a.startTime !== b.startTime) return parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime);
    if (a.faculty.name !== b.faculty.name) return a.faculty.name.localeCompare(b.faculty.name);
    return a.room.displayName.localeCompare(b.room.displayName);
  });

  if (candidates.length === 0 && blockedReasons.size === 0) {
    if (lecture.requiredRoomType !== 'classroom') {
      blockedReasons.add(
        `No compatible ${lecture.requiredRoomType.replace('_', ' ')} is available during any free slot for class ${lecture.className}.`
      );
    } else {
      blockedReasons.add(
        `No qualified faculty and compatible classroom are simultaneously available for ${lecture.className} ${lecture.subjectName}.`
      );
    }
  }

  return {
    candidates,
    blockedDetails: [...blockedReasons].slice(0, 6),
  };
}

/**
 * Deterministic scheduling solver using backtracking search to jointly
 * optimize all lectures impacted by a disruption while respecting all
 * previously applied disruptions and timetable entries.
 */
export function planReschedule(input: PlanningInput): SchedulePlanResult {
  const incomingBlocks: ActiveUnavailabilityBlock[] =
    input.newBlocks && input.newBlocks.length > 0
      ? input.newBlocks
      : input.newBlock
        ? [input.newBlock]
        : [];

  const allBlocks: ActiveUnavailabilityBlock[] = [
    ...input.existingActiveBlocks,
    ...incomingBlocks,
  ];

  // Identify lectures impacted by the new disruption block(s) OR already invalidated against allBlocks
  const affectedLectures = input.currentTimetable
    .filter((entry) => {
      if (entry.status === 'cancelled') return false;
      return allBlocks.some((block) => {
        if (block.resourceType === 'faculty') {
          return (
            entry.facultyId === block.resourceId &&
            intervalsOverlap(entry.startTime, entry.endTime, block.from, block.until)
          );
        }
        return (
          entry.roomId === block.resourceId &&
          intervalsOverlap(entry.startTime, entry.endTime, block.from, block.until)
        );
      });
    })
    .sort((a, b) => {
      // Solve harder constraints (labs first, then chronological) first
      if (a.isLab !== b.isLab) return a.isLab ? -1 : 1;
      const timeDiff = parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime);
      if (timeDiff !== 0) return timeDiff;
      return a.className.localeCompare(b.className);
    });

  if (affectedLectures.length === 0) {
    const validationReport = validateTimetable(input.currentTimetable, {
      faculty: input.faculty,
      rooms: input.rooms,
      availability: input.availability,
      activeBlocks: allBlocks,
      baselineTimetable: input.currentTimetable,
    });

    const summaryTarget =
      incomingBlocks.length === 1
        ? `${incomingBlocks[0].resourceName}'s unavailability during ${formatTimeRange(incomingBlocks[0].from, incomingBlocks[0].until)}`
        : incomingBlocks.map((b) => `${b.resourceName} (${formatTimeRange(b.from, b.until)})`).join(', ');

    return {
      affectedLectures: [],
      proposedChanges: [],
      unresolvableLectures: [],
      proposedTimetable: input.currentTimetable.map((t) => ({ ...t })),
      validationReport,
      hasFullSolution: true,
      hasPartialSolution: false,
      summary: `No scheduled lectures are affected by ${summaryTarget}.`,
    };
  }

  const affectedIds = new Set(affectedLectures.map((l) => l.id));
  const unaffectedLectures = input.currentTimetable.filter((l) => !affectedIds.has(l.id));

  // Best solution tracked across backtracking search (maximize resolved count, minimize total score)
  let bestResolvedCount = -1;
  let bestScore = Infinity;
  let bestAssignments = new Map<string, CandidateOption>();
  let bestBlocked = new Map<string, string[]>();

  const currentAssignments = new Map<string, CandidateOption>();
  const currentBlocked = new Map<string, string[]>();
  let searchNodes = 0;
  const MAX_SEARCH_NODES = 1500;

  function materialize(assignments: Map<string, CandidateOption>): TimetableEntry[] {
    return input.currentTimetable.map((entry) => {
      const choice = assignments.get(entry.id);
      if (!choice) return { ...entry };
      return {
        ...entry,
        startTime: choice.startTime,
        endTime: choice.endTime,
        facultyId: choice.faculty.id,
        facultyName: choice.faculty.name,
        roomId: choice.room.id,
        roomName: choice.room.displayName,
        roomType: choice.room.roomType,
        status: 'rescheduled',
        isModified: true,
      };
    });
  }

  function backtrack(index: number, accumulatedScore: number) {
    if (searchNodes++ > MAX_SEARCH_NODES) return;

    if (index === affectedLectures.length) {
      const resolvedCount = currentAssignments.size;
      if (
        resolvedCount > bestResolvedCount ||
        (resolvedCount === bestResolvedCount && accumulatedScore < bestScore)
      ) {
        bestResolvedCount = resolvedCount;
        bestScore = accumulatedScore;
        bestAssignments = new Map(currentAssignments);
        bestBlocked = new Map(currentBlocked);
      }
      return;
    }

    // Pruning: even resolving all remaining can't beat bestResolvedCount
    const remaining = affectedLectures.length - index;
    if (currentAssignments.size + remaining < bestResolvedCount) return;

    const lecture = affectedLectures[index];
    // Build fixed schedule from unaffected + already chosen assignments
    const fixedSchedule: TimetableEntry[] = [...unaffectedLectures];
    for (const prev of affectedLectures.slice(0, index)) {
      const choice = currentAssignments.get(prev.id);
      if (choice) {
        fixedSchedule.push({
          ...prev,
          startTime: choice.startTime,
          endTime: choice.endTime,
          facultyId: choice.faculty.id,
          facultyName: choice.faculty.name,
          roomId: choice.room.id,
          roomName: choice.room.displayName,
          roomType: choice.room.roomType,
        });
      }
    }

    const { candidates, blockedDetails } = generateValidCandidatesForLecture(
      lecture,
      fixedSchedule,
      input,
      allBlocks
    );

    if (candidates.length === 0) {
      currentBlocked.set(lecture.id, blockedDetails);
      backtrack(index + 1, accumulatedScore);
      currentBlocked.delete(lecture.id);
      return;
    }

    // Evaluate top candidates first for optimality
    const maxBranch = Math.min(candidates.length, 6);
    for (let i = 0; i < maxBranch; i++) {
      const cand = candidates[i];
      currentAssignments.set(lecture.id, cand);
      backtrack(index + 1, accumulatedScore + cand.score);
      currentAssignments.delete(lecture.id);

      // Fast path: if we already found a zero-penalty full solution, keep it
      if (bestResolvedCount === affectedLectures.length && bestScore === 0) {
        return;
      }
    }

    // Also allow leaving unresolved ONLY if no full solution exists yet
    if (bestResolvedCount < affectedLectures.length) {
      currentBlocked.set(lecture.id, blockedDetails);
      backtrack(index + 1, accumulatedScore);
      currentBlocked.delete(lecture.id);
    }
  }

  backtrack(0, 0);

  const proposedChanges: ProposedChange[] = [];
  const unresolvableLectures: UnresolvableLecture[] = [];

  for (const lecture of affectedLectures) {
    const choice = bestAssignments.get(lecture.id);
    if (choice) {
      const original = buildSnapshot(lecture);
      const updated: AllocationSnapshot = {
        startTime: choice.startTime,
        endTime: choice.endTime,
        facultyId: choice.faculty.id,
        facultyName: choice.faculty.name,
        roomId: choice.room.id,
        roomName: choice.room.displayName,
      };
      const noticeText = generateStudentNotice(
        lecture.className,
        lecture.subjectName,
        original,
        updated
      );
      proposedChanges.push({
        timetableId: lecture.id,
        className: lecture.className,
        subjectName: lecture.subjectName,
        isLab: lecture.isLab,
        requiredRoomType: lecture.requiredRoomType,
        original,
        updated,
        reason: choice.reason,
        changedFields: choice.changedFields,
        isRepair: lecture.isModified,
        subjectExpertiseVerified: choice.subjectExpertiseVerified,
        validationChecks: {
          noFacultyClash: true,
          noClassClash: true,
          noRoomClash: true,
          roomTypeValid: true,
          availabilityValid: true,
          subjectQualified: true,
          subjectExpertiseVerified: choice.subjectExpertiseVerified,
        },
        noticeText,
      });
    } else {
      const details = bestBlocked.get(lecture.id) ?? [
        `No conflict-free alternative slot, faculty, or room satisfies all constraints.`,
      ];
      unresolvableLectures.push({
        timetableId: lecture.id,
        className: lecture.className,
        subjectName: lecture.subjectName,
        startTime: lecture.startTime,
        endTime: lecture.endTime,
        facultyName: lecture.facultyName,
        roomName: lecture.roomName,
        isLab: lecture.isLab,
        reason: `Unable to find a valid clash-free replacement for ${lecture.className} ${lecture.subjectName} (${formatShortHourRange(lecture.startTime, lecture.endTime)}).`,
        blockedDetails: details,
      });
    }
  }

  const proposedTimetable = materialize(bestAssignments);
  // Run independent full-timetable validation pass
  const validationReport = validateTimetable(proposedTimetable, {
    faculty: input.faculty,
    rooms: input.rooms,
    availability: input.availability,
    activeBlocks: allBlocks,
    baselineTimetable: input.currentTimetable,
  });

  const hasFullSolution =
    proposedChanges.length === affectedLectures.length && unresolvableLectures.length === 0;
  const hasPartialSolution =
    proposedChanges.length > 0 && unresolvableLectures.length > 0;

  let summary: string;
  if (hasFullSolution) {
    summary = `Found a validated clash-free solution for all ${proposedChanges.length} affected lecture${proposedChanges.length === 1 ? '' : 's'}.`;
  } else if (hasPartialSolution) {
    summary = `Found valid replacements for ${proposedChanges.length} of ${affectedLectures.length} affected lectures. ${unresolvableLectures.length} lecture could not be moved without violating constraints.`;
  } else {
    summary = `No valid replacement exists for the ${affectedLectures.length} affected lecture${affectedLectures.length === 1 ? '' : 's'} under current faculty, room, and availability constraints.`;
  }

  return {
    affectedLectures,
    proposedChanges,
    unresolvableLectures,
    proposedTimetable,
    validationReport,
    hasFullSolution,
    hasPartialSolution,
    summary,
  };
}
