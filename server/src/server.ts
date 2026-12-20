import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { env } from './config/env.js';
import { ensureBucket, getObjectStream, saveObject } from './config/storage.js';
import { TileRepository } from './models/tileRepository.js';
import { UserRepository } from './models/userRepository.js';
import { createApiRouter } from './routes/api.routes.js';

// ── App setup ─────────────────────────────────────────────────────────────────

const tileRepo = new TileRepository(env.databasePath);
// Share the same SQLite connection so foreign keys work across tables
const userRepo = new UserRepository(tileRepo.getDb());

const app = express();
app.disable('x-powered-by');

// In production the client is served from the same origin, so CORS on API routes
// is only needed in dev (where client runs on a different port).
const corsOrigins = env.nodeEnv === 'production'
  ? false   // same-origin — no CORS header needed
  : env.clientOrigin;

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  // Allow inline scripts/styles that Vite injects into index.html
  contentSecurityPolicy: false,
}));
app.use(cors({ origin: corsOrigins }));
app.use(express.json({ limit: '16kb' }));

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: corsOrigins || env.clientOrigin, methods: ['GET', 'POST'] },
});

app.use('/api', createApiRouter(tileRepo, userRepo, io));

// ── Local file storage routes ─────────────────────────────────────────────────

// Receive a file upload from the browser (replaces S3 presigned PUT).
app.put('/uploads/:key(*)', express.raw({ type: ['image/webp', 'image/jpeg'], limit: '10mb' }), (req, res) => {
  const objectKey = req.params['key'] ?? '';
  if (!objectKey) { res.status(400).json({ error: 'Missing key.' }); return; }
  void saveObject(objectKey, req.body as Buffer).then(() => {
    res.status(200).end();
  }).catch(() => {
    res.status(500).json({ error: 'Failed to save file.' });
  });
});

// Serve stored files to the browser.
app.get('/uploads/:key(*)', (req, res) => {
  const objectKey = req.params['key'] ?? '';
  const stream = getObjectStream(objectKey);
  if (!stream) { res.status(404).end(); return; }
  const contentType = objectKey.endsWith('.jpg') ? 'image/jpeg' : 'image/webp';
  res.setHeader('Content-Type', contentType);
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  stream.pipe(res);
});

// Global error handler
app.use(
  (err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Unhandled request error:', err);
    res.status(500).json({ error: 'The server could not complete this request.' });
  },
);

// ── Serve built client in production ─────────────────────────────────────────

// Resolve client/dist relative to this file. In the compiled output the file is at
// server/dist/server.js, so we go two levels up to the repo root then into client/dist.
const __dirname = fileURLToPath(new URL('.', import.meta.url));
const clientDist = resolve(join(__dirname, '..', '..', 'client', 'dist'));

if (env.nodeEnv === 'production' && existsSync(clientDist)) {
  app.use(express.static(clientDist));
  // All non-API, non-upload routes fall through to index.html (client-side router)
  app.get('*', (_req, res) => {
    res.sendFile(join(clientDist, 'index.html'));
  });
  console.log(`Serving client from ${clientDist}`);
}

// ── Startup ───────────────────────────────────────────────────────────────────

async function start(): Promise<void> {
  try {
    await ensureBucket();
    console.log(`Local storage ready.`);
  } catch (err) {
    console.warn('Warning: Storage setup failed.', err instanceof Error ? err.message : err);
  }

  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(env.port, () => {
      console.log(`Gather API listening on http://localhost:${env.port}`);
      resolve();
    });
  });
}

start().catch((err: unknown) => {
  console.error('Server failed to start:', err);
  process.exitCode = 1;
});

// ── Graceful shutdown ─────────────────────────────────────────────────────────

function shutdown(): void {
  httpServer.close(() => {
    io.close();
    tileRepo.close();
  });
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
