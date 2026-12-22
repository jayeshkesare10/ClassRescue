import { Response } from 'express';
import { z } from 'zod';
import { parseDisruptionMessage } from '../ai/disruptionParser.js';
import { getRepository } from '../database/index.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { planReschedule } from '../scheduling/engine.js';
import { formatShortHourRange, formatTimeRange, getTodayISODate } from '../scheduling/timeUtils.js';
import { ActiveUnavailabilityBlock } from '../types/index.js';

const AnalyseSchema = z.object({
  message: z.string().trim().min(3, 'Please describe the disruption in a few words.').max(500),
});

export async function listDisruptions(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const repo = getRepository();
  const disruptions = await repo.getDisruptions();
  res.json({ disruptions });
}

export async function analyseDisruption(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { message } = AnalyseSchema.parse(req.body);
  const repo = getRepository();

  // Always load the LATEST saved timetable and active disruption blocks
  const [faculty, rooms, classes, timetable, availability, existingActiveBlocks] =
    await Promise.all([
      repo.getFaculty(),
      repo.getRooms(),
      repo.getClasses(),
      repo.getTimetable(),
      repo.getAvailability(),
      repo.getActiveUnavailabilityBlocks(),
    ]);

  // STEP 1–4: AI language understanding + DB cross-validation
  const parsed = await parseDisruptionMessage(message, faculty, rooms);

  if (parsed.requiresClarification) {
    const saved = await repo.createDisruption({
      message,
      disruptionDate: parsed.date || getTodayISODate(),
      resourceType: parsed.resourceType,
      resourceName: parsed.resourceName,
      facultyId: null,
      roomId: null,
      unavailableFrom: parsed.unavailableFrom,
      unavailableUntil: parsed.unavailableUntil,
      reason: parsed.reason,
      parserSource: parsed.parserSource,
      requiresClarification: true,
      clarificationQuestion: parsed.clarificationQuestion ?? 'Please provide more details about the disruption.',
      status: 'needs_clarification',
      affectedCount: 0,
      proposedChanges: [],
      unresolvableLectures: [],
      createdBy: req.user?.fullName ?? 'Coordinator',
    });

    res.json({
      disruption: saved,
      parsed,
      requiresClarification: true,
      clarificationQuestion: saved.clarificationQuestion,
      clarificationOptions: parsed.clarificationOptions ?? [],
    });
    return;
  }

  // Resolve exact DB entity ID
  let resourceId: string | null = null;
  let facultyId: string | null = null;
  let roomId: string | null = null;

  if (parsed.resourceType === 'faculty') {
    const f = faculty.find((x) => x.name.toLowerCase() === parsed.resourceName?.toLowerCase());
    if (!f) throw new HttpError(400, `Faculty member "${parsed.resourceName}" not found.`);
    resourceId = f.id;
    facultyId = f.id;
  } else if (parsed.resourceType === 'room') {
    const r = rooms.find((x) => x.displayName.toLowerCase() === parsed.resourceName?.toLowerCase());
    if (!r) throw new HttpError(400, `Room "${parsed.resourceName}" not found.`);
    resourceId = r.id;
    roomId = r.id;
  } else {
    throw new HttpError(400, 'Could not determine affected resource type.');
  }

  const newBlock: ActiveUnavailabilityBlock = {
    resourceType: parsed.resourceType,
    resourceId,
    resourceName: parsed.resourceName!,
    from: parsed.unavailableFrom!,
    until: parsed.unavailableUntil!,
    reason: parsed.reason,
  };

  // STEP 5–8: Deterministic scheduling engine + full-timetable validation
  const plan = planReschedule({
    currentTimetable: timetable,
    faculty,
    rooms,
    classes,
    availability,
    existingActiveBlocks,
    newBlock,
  });

  const status =
    plan.affectedLectures.length === 0
      ? 'proposed'
      : plan.proposedChanges.length === 0
        ? 'unresolvable'
        : 'proposed';

  const saved = await repo.createDisruption({
    message,
    disruptionDate: parsed.date || getTodayISODate(),
    resourceType: parsed.resourceType,
    resourceName: parsed.resourceName,
    facultyId,
    roomId,
    unavailableFrom: parsed.unavailableFrom,
    unavailableUntil: parsed.unavailableUntil,
    reason: parsed.reason,
    parserSource: parsed.parserSource,
    requiresClarification: false,
    clarificationQuestion: null,
    status,
    affectedCount: plan.affectedLectures.length,
    proposedChanges: plan.proposedChanges,
    unresolvableLectures: plan.unresolvableLectures,
    validationReport: plan.validationReport,
    createdBy: req.user?.fullName ?? 'Coordinator',
  });

  res.json({
    disruption: saved,
    parsed,
    requiresClarification: false,
    plan,
    currentTimetable: timetable,
  });
}

export async function confirmDisruption(req: AuthenticatedRequest, res: Response): Promise<void> {
  const id = String(req.params.id);
  const repo = getRepository();

  const disruption = await repo.getDisruptionById(id);
  if (!disruption) throw new HttpError(404, 'Disruption proposal not found.');
  if (disruption.status === 'applied') {
    throw new HttpError(409, 'This proposal has already been applied.');
  }
  if (disruption.status === 'rejected' || disruption.status === 'reverted') {
    throw new HttpError(409, `Cannot apply a disruption that is ${disruption.status}.`);
  }
  if (disruption.proposedChanges.length === 0) {
    throw new HttpError(400, 'There are no valid proposed changes to apply.');
  }

  const notices = disruption.proposedChanges.map((change) => ({
    timetableId: change.timetableId,
    className: change.className,
    subjectName: change.subjectName,
    noticeText: change.noticeText,
    originalDetails: `${change.className} | ${change.subjectName} | ${formatShortHourRange(change.original.startTime, change.original.endTime)} | ${change.original.facultyName} | ${change.original.roomName}`,
    updatedDetails: `${change.className} | ${change.subjectName} | ${formatShortHourRange(change.updated.startTime, change.updated.endTime)} | ${change.updated.facultyName} | ${change.updated.roomName}`,
    scheduleTime: formatTimeRange(change.updated.startTime, change.updated.endTime),
    newFaculty: change.updated.facultyName,
    newRoom: change.updated.roomName,
  }));

  const result = await repo.applyRescheduleBatch({
    disruptionId: disruption.id,
    disruptionMessage: disruption.message,
    performedBy: req.user?.fullName ?? 'Coordinator',
    changes: disruption.proposedChanges,
    notices,
  });

  const updatedTimetable = await repo.getTimetable();

  res.json({
    message: `Applied ${result.appliedCount} rescheduled lecture${result.appliedCount === 1 ? '' : 's'} and generated student notices.`,
    ...result,
    timetable: updatedTimetable,
  });
}

export async function rejectDisruption(req: AuthenticatedRequest, res: Response): Promise<void> {
  const id = String(req.params.id);
  const repo = getRepository();
  const disruption = await repo.getDisruptionById(id);
  if (!disruption) throw new HttpError(404, 'Disruption not found.');
  if (disruption.status === 'applied') {
    throw new HttpError(409, 'Applied disruptions cannot be rejected; use Undo Last Change instead.');
  }
  const updated = await repo.updateDisruptionStatus(id, 'rejected');
  res.json({ message: 'Proposal rejected. Timetable remains unchanged.', disruption: updated });
}
