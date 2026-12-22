import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { NextFunction, Request, Response } from 'express';
import { AuthUser } from '../types/index.js';

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

function getDemoSecret(): string {
  return process.env.DEMO_JWT_SECRET?.trim() || 'classrescue-dev-secret-change-in-production';
}

export function signDemoToken(user: AuthUser): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      ...user,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24, // 24h
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getDemoSecret())
    .update(`${header}.${payload}`)
    .digest('base64url');
  return `${header}.${payload}.${sig}`;
}

export function verifyDemoToken(token: string): AuthUser | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, payload, signature] = parts;
    const expected = crypto
      .createHmac('sha256', getDemoSecret())
      .update(`${header}.${payload}`)
      .digest('base64url');
    if (signature.length !== expected.length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;

    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) return null;
    if (!decoded.isDemo) return null;
    return {
      id: decoded.id,
      email: decoded.email,
      fullName: decoded.fullName,
      role: decoded.role,
      department: decoded.department,
      isDemo: true,
    };
  } catch {
    return null;
  }
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Missing authentication token.' });
    return;
  }

  // 1. Check signed demo session token
  const demoUser = verifyDemoToken(token);
  if (demoUser) {
    req.user = demoUser;
    next();
    return;
  }

  // 2. Verify against Supabase Auth if configured
  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  const supabaseAnon = process.env.SUPABASE_ANON_KEY?.trim();
  if (supabaseUrl && supabaseAnon && !supabaseUrl.includes('your-project-id')) {
    try {
      const client = createClient(supabaseUrl, supabaseAnon, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await client.auth.getUser(token);
      if (!error && data.user) {
        req.user = {
          id: data.user.id,
          email: data.user.email ?? '',
          fullName:
            (data.user.user_metadata?.full_name as string) ||
            data.user.email?.split('@')[0] ||
            'Coordinator',
          role: (data.user.user_metadata?.role as AuthUser['role']) || 'coordinator',
          department: (data.user.user_metadata?.department as string) || 'Computer Engineering',
          isDemo: false,
        };
        next();
        return;
      }
    } catch {
      // Fall through to 401
    }
  }

  res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
}

