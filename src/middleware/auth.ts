import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser, getUserByUid } from '../db/users.ts';
import type { UserProfile } from '../types/dgi.ts';

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

export interface AuthRequest extends Request {
  user?: UserProfile;
}

export function signSessionToken(uid: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      uid,
      exp: Date.now() + TOKEN_TTL_MS,
    }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
      exp?: number;
    };
    if (!parsed.uid || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed.uid;
  } catch {
    return null;
  }
}

export async function verifyAuthToken(token: string): Promise<UserProfile | null> {
  if (!token) return null;

  try {
    if (token.split('.').length === 2) {
      const uid = verifySessionToken(token);
      if (!uid) return null;
      return await getUserByUid(uid);
    }

    const decodedToken = await adminAuth.verifyIdToken(token);
    return await getOrCreateUser(
      decodedToken.uid,
      decodedToken.email || '',
      decodedToken.name || '',
    );
  } catch (error) {
    console.error('Error verifying authentication token:', error);
    return null;
  }
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentification requise.' });
    return;
  }

  const token = authHeader.split('Bearer ')[1]?.trim();
  if (!token) {
    res.status(401).json({ error: 'Jeton d’authentification manquant.' });
    return;
  }

  const user = await verifyAuthToken(token);
  if (!user) {
    res.status(401).json({ error: 'Session expirée ou jeton invalide.' });
    return;
  }

  req.user = user;
  next();
};

export function requireActiveUser(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user || !req.user.active || req.user.role === 'pending') {
    res.status(403).json({ error: 'Compte en attente d’activation par un administrateur.' });
    return;
  }
  next();
}
