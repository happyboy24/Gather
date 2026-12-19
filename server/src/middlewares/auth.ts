import type { NextFunction, Request, Response } from 'express';
import { verifyAuthToken } from '../services/tokenService.js';

export interface AuthRequest extends Request {
  userId?: string;
  userEmail?: string;
}

/** Requires a valid Bearer JWT. Sends 401 if missing or invalid. */
export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const header = req.headers['authorization'];
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  try {
    const payload = verifyAuthToken(header.slice(7));
    req.userId = payload.sub;
    req.userEmail = payload.email;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
  }
}

/** Attaches user identity if a valid Bearer JWT is present, but does not block unauthenticated requests. */
export function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction): void {
  const header = req.headers['authorization'];
  if (header?.startsWith('Bearer ')) {
    try {
      const payload = verifyAuthToken(header.slice(7));
      req.userId = payload.sub;
      req.userEmail = payload.email;
    } catch {
      // Invalid token — treat as unauthenticated, don't block
    }
  }
  next();
}
