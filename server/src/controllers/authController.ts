import { randomBytes, randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import type { UserRepository } from '../models/userRepository.js';
import { sendMagicLink } from '../services/emailService.js';
import { signAuthToken } from '../services/tokenService.js';

const MAGIC_LINK_TTL_MS = 15 * 60 * 1000; // 15 minutes

const requestSchema = z.object({
  email: z.string().email({ message: 'Enter a valid email address.' }),
  displayName: z.string().min(1).max(60).optional(),
});

const verifySchema = z.object({
  token: z.string().min(32),
});

export function createAuthController(userRepo: UserRepository) {
  return {

    /** POST /api/auth/request-link  — send a magic login link */
    async requestLink(req: Request, res: Response, next: NextFunction) {
      try {
        const result = requestSchema.safeParse(req.body);
        if (!result.success) {
          res.status(400).json({ error: result.error.issues[0]?.message ?? 'Invalid request.' });
          return;
        }
        const { email, displayName } = result.data;
        const lowerEmail = email.toLowerCase().trim();

        // Find or create user
        let user = userRepo.findByEmail(lowerEmail);
        if (!user) {
          user = userRepo.upsert({
            id: randomUUID(),
            email: lowerEmail,
            displayName: displayName ?? lowerEmail.split('@')[0] ?? lowerEmail,
            createdAt: Date.now(),
          });
        } else if (displayName) {
          // Update display name if provided on a returning user
          userRepo.upsert({ ...user, displayName });
          user = userRepo.findByEmail(lowerEmail)!;
        }

        const token = randomBytes(32).toString('hex');
        const expiresAt = Date.now() + MAGIC_LINK_TTL_MS;
        userRepo.createMagicLink(token, user.id, expiresAt);
        userRepo.pruneMagicLinks();

        const link = `${env.clientOrigin}/auth/verify?token=${token}`;
        try {
          await sendMagicLink(lowerEmail, link);
        } catch (emailErr) {
          // Don't leak internal details, but do tell the user delivery failed
          console.error('Failed to send magic link:', emailErr);
          res.status(503).json({ error: 'Could not send the sign-in email. Please try again later.' });
          return;
        }

        // Always respond success to avoid leaking whether the email is registered
        res.json({ message: 'Check your email for a sign-in link.' });
      } catch (err) {
        next(err);
      }
    },

    /** POST /api/auth/verify  — exchange magic token for JWT */
    async verify(req: Request, res: Response, next: NextFunction) {
      try {
        const result = verifySchema.safeParse(req.body);
        if (!result.success) {
          res.status(400).json({ error: 'Invalid token.' });
          return;
        }
        const { token } = result.data;
        const link = userRepo.consumeMagicLink(token);

        if (!link) {
          res.status(401).json({ error: 'This sign-in link is invalid or has already been used.' });
          return;
        }
        if (link.expiresAt < Date.now()) {
          res.status(401).json({ error: 'This sign-in link has expired. Request a new one.' });
          return;
        }

        const user = userRepo.findById(link.userId);
        if (!user) {
          res.status(401).json({ error: 'Account not found.' });
          return;
        }

        const jwt = signAuthToken(user.id, user.email);
        res.json({ token: jwt, user: { id: user.id, email: user.email, displayName: user.displayName } });
      } catch (err) {
        next(err);
      }
    },

    /** GET /api/auth/me  — return current user from JWT */
    async me(req: Request, res: Response, next: NextFunction) {
      try {
        // userId is attached by requireAuth middleware
        const userId = (req as Request & { userId?: string }).userId;
        if (!userId) { res.status(401).json({ error: 'Not authenticated.' }); return; }
        const user = userRepo.findById(userId);
        if (!user) { res.status(404).json({ error: 'User not found.' }); return; }
        res.json({ id: user.id, email: user.email, displayName: user.displayName });
      } catch (err) {
        next(err);
      }
    },

  };
}
