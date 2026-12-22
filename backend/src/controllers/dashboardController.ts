import { Response } from 'express';
import { getRepositoryForUser } from '../database/index.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { validateTimetable } from '../scheduling/validator.js';

export async function getDashboardOverview(req: AuthenticatedRequest, res: Response): Promise<void> {
  const repo = await getRepositoryForUser(req.user);
  const [timetable, faculty, rooms, availability, disruptions, history, notifications, activeBlocks, scheduleVersion] =
    await Promise.all([
      repo.getTimetable(),
      repo.getFaculty(),
      repo.getRooms(),
      repo.getAvailability(),
      repo.getDisruptions(),
      repo.getHistory(),
      repo.getNotifications(),
      repo.getActiveUnavailabilityBlocks(),
      repo.getScheduleVersion(),
    ]);

  const activeDisruptions = disruptions.filter((d) => d.status === 'applied');
  const rescheduledLectures = timetable.filter((t) => t.isModified);
  const availableRooms = rooms.filter((r) => r.status === 'available');
  const activeFaculty = faculty.filter((f) => f.status === 'active');
  const validation = validateTimetable(timetable, {
    faculty,
    rooms,
    availability,
    activeBlocks,
  });

  res.json({
    stats: {
      totalLecturesToday: timetable.length,
      totalFaculty: faculty.length,
      activeFacultyCount: activeFaculty.length,
      availableClassrooms: availableRooms.length,
      totalRooms: rooms.length,
      activeDisruptions: activeDisruptions.length,
      rescheduledLectures: rescheduledLectures.length,
      pendingNotices: notifications.filter((n) => n.status === 'draft').length,
      scheduleVersion,
    },
    validation,
    timetable,
    recentDisruptions: disruptions.slice(0, 5),
    recentHistory: history.slice(0, 5),
    availabilitySummary: {
      faculty: faculty.map((f) => ({
        id: f.id,
        name: f.name,
        status: f.status,
        freeSlots: availability.filter((a) => a.facultyId === f.id).length,
      })),
      rooms: rooms.map((r) => ({
        id: r.id,
        name: r.displayName,
        type: r.roomType,
        status: r.status,
        freeSlots: availability.filter((a) => a.roomId === r.id).length,
      })),
    },
    meta: {
      dataMode: repo.mode,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      aiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-3.8-flash',
      scheduleVersion,
    },
  });
}
