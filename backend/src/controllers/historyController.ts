import { Response } from 'express';
import { getRepository } from '../database/index.js';
import { AuthenticatedRequest } from '../middleware/auth.js';

export async function getHistory(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const repo = getRepository();
  const history = await repo.getHistory();
  const canUndo = history.some((h) => h.status === 'applied');
  res.json({ history, canUndo });
}

export async function undoLastChange(req: AuthenticatedRequest, res: Response): Promise<void> {
  const repo = getRepository();
  const result = await repo.undoLastBatch(req.user?.fullName ?? 'Coordinator');
  const timetable = await repo.getTimetable();
  res.json({
    message: `Restored previous schedule (${result.revertedCount} lecture${result.revertedCount === 1 ? '' : 's'} reverted).`,
    ...result,
    timetable,
  });
}

export async function resetDemoData(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const repo = getRepository();
  await repo.resetDemoData();
  res.json({ message: 'Demo timetable and availability restored to the official initial state.' });
}
