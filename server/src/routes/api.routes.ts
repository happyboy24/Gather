import { Router } from 'express';
import type { Server } from 'socket.io';
import { createAuthController } from '../controllers/authController.js';
import { createShareController } from '../controllers/shareController.js';
import { createTileController } from '../controllers/tileController.js';
import { optionalAuth, requireAuth } from '../middlewares/auth.js';
import { uploadRateLimiter } from '../middlewares/rateLimiter.js';
import type { TileRepository } from '../models/tileRepository.js';
import type { UserRepository } from '../models/userRepository.js';

export function createApiRouter(
  repository: TileRepository,
  userRepo: UserRepository,
  io: Server,
): Router {
  const router = Router();
  const tileCtr = createTileController(repository, io);
  const authCtr = createAuthController(userRepo);
  const shareCtr = createShareController(userRepo);

  // Health
  router.get('/health', (_req, res) => { res.json({ status: 'ok' }); });

  // Auth
  router.post('/auth/request-link', (req, res, next) => { void authCtr.requestLink(req, res, next); });
  router.post('/auth/verify',       (req, res, next) => { void authCtr.verify(req, res, next); });
  router.get('/auth/me', requireAuth, (req, res, next) => { void authCtr.me(req, res, next); });

  // Share (no auth required)
  router.post('/share',        optionalAuth, (req, res, next) => { void shareCtr.create(req, res, next); });
  router.get('/share/:token',  (req, res, next) => { void shareCtr.resolve(req, res, next); });

  // Tiles — list is public (supports ?shareToken and ?userId filters)
  router.get('/tiles', (req, res, next) => { void tileCtr.list(req, res, next); });

  // Upload is open (no auth required)
  router.post('/tiles/upload-url', optionalAuth, uploadRateLimiter, (req, res, next) => { void tileCtr.createUploadUrl(req, res, next); });
  router.post('/tiles',            optionalAuth, uploadRateLimiter, (req, res, next) => { void tileCtr.create(req, res, next); });

  // Delete: owner or admin (optionalAuth lets us read userId; controller enforces ownership)
  router.delete('/tiles/:id', optionalAuth, (req, res, next) => { void tileCtr.remove(req, res, next); });

  return router;
}
