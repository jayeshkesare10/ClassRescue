import { Response } from 'express';
import { getRepositoryForUser } from '../database/index.js';
import { AuthenticatedRequest } from '../middleware/auth.js';

export async function getHistory(req: AuthenticatedRequest, res: Response): Promise<void> {
  const repo = await getRepositoryForUser(req.user);
  const [history, scheduleVersion] = await Promise.all([
    repo.getHistory(),
    repo.getScheduleVersion(),
  ]);
  const canUndo = history.some((h) => h.status === 'applied');
  res.json({ history, canUndo, scheduleVersion });
}

export async function undoLastChange(req: AuthenticatedRequest, res: Response): Promise<void> {
  const repo = await getRepositoryForUser(req.user);
  const result = await repo.undoLastBatch(req.user?.fullName ?? 'Coordinator');
  const timetable = await repo.getTimetable();
  res.json({
    message: `Restored previous schedule (${result.revertedCount} lecture${result.revertedCount === 1 ? '' : 's'} reverted).`,
    ...result,
    timetable,
  });
}

export async function resetDemoData(req: AuthenticatedRequest, res: Response): Promise<void> {
  const repo = await getRepositoryForUser(req.user);
  await repo.resetDemoData();
  res.json({ message: 'Demo timetable and availability restored to the official initial state.' });
}
