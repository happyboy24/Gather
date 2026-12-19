import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { CreateTileInput, Tile, TileCursor, TilePage } from './Tile.js';

export class TileRepository {
  private readonly db: Database.Database;

  constructor(databasePath: string) {
    if (databasePath !== ':memory:') {
      mkdirSync(dirname(resolve(databasePath)), { recursive: true });
    }
    this.db = new Database(databasePath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS tiles (
        id         TEXT    PRIMARY KEY,
        object_key TEXT    NOT NULL UNIQUE,
        width      INTEGER NOT NULL CHECK (width > 0),
        height     INTEGER NOT NULL CHECK (height > 0),
        created_at INTEGER NOT NULL,
        user_id    TEXT    REFERENCES users(id) ON DELETE SET NULL
      );
      CREATE INDEX IF NOT EXISTS tiles_created_at_idx
        ON tiles (created_at DESC, id DESC);
      CREATE INDEX IF NOT EXISTS tiles_user_idx
        ON tiles (user_id, created_at DESC, id DESC);
    `);
  }

  getDb(): Database.Database {
    return this.db;
  }

  create(input: CreateTileInput): Tile | null {
    const result = this.db
      .prepare(
        `INSERT OR IGNORE INTO tiles (id, object_key, width, height, created_at, user_id)
         VALUES (@id, @objectKey, @width, @height, @createdAt, @userId)`,
      )
      .run(input);
    return result.changes === 1 ? { ...input } : null;
  }

  findById(id: string): Tile | null {
    const row = this.db
      .prepare(
        `SELECT id,
                object_key  AS objectKey,
                width,
                height,
                created_at  AS createdAt,
                user_id     AS userId
         FROM tiles WHERE id = ?`,
      )
      .get(id) as Tile | undefined;
    return row ?? null;
  }

  list(limit: number, before?: TileCursor, userId?: string): TilePage {
    const take = limit + 1;
    let rows: Tile[];

    if (userId !== undefined) {
      rows = (
        before === undefined
          ? this.db
              .prepare(
                `SELECT id, object_key AS objectKey, width, height, created_at AS createdAt, user_id AS userId
                 FROM tiles WHERE user_id = ?
                 ORDER BY created_at DESC, id DESC LIMIT ?`,
              )
              .all(userId, take)
          : this.db
              .prepare(
                `SELECT id, object_key AS objectKey, width, height, created_at AS createdAt, user_id AS userId
                 FROM tiles WHERE user_id = ? AND (created_at < ? OR (created_at = ? AND id < ?))
                 ORDER BY created_at DESC, id DESC LIMIT ?`,
              )
              .all(userId, before.createdAt, before.createdAt, before.id, take)
      ) as Tile[];
    } else {
      rows = (
        before === undefined
          ? this.db
              .prepare(
                `SELECT id, object_key AS objectKey, width, height, created_at AS createdAt, user_id AS userId
                 FROM tiles ORDER BY created_at DESC, id DESC LIMIT ?`,
              )
              .all(take)
          : this.db
              .prepare(
                `SELECT id, object_key AS objectKey, width, height, created_at AS createdAt, user_id AS userId
                 FROM tiles WHERE created_at < ? OR (created_at = ? AND id < ?)
                 ORDER BY created_at DESC, id DESC LIMIT ?`,
              )
              .all(before.createdAt, before.createdAt, before.id, take)
      ) as Tile[];
    }

    const hasMore = rows.length > limit;
    const tiles = hasMore ? rows.slice(0, limit) : rows;
    const last = tiles[tiles.length - 1];
    const nextCursor =
      hasMore && last
        ? Buffer.from(`${last.createdAt}:${last.id}`).toString('base64url')
        : null;

    return { tiles, nextCursor };
  }

  delete(id: string): Tile | null {
    const tile = this.findById(id);
    if (!tile) return null;
    this.db.prepare('DELETE FROM tiles WHERE id = ?').run(id);
    return tile;
  }

  close(): void {
    this.db.close();
  }
}
