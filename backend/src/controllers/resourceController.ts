import { Response } from 'express';
import { z } from 'zod';
import { getRepositoryForUser } from '../database/index.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { getTodayISODate, normalizeTime, parseTimeToMinutes } from '../scheduling/timeUtils.js';

const UpdateFacultyStatusSchema = z.object({
  status: z.enum(['active', 'on_leave', 'unavailable']),
});

const UpdateRoomStatusSchema = z.object({
  status: z.enum(['available', 'maintenance', 'unavailable']),
});

const AddAvailabilitySchema = z.object({
  resourceType: z.enum(['faculty', 'room']),
  facultyId: z.string().nullable().optional(),
  roomId: z.string().nullable().optional(),
  startTime: z.string().min(1),
  endTime: z.string().min(1),
  notes: z.string().max(200).nullable().optional(),
});

export async function getResources(req: AuthenticatedRequest, res: Response): Promise<void> {
  const repo = await getRepositoryForUser(req.user);
  const [faculty, rooms, classes, subjects, availability] = await Promise.all([
    repo.getFaculty(),
    repo.getRooms(),
    repo.getClasses(),
    repo.getSubjects(),
    repo.getAvailability(),
  ]);
  res.json({ faculty, rooms, classes, subjects, availability });
}

export async function updateFacultyStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { status } = UpdateFacultyStatusSchema.parse(req.body);
  const repo = await getRepositoryForUser(req.user);
  const updated = await repo.updateFacultyStatus(String(req.params.id), status);
  res.json({ faculty: updated });
}

export async function updateRoomStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { status } = UpdateRoomStatusSchema.parse(req.body);
  const repo = await getRepositoryForUser(req.user);
  const updated = await repo.updateRoomStatus(String(req.params.id), status);
  res.json({ room: updated });
}

export async function addAvailability(req: AuthenticatedRequest, res: Response): Promise<void> {
  const body = AddAvailabilitySchema.parse(req.body);
  const startTime = normalizeTime(body.startTime);
  const endTime = normalizeTime(body.endTime);

  if (parseTimeToMinutes(endTime) <= parseTimeToMinutes(startTime)) {
    throw new HttpError(400, 'End time must be after start time.');
  }

  if (body.resourceType === 'faculty' && !body.facultyId) {
    throw new HttpError(400, 'Faculty ID is required.');
  }
  if (body.resourceType === 'room' && !body.roomId) {
    throw new HttpError(400, 'Room ID is required.');
  }

  const repo = await getRepositoryForUser(req.user);
  const record = await repo.addAvailability({
    resourceType: body.resourceType,
    facultyId: body.resourceType === 'faculty' ? body.facultyId ?? null : null,
    roomId: body.resourceType === 'room' ? body.roomId ?? null : null,
    availableDate: getTodayISODate(),
    startTime,
    endTime,
    notes: body.notes ?? null,
  });
  res.status(201).json({ availability: record });
}

export async function deleteAvailability(req: AuthenticatedRequest, res: Response): Promise<void> {
  const repo = await getRepositoryForUser(req.user);
  await repo.deleteAvailability(String(req.params.id));
  res.json({ message: 'Availability slot removed.' });
}
