import { Router } from 'express';
import { createDemoSession, getCurrentUser } from '../controllers/authController.js';
import { getDashboardOverview } from '../controllers/dashboardController.js';
import {
  analyseDisruption,
  confirmDisruption,
  listDisruptions,
  rejectDisruption,
} from '../controllers/disruptionController.js';
import { getHistory, resetDemoData, undoLastChange } from '../controllers/historyController.js';
import {
  getNotifications,
  markNotificationSent,
} from '../controllers/notificationController.js';
import {
  addAvailability,
  deleteAvailability,
  getResources,
  updateFacultyStatus,
  updateRoomStatus,
} from '../controllers/resourceController.js';
import { getTimetable } from '../controllers/timetableController.js';
import { getRepository } from '../database/index.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();

// Public health check (used by Render & monitoring)
router.get('/health', (_req, res) => {
  let dataMode = 'initializing';
  try {
    dataMode = getRepository().mode;
  } catch {
    dataMode = 'initializing';
  }
  res.json({
    status: 'ok',
    service: 'ClassRescue API',
    dataMode,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    timestamp: new Date().toISOString(),
  });
});

// Public demo login endpoint for judges (returns signed session token)
router.post('/auth/demo-session', asyncHandler(createDemoSession));

// Protected API endpoints
router.get('/auth/me', requireAuth, asyncHandler(getCurrentUser));
router.get('/dashboard', requireAuth, asyncHandler(getDashboardOverview));
router.get('/timetable', requireAuth, asyncHandler(getTimetable));

// Disruption AI Centre
router.get('/disruptions', requireAuth, asyncHandler(listDisruptions));
router.post('/disruptions/analyse', requireAuth, asyncHandler(analyseDisruption));
router.post('/disruptions/:id/confirm', requireAuth, asyncHandler(confirmDisruption));
router.post('/disruptions/:id/reject', requireAuth, asyncHandler(rejectDisruption));

// History & Undo
router.get('/history', requireAuth, asyncHandler(getHistory));
router.post('/history/undo', requireAuth, asyncHandler(undoLastChange));
router.post('/demo/reset', requireAuth, asyncHandler(resetDemoData));

// Student Notifications
router.get('/notifications', requireAuth, asyncHandler(getNotifications));
router.patch('/notifications/:id/sent', requireAuth, asyncHandler(markNotificationSent));

// Faculty & Rooms Management
router.get('/resources', requireAuth, asyncHandler(getResources));
router.patch('/faculty/:id/status', requireAuth, asyncHandler(updateFacultyStatus));
router.patch('/rooms/:id/status', requireAuth, asyncHandler(updateRoomStatus));
router.post('/availability', requireAuth, asyncHandler(addAvailability));
router.delete('/availability/:id', requireAuth, asyncHandler(deleteAvailability));

export default router;

