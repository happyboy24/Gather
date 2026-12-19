import Database from 'better-sqlite3';
import type { CreateUserInput, User } from './User.js';

export class UserRepository {
  private readonly db: Database.Database;

  constructor(db: Database.Database) {
    this.db = db;
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id           TEXT PRIMARY KEY,
        email        TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        created_at   INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS magic_links (
        token      TEXT PRIMARY KEY,
        user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL,
        used       INTEGER NOT NULL DEFAULT 0
      );

      CREATE INDEX IF NOT EXISTS magic_links_user_idx ON magic_links (user_id);
    `);
  }

  findById(id: string): User | null {
    const row = this.db
      .prepare(
        `SELECT id, email, display_name AS displayName, created_at AS createdAt
         FROM users WHERE id = ?`,
      )
      .get(id) as User | undefined;
    return row ?? null;
  }

  findByEmail(email: string): User | null {
    const row = this.db
      .prepare(
        `SELECT id, email, display_name AS displayName, created_at AS createdAt
         FROM users WHERE email = ?`,
      )
      .get(email) as User | undefined;
    return row ?? null;
  }

  upsert(input: CreateUserInput): User {
    this.db
      .prepare(
        `INSERT INTO users (id, email, display_name, created_at)
         VALUES (@id, @email, @displayName, @createdAt)
         ON CONFLICT(email) DO UPDATE SET display_name = excluded.display_name`,
      )
      .run(input);
    return this.findByEmail(input.email)!;
  }

  createMagicLink(token: string, userId: string, expiresAt: number): void {
    this.db
      .prepare(
        `INSERT INTO magic_links (token, user_id, expires_at) VALUES (?, ?, ?)`,
      )
      .run(token, userId, expiresAt);
  }

  consumeMagicLink(token: string): { userId: string; expiresAt: number } | null {
    const row = this.db
      .prepare(
        `SELECT user_id AS userId, expires_at AS expiresAt, used
         FROM magic_links WHERE token = ?`,
      )
      .get(token) as { userId: string; expiresAt: number; used: number } | undefined;

    if (!row || row.used === 1) return null;

    // Check expiry before marking used — an expired token is returned as-is so the
    // controller can distinguish "already used" (null) from "expired" (row returned,
    // expiresAt in the past). Do NOT mark it used; pruneMagicLinks will clean it up.
    if (row.expiresAt < Date.now()) {
      return { userId: row.userId, expiresAt: row.expiresAt };
    }

    this.db.prepare(`UPDATE magic_links SET used = 1 WHERE token = ?`).run(token);
    return { userId: row.userId, expiresAt: row.expiresAt };
  }

  pruneMagicLinks(): void {
    this.db
      .prepare(`DELETE FROM magic_links WHERE expires_at < ? OR used = 1`)
      .run(Date.now());
  }
}
