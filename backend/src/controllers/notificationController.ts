import { Response } from 'express';
import { getRepositoryForUser } from '../database/index.js';
import { AuthenticatedRequest } from '../middleware/auth.js';

export async function getNotifications(req: AuthenticatedRequest, res: Response): Promise<void> {
  const repo = await getRepositoryForUser(req.user);
  const notifications = await repo.getNotifications();
  res.json({ notifications });
}

export async function markNotificationSent(req: AuthenticatedRequest, res: Response): Promise<void> {
  const repo = await getRepositoryForUser(req.user);
  const updated = await repo.markNotificationSent(String(req.params.id));
  res.json({ notification: updated, message: 'Notice marked as sent.' });
}
