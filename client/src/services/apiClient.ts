import type { AuthUser, ShareInfo } from '../types/auth.types';
import type {
  TileMetadata,
  TilePage,
  UploadReservation,
} from '../types/collage.types';

export const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

const TOKEN_KEY = 'gather_auth_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

function authHeaders(): Record<string, string> {
  const token = getStoredToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { ...authHeaders(), ...(init?.headers ?? {}) },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(body?.error ?? `Request failed (${response.status}).`);
  }
  return response.json() as Promise<T>;
}

// ── Auth ──────────────────────────────────────────────────────────────────────

export function requestMagicLink(email: string, displayName?: string): Promise<{ message: string }> {
  return request('/api/auth/request-link', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, displayName }),
  });
}

export function verifyMagicToken(token: string): Promise<{ token: string; user: AuthUser }> {
  return request('/api/auth/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  });
}

export function fetchMe(): Promise<AuthUser> {
  return request('/api/auth/me');
}

// ── Tiles ─────────────────────────────────────────────────────────────────────

export async function fetchTiles(opts?: { userId?: string; shareToken?: string }): Promise<TileMetadata[]> {
  const params = new URLSearchParams({ limit: '100' });
  if (opts?.userId) params.set('userId', opts.userId);
  if (opts?.shareToken) params.set('shareToken', opts.shareToken);
  const page = await request<TilePage>(`/api/tiles?${params.toString()}`);
  return page.tiles;
}

export function reserveUpload(mimeType: string, width: number, height: number, size: number): Promise<UploadReservation> {
  return request('/api/tiles/upload-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mimeType, width, height, size }),
  });
}

export async function uploadTile(blob: Blob, mimeType: string, width: number, height: number): Promise<TileMetadata> {
  const reservation = await reserveUpload(mimeType, width, height, blob.size);
  const uploadResponse = await fetch(reservation.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': mimeType },
    body: blob,
  });
  if (!uploadResponse.ok) throw new Error('Photo upload failed. Please try again.');

  return request<TileMetadata>('/api/tiles', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: reservation.tileId,
      objectKey: reservation.objectKey,
      width,
      height,
    }),
  });
}

export function deleteTile(id: string): Promise<void> {
  return request(`/api/tiles/${id}`, { method: 'DELETE' });
}

// ── Share ─────────────────────────────────────────────────────────────────────

export function createShareLink(hours: number): Promise<ShareInfo> {
  return request('/api/share', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hours }),
  });
}

export function resolveShareToken(token: string): Promise<{ userId: string; displayName: string; expiresAt: number }> {
  return request(`/api/share/${token}`);
}
