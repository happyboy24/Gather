/**
 * Local-disk storage adapter.
 *
 * Replaces the S3/LocalStack implementation so the server runs without Docker.
 * Files are stored under <databasePath>/../uploads/ and served by Express at
 * /uploads/<key>.
 *
 * The "presigned upload URL" is just a direct PUT to /uploads/<key> on the
 * same server — no external service required.
 */

import { createReadStream, existsSync } from 'node:fs';
import { mkdir, stat, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { env } from './env.js';

// Resolve the uploads directory relative to the database file location.
const uploadsDir = resolve(join(env.databasePath, '..', 'uploads'));

export async function ensureBucket(): Promise<void> {
  await mkdir(uploadsDir, { recursive: true });
  console.log(`Local storage ready at ${uploadsDir}`);
}

/** Returns a URL the browser can PUT the image to directly. */
export function createUploadUrl(objectKey: string): Promise<string> {
  // In production PUBLIC_URL is the deployed origin (e.g. https://gather-h67z.onrender.com).
  // In dev it's just localhost.
  const base = env.publicUrl || `http://localhost:${env.port}`;
  const url = `${base}/uploads/${encodeURIComponent(objectKey)}`;
  return Promise.resolve(url);
}

/** Returns a URL the browser can use to load the image. */
export function createReadUrl(objectKey: string): Promise<string> {
  const base = env.publicUrl || `http://localhost:${env.port}`;
  const url = `${base}/uploads/${encodeURIComponent(objectKey)}`;
  return Promise.resolve(url);
}

export async function verifyObject(
  objectKey: string,
): Promise<{ size: number; contentType: string | undefined; isWebp: boolean; isJpeg: boolean }> {
  const filePath = join(uploadsDir, objectKey);

  if (!existsSync(filePath)) {
    return { size: 0, contentType: undefined, isWebp: false, isJpeg: false };
  }

  const info = await stat(filePath);

  // Read the first 12 bytes to check magic bytes.
  const buffer = Buffer.alloc(12);
  const fd = await import('node:fs/promises').then((m) => m.open(filePath, 'r'));
  try {
    await fd.read(buffer, 0, 12, 0);
  } finally {
    await fd.close();
  }

  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  // JPEG files start with FF D8 FF
  const isJpeg =
    buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;

  const contentType = isWebp ? 'image/webp' : isJpeg ? 'image/jpeg' : 'application/octet-stream';

  return { size: info.size, contentType, isWebp, isJpeg };
}

export async function deleteObject(objectKey: string): Promise<void> {
  const filePath = join(uploadsDir, objectKey);
  if (existsSync(filePath)) {
    await unlink(filePath);
  }
}

/**
 * Save raw bytes to disk. Called by the upload route in server.ts.
 */
export async function saveObject(objectKey: string, data: Buffer): Promise<void> {
  const filePath = join(uploadsDir, objectKey);
  // Ensure subdirectories exist (e.g. "tiles/").
  await mkdir(join(uploadsDir, objectKey, '..'), { recursive: true });
  await writeFile(filePath, data);
}

/**
 * Stream a stored file. Used by the GET handler in server.ts.
 */
export function getObjectStream(objectKey: string): import('node:fs').ReadStream | null {
  const filePath = join(uploadsDir, objectKey);
  if (!existsSync(filePath)) return null;
  return createReadStream(filePath);
}
