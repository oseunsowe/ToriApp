import type { Language } from '../constants';

export interface User {
  id: string;
  phoneHash: string;         // SHA-256 of phone — never store plaintext
  phoneMasked: string;       // "+234801***4567" for display
  email?: string;
  emailVerified: boolean;
  username: string;          // @handle, 3-30 chars
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  language: Language;
  isOnline: boolean;
  lastSeenAt: Date;
  twoFactorEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublicUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  isOnline: boolean;
  lastSeenAt?: Date;         // Respects privacy setting
}

export interface UserSession {
  id: string;
  userId: string;
  deviceName: string;
  deviceFingerprint: string;
  ipAddress: string;
  lastActiveAt: Date;
  createdAt: Date;
}
