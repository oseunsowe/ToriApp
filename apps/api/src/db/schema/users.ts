import {
  mysqlTable,
  varchar,
  boolean,
  timestamp,
  mysqlEnum,
  index,
  uniqueIndex,
} from 'drizzle-orm/mysql-core';

export const users = mysqlTable(
  'users',
  {
    id: varchar('id', { length: 36 }).primaryKey(), // UUID v4
    // Phone — NEVER store plaintext. Always SHA-256 hash.
    phoneHash: varchar('phone_hash', { length: 64 }).notNull().unique(),
    phoneMasked: varchar('phone_masked', { length: 20 }).notNull(), // "+234801***4567"
    email: varchar('email', { length: 255 }).unique(),
    emailVerified: boolean('email_verified').notNull().default(false),
    passwordHash: varchar('password_hash', { length: 60 }), // bcrypt(12), nullable for phone-only users
    username: varchar('username', { length: 30 }).notNull().unique(),
    displayName: varchar('display_name', { length: 50 }).notNull(),
    avatarUrl: varchar('avatar_url', { length: 500 }),
    bio: varchar('bio', { length: 200 }),
    language: mysqlEnum('language', ['en', 'pcm', 'ha', 'yo', 'ig'])
      .notNull()
      .default('en'),
    twoFactorEnabled: boolean('two_factor_enabled').notNull().default(false),
    twoFactorSecret: varchar('two_factor_secret', { length: 64 }), // encrypted TOTP secret
    // Privacy settings
    lastSeenVisibility: mysqlEnum('last_seen_visibility', ['everyone', 'contacts', 'nobody'])
      .notNull()
      .default('everyone'),
    profilePhotoVisibility: mysqlEnum('profile_photo_visibility', ['everyone', 'contacts', 'nobody'])
      .notNull()
      .default('everyone'),
    // Push notifications (Expo push token)
    pushToken: varchar('push_token', { length: 200 }),
    // E2E encryption — secp256k1 public key, hex-encoded, 66 chars compressed
    publicKey: varchar('public_key', { length: 200 }),
    // Account lifecycle
    isActive: boolean('is_active').notNull().default(true),
    deletionRequestedAt: timestamp('deletion_requested_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
  },
  (table) => ({
    phoneHashIdx: uniqueIndex('idx_users_phone_hash').on(table.phoneHash),
    usernameIdx: uniqueIndex('idx_users_username').on(table.username),
    emailIdx: index('idx_users_email').on(table.email),
  })
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
