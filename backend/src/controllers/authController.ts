import { Response } from 'express';
import { getRepository } from '../database/index.js';
import { AuthenticatedRequest, signDemoToken } from '../middleware/auth.js';
import { AuthUser } from '../types/index.js';

export async function createDemoSession(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const demoUser: AuthUser = {
    id: '00000000-0000-4000-8000-00000000d3m0',
    email: 'judge.demo@classrescue.app',
    fullName: 'Academic Coordinator (Demo)',
    role: 'coordinator',
    department: 'Computer Engineering',
    isDemo: true,
  };
  const token = signDemoToken(demoUser);
  const repo = getRepository();

  res.json({
    token,
    user: demoUser,
    dataMode: repo.mode,
  });
}

export async function getCurrentUser(req: AuthenticatedRequest, res: Response): Promise<void> {
  const repo = getRepository();
  res.json({
    user: req.user,
    dataMode: repo.mode,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    aiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-3.8-flash',
  });
}
