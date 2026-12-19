import type { NextFunction, Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import type { AuthRequest } from '../middlewares/auth.js';
import type { UserRepository } from '../models/userRepository.js';
import { signShareToken, verifyShareToken } from '../services/tokenService.js';

const MAX_HOURS = 72;

const createShareSchema = z.object({
  hours: z.number().int().min(1).max(MAX_HOURS),
});

export function createShareController(userRepo: UserRepository) {
  return {

    /** POST /api/share  — mint a time-limited share token for the caller's wall */
    async create(req: AuthRequest, res: Response, next: NextFunction) {
      try {
        const result = createShareSchema.safeParse(req.body);
        if (!result.success) {
          res.status(400).json({ error: `hours must be an integer between 1 and ${MAX_HOURS}.` });
          return;
        }
        const { hours } = result.data;
        const userId = req.userId!;

        const expiresInSeconds = hours * 3600;
        const token = signShareToken(userId, expiresInSeconds);
        const expiresAt = Date.now() + expiresInSeconds * 1000;

        const shareUrl = `${env.clientOrigin}/share/${token}`;
        res.status(201).json({ token, shareUrl, expiresAt, hours });
      } catch (err) {
        next(err);
      }
    },

    /** GET /api/share/:token  — validate a share token and return the owner's display name */
    async resolve(req: AuthRequest, res: Response, next: NextFunction) {
      try {
        const { token } = req.params as { token: string };
        let payload;
        try {
          payload = verifyShareToken(token);
        } catch {
          res.status(401).json({ error: 'This share link is invalid or has expired.' });
          return;
        }

        const user = userRepo.findById(payload.sub);
        if (!user) {
          res.status(404).json({ error: 'The user behind this link no longer exists.' });
          return;
        }

        const expiresAt = payload.exp * 1000;
        res.json({
          userId: user.id,
          displayName: user.displayName,
          expiresAt,
        });
      } catch (err) {
        next(err);
      }
    },

  };
}
