import { Response } from 'express';
import { getRepositoryForUser } from '../database/index.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { validateTimetable } from '../scheduling/validator.js';

export async function getTimetable(req: AuthenticatedRequest, res: Response): Promise<void> {
  const repo = await getRepositoryForUser(req.user);
  const date = typeof req.query.date === 'string' ? req.query.date : undefined;

  const [entries, faculty, rooms, availability, activeBlocks, scheduleVersion] = await Promise.all([
    repo.getTimetable(date),
    repo.getFaculty(),
    repo.getRooms(),
    repo.getAvailability(date),
    repo.getActiveUnavailabilityBlocks(date),
    repo.getScheduleVersion(date),
  ]);

  const validation = validateTimetable(entries, {
    faculty,
    rooms,
    availability,
    activeBlocks,
  });

  // Optional query filters
  const classFilter = typeof req.query.className === 'string' ? req.query.className.toLowerCase() : '';
  const facultyFilter = typeof req.query.faculty === 'string' ? req.query.faculty.toLowerCase() : '';
  const roomFilter = typeof req.query.room === 'string' ? req.query.room.toLowerCase() : '';
  const statusFilter = typeof req.query.status === 'string' ? req.query.status.toLowerCase() : '';
  const search = typeof req.query.search === 'string' ? req.query.search.toLowerCase() : '';

  const filtered = entries.filter((item) => {
    if (classFilter && item.className.toLowerCase() !== classFilter) return false;
    if (facultyFilter && item.facultyName.toLowerCase() !== facultyFilter) return false;
    if (roomFilter && item.roomName.toLowerCase() !== roomFilter) return false;
    if (statusFilter === 'rescheduled' && !item.isModified) return false;
    if (statusFilter === 'scheduled' && item.isModified) return false;
    if (statusFilter === 'affected' && item.status !== 'affected') return false;
    if (search) {
      const hay = `${item.className} ${item.subjectName} ${item.facultyName} ${item.roomName} ${item.startTime} ${item.endTime}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  res.json({
    entries: filtered,
    totalCount: entries.length,
    validation,
    scheduleVersion,
    dataMode: repo.mode,
  });
}
