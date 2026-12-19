export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
}

export interface ShareInfo {
  token: string;
  shareUrl: string;
  expiresAt: number;
  hours: number;
}
