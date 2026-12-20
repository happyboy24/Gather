import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { Server } from 'socket.io';
import { z } from 'zod';
import { env } from '../config/env.js';
import {
  createReadUrl,
  createUploadUrl,
  deleteObject,
  verifyObject,
} from '../config/storage.js';
import type { AuthRequest } from '../middlewares/auth.js';
import { MAX_IMAGE_BYTES, MAX_IMAGE_DIMENSION } from '../middlewares/imageValidator.js';
import type { Tile, TileCursor } from '../models/Tile.js';
import type { TileRepository } from '../models/tileRepository.js';
import { broadcastNewTile } from '../services/broadcastService.js';
import { isTileAllowed } from '../services/moderationService.js';
import { verifyShareToken } from '../services/tokenService.js';

// ── Validation schemas ────────────────────────────────────────────────────────

const uploadUrlSchema = z.object({
  mimeType: z.enum(['image/webp', 'image/jpeg']),
  width: z.number().int().positive().max(MAX_IMAGE_DIMENSION),
  height: z.number().int().positive().max(MAX_IMAGE_DIMENSION),
  size: z.number().int().positive().max(MAX_IMAGE_BYTES),
});

const createTileSchema = z.object({
  id: z.string().uuid(),
  objectKey: z.string().min(1).max(200),
  width: z.number().int().positive().max(MAX_IMAGE_DIMENSION),
  height: z.number().int().positive().max(MAX_IMAGE_DIMENSION),
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function toPublic(tile: Tile, imageUrl: string) {
  return {
    id: tile.id,
    imageUrl,
    width: tile.width,
    height: tile.height,
    createdAt: tile.createdAt,
    userId: tile.userId,
  };
}

function decodeCursor(raw: string): TileCursor | null {
  try {
    const decoded = Buffer.from(raw, 'base64url').toString('utf8');
    const sep = decoded.indexOf(':');
    if (sep <= 0) return null;
    const createdAt = Number(decoded.slice(0, sep));
    const id = decoded.slice(sep + 1);
    if (!Number.isSafeInteger(createdAt) || createdAt <= 0 || !id) return null;
    return { createdAt, id };
  } catch {
    return null;
  }
}

// ── Controller factory ────────────────────────────────────────────────────────

export function createTileController(repository: TileRepository, io: Server) {
  return {

    async createUploadUrl(req: AuthRequest, res: Response, next: NextFunction) {
      try {
        const result = uploadUrlSchema.safeParse(req.body);
        if (!result.success) {
          res.status(400).json({ error: 'Provide a WebP image under 8 MB with valid dimensions.' });
          return;
        }
        const id = randomUUID();
        const ext = result.data.mimeType === 'image/jpeg' ? 'jpg' : 'webp';
        const objectKey = `tiles/${id}.${ext}`;
        const uploadUrl = await createUploadUrl(objectKey);
        res.status(201).json({ tileId: id, objectKey, uploadUrl, expiresIn: 300 });
      } catch (err) {
        next(err);
      }
    },

    async create(req: AuthRequest, res: Response, next: NextFunction) {
      try {
        const result = createTileSchema.safeParse(req.body);
        if (!result.success) {
          res.status(400).json({ error: 'Invalid photo metadata.' });
          return;
        }
        const { id, objectKey, width, height } = result.data;

        if (objectKey !== `tiles/${id}.webp` && objectKey !== `tiles/${id}.jpg`) {
          res.status(400).json({ error: 'Upload key does not match the reserved photo.' });
          return;
        }
        if (repository.findById(id)) {
          res.status(409).json({ error: 'This photo has already been added.' });
          return;
        }

        const object = await verifyObject(objectKey);
        if (
          object.size <= 0 ||
          object.size > MAX_IMAGE_BYTES ||
          (!object.isWebp && !object.isJpeg)
        ) {
          res.status(400).json({ error: 'Uploaded image is invalid or exceeds the 8 MB limit.' });
          return;
        }

        const tile: Tile = {
          id,
          objectKey,
          width,
          height,
          createdAt: Date.now(),
          userId: req.userId ?? null,
        };

        if (!(await isTileAllowed(tile))) {
          await deleteObject(objectKey);
          res.status(422).json({ error: 'This photo could not be approved for the wall.' });
          return;
        }

        if (!repository.create(tile)) {
          res.status(409).json({ error: 'This photo has already been added.' });
          return;
        }
        const publicTile = toPublic(tile, await createReadUrl(objectKey));
        broadcastNewTile(io, publicTile);
        res.status(201).json(publicTile);
      } catch (err) {
        next(err);
      }
    },

    async list(req: Request, res: Response, next: NextFunction) {
      try {
        const limitRaw = Number(req.query['limit'] ?? 30);
        if (!Number.isInteger(limitRaw) || limitRaw < 1 || limitRaw > 100) {
          res.status(400).json({ error: 'limit must be an integer between 1 and 100.' });
          return;
        }

        let cursor: TileCursor | undefined;
        const beforeRaw = req.query['before'];
        if (beforeRaw !== undefined) {
          if (typeof beforeRaw !== 'string') {
            res.status(400).json({ error: 'before must be a valid pagination cursor.' });
            return;
          }
          const decoded = decodeCursor(beforeRaw);
          if (!decoded) {
            res.status(400).json({ error: 'before must be a valid pagination cursor.' });
            return;
          }
          cursor = decoded;
        }

        // Determine if the request is scoped to a user's personal wall.
        // Supports three scenarios:
        //   1. ?userId=<id>  — the authenticated owner viewing their own wall
        //   2. ?shareToken=<jwt>  — anyone viewing via a share link
        //   3. No filter — global wall (all tiles)
        let filterUserId: string | undefined;

        const shareTokenRaw = req.query['shareToken'];
        if (typeof shareTokenRaw === 'string') {
          try {
            const payload = verifyShareToken(shareTokenRaw);
            filterUserId = payload.sub;
          } catch {
            res.status(401).json({ error: 'Share link is invalid or has expired.' });
            return;
          }
        } else {
          const userIdRaw = req.query['userId'];
          if (typeof userIdRaw === 'string') {
            filterUserId = userIdRaw;
          }
        }

        const page = repository.list(limitRaw, cursor, filterUserId);
        const tiles = await Promise.all(
          page.tiles.map(async (tile) => toPublic(tile, await createReadUrl(tile.objectKey))),
        );
        res.json({ tiles, nextCursor: page.nextCursor });
      } catch (err) {
        next(err);
      }
    },

    async remove(req: AuthRequest, res: Response, next: NextFunction) {
      try {
        const tile = repository.findById(req.params['id'] ?? '');
        if (!tile) {
          res.status(404).json({ error: 'Photo not found.' });
          return;
        }

        // Allow: admin token OR the tile's owner
        const isAdmin = env.adminDeleteToken && req.header('x-admin-token') === env.adminDeleteToken;
        const isOwner = req.userId && tile.userId === req.userId;

        if (!isAdmin && !isOwner) {
          res.status(403).json({ error: 'You do not have permission to remove this photo.' });
          return;
        }

        await deleteObject(tile.objectKey);
        repository.delete(tile.id);
        io.emit('tile:deleted', { id: tile.id });
        res.status(204).end();
      } catch (err) {
        next(err);
      }
    },

  };
}
