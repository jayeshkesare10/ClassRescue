import { Response } from 'express';
import { getRepository } from '../database/index.js';
import { AuthenticatedRequest } from '../middleware/auth.js';

export async function getNotifications(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const repo = getRepository();
  const notifications = await repo.getNotifications();
  res.json({ notifications });
}

export async function markNotificationSent(req: AuthenticatedRequest, res: Response): Promise<void> {
  const repo = getRepository();
  const updated = await repo.markNotificationSent(String(req.params.id));
  res.json({ notification: updated, message: 'Notice marked as sent.' });
}
