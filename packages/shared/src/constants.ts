// Design tokens (mirrors Figma design system)
export const COLORS = {
  primary: '#00C896',    // Toriapp Green
  bg: '#0D0D0D',         // Deep black
  surface: '#1A1A1A',    // Card background
  surface2: '#252525',   // Elevated surface
  text: '#FFFFFF',       // Primary text
  textMuted: '#9B9B9B',  // Secondary text
  danger: '#FF4B4B',     // Delete/Error
  warning: '#FFB74D',    // Caution
} as const;

// Supported languages (Pidgin = PCM)
export const LANGUAGES = ['en', 'pcm', 'ha', 'yo', 'ig'] as const;
export type Language = typeof LANGUAGES[number];

// Message types
export const MESSAGE_TYPES = ['text', 'image', 'video', 'audio', 'voice_note', 'document', 'location', 'payment', 'system'] as const;
export type MessageType = typeof MESSAGE_TYPES[number];

// Conversation types
export const CONVERSATION_TYPES = ['direct', 'group', 'broadcast', 'ajo'] as const;
export type ConversationType = typeof CONVERSATION_TYPES[number];

// Member roles
export const MEMBER_ROLES = ['super_admin', 'admin', 'member'] as const;
export type MemberRole = typeof MEMBER_ROLES[number];

// API response shape — always use this format
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    cursor?: string;
  };
}

// OTP config
export const OTP_TTL_SECONDS = 300; // 5 minutes
export const OTP_MAX_ATTEMPTS = 3;
export const OTP_RATE_LIMIT_WINDOW_MINUTES = 10;

// Auth config
export const ACCESS_TOKEN_TTL = '15m';
export const REFRESH_TOKEN_TTL_DAYS = 30;

// Limits
export const MAX_GROUP_SIZE_MVP = 1000;
export const MAX_FORWARD_RECIPIENTS = 5; // Anti-misinformation
export const MAX_MESSAGE_LENGTH = 65535;
export const STORY_TTL_HOURS = 24;
export const ACCOUNT_DELETION_GRACE_DAYS = 7;
