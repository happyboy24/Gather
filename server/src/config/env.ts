function requireInt(name: string, fallback: number): number {
  const raw = process.env[name];
  const value = raw !== undefined ? Number(raw) : fallback;
  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw new Error(`${name} must be a valid TCP port (1–65535), got: ${raw ?? fallback}`);
  }
  return value;
}

function requireSecret(name: string, fallback: string): string {
  const value = process.env[name] ?? fallback;
  if (process.env['NODE_ENV'] === 'production' && value === fallback) {
    throw new Error(`Environment variable ${name} must be set in production.`);
  }
  return value;
}

export const env = {
  port: requireInt('PORT', 3001),
  nodeEnv: process.env['NODE_ENV'] ?? 'development',
  clientOrigin: process.env['CLIENT_ORIGIN'] ?? 'http://localhost:5173',
  // Public-facing base URL of this server (no trailing slash).
  // Set to your deployed URL in production, e.g. https://gather-h67z.onrender.com
  publicUrl: process.env['PUBLIC_URL'] ?? '',
  databasePath: process.env['DATABASE_PATH'] ?? './data/tiles.sqlite',

  // JWT signing secret — MUST be set in production
  jwtSecret: requireSecret('JWT_SECRET', 'dev-secret-change-me-in-production'),

  // Email / SMTP (optional — falls back to console.log in dev)
  smtpHost: process.env['SMTP_HOST'] ?? '',
  smtpPort: requireInt('SMTP_PORT', 587),
  smtpUser: process.env['SMTP_USER'] ?? '',
  smtpPass: process.env['SMTP_PASS'] ?? '',
  emailFrom: process.env['EMAIL_FROM'] ?? 'Gather <no-reply@gather.app>',

  // S3 / local storage
  s3Endpoint: process.env['S3_ENDPOINT'] ?? 'http://localhost:4566',
  s3PublicEndpoint:
    process.env['S3_PUBLIC_ENDPOINT'] ??
    process.env['S3_ENDPOINT'] ??
    'http://localhost:4566',
  s3Region: process.env['S3_REGION'] ?? 'us-east-1',
  s3Bucket: process.env['S3_BUCKET'] ?? 'live-collage',
  s3AccessKeyId: process.env['S3_ACCESS_KEY_ID'] ?? 'test',
  s3SecretAccessKey: process.env['S3_SECRET_ACCESS_KEY'] ?? 'test',

  // Admin
  adminDeleteToken: process.env['ADMIN_DELETE_TOKEN'] ?? '',
} as const;
