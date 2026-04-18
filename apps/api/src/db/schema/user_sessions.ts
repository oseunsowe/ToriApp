import {
  mysqlTable,
  varchar,
  timestamp,
  index,
} from 'drizzle-orm/mysql-core';

export const userSessions = mysqlTable(
  'user_sessions',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    userId: varchar('user_id', { length: 36 }).notNull(),
    // Refresh token hash — never store raw token
    tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(),
    // Device info for session management
    deviceName: varchar('device_name', { length: 100 }).notNull().default('Unknown device'),
    deviceFingerprint: varchar('device_fingerprint', { length: 64 }).notNull(),
    // Masked IP for display
    ipAddress: varchar('ip_address', { length: 45 }).notNull(), // IPv6 max 45 chars
    userAgent: varchar('user_agent', { length: 500 }),
    expiresAt: timestamp('expires_at').notNull(),
    lastActiveAt: timestamp('last_active_at').notNull().defaultNow(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => ({
    userIdx: index('idx_sessions_user').on(table.userId, table.createdAt),
    tokenHashIdx: index('idx_sessions_token_hash').on(table.tokenHash),
    expiresIdx: index('idx_sessions_expires').on(table.expiresAt),
  })
);

export type UserSession = typeof userSessions.$inferSelect;
export type NewUserSession = typeof userSessions.$inferInsert;
