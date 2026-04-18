import {
  mysqlTable,
  varchar,
  timestamp,
  int,
  mysqlEnum,
  index,
  json,
} from 'drizzle-orm/mysql-core';

export const statusPosts = mysqlTable(
  'status_posts',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    userId: varchar('user_id', { length: 36 }).notNull(),
    type: mysqlEnum('type', ['text', 'image', 'video']).notNull(),
    // Content — same E2E encryption as messages
    ciphertext: varchar('ciphertext', { length: 5000 }),
    mediaUrl: varchar('media_url', { length: 500 }),
    thumbnailUrl: varchar('thumbnail_url', { length: 500 }),
    // Background color for text statuses (hex string)
    bgColor: varchar('bg_color', { length: 7 }).default('#1A1A1A'),
    viewCount: int('view_count').notNull().default(0),
    // Array of userIds who have seen this status
    seenBy: json('seen_by').notNull().$type<string[]>().default([]),
    // Privacy: who can see this status
    visibility: mysqlEnum('visibility', ['everyone', 'contacts', 'custom'])
      .notNull()
      .default('contacts'),
    // Stories expire after 24 hours — indexed for cron cleanup
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => ({
    userIdx: index('idx_status_user').on(table.userId, table.createdAt),
    expiresIdx: index('idx_status_expires').on(table.expiresAt),
  })
);

export type StatusPost = typeof statusPosts.$inferSelect;
export type NewStatusPost = typeof statusPosts.$inferInsert;
