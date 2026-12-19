import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export interface AuthPayload {
  sub: string;   // userId
  email: string;
}

export interface SharePayload {
  sub: string;   // userId whose wall is shared
  type: 'share';
  exp: number;
}

export function signAuthToken(userId: string, email: string): string {
  return jwt.sign({ sub: userId, email } satisfies AuthPayload, env.jwtSecret, {
    expiresIn: '30d',
  });
}

export function verifyAuthToken(token: string): AuthPayload {
  return jwt.verify(token, env.jwtSecret) as AuthPayload;
}

export function signShareToken(userId: string, expiresInSeconds: number): string {
  return jwt.sign({ sub: userId, type: 'share' } satisfies Omit<SharePayload, 'exp'>, env.jwtSecret, {
    expiresIn: expiresInSeconds,
  });
}

export function verifyShareToken(token: string): SharePayload {
  const payload = jwt.verify(token, env.jwtSecret) as SharePayload;
  if (payload.type !== 'share') throw new Error('Not a share token.');
  return payload;
}
