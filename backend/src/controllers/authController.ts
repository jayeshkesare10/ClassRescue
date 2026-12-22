import crypto from 'node:crypto';
import { Response } from 'express';
import { getRepositoryForUser } from '../database/index.js';
import { AuthenticatedRequest, signDemoToken } from '../middleware/auth.js';
import { AuthUser } from '../types/index.js';

export async function createDemoSession(_req: AuthenticatedRequest, res: Response): Promise<void> {
  // Give each judge demo click an isolated session ID so multiple evaluators
  // never interfere with each other or overwrite production Supabase data.
  const demoId = `demo-${crypto.randomUUID().slice(0, 12)}`;
  const demoUser: AuthUser = {
    id: demoId,
    email: 'judge.demo@classrescue.app',
    fullName: 'Academic Coordinator (Demo)',
    role: 'coordinator',
    department: 'Computer Engineering',
    isDemo: true,
  };
  const token = signDemoToken(demoUser);
  const repo = await getRepositoryForUser(demoUser);

  res.json({
    token,
    user: demoUser,
    dataMode: repo.mode,
  });
}

export async function getCurrentUser(req: AuthenticatedRequest, res: Response): Promise<void> {
  const repo = await getRepositoryForUser(req.user);
  res.json({
    user: req.user,
    dataMode: repo.mode,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    aiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-3.8-flash',
  });
}
