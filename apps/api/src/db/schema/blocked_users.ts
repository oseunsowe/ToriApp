import {
  mysqlTable,
  varchar,
  timestamp,
  index,
  primaryKey,
} from 'drizzle-orm/mysql-core';

export const blockedUsers = mysqlTable(
  'blocked_users',
  {
    blockerId: varchar('blocker_id', { length: 36 }).notNull(),
    blockedId: varchar('blocked_id', { length: 36 }).notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.blockerId, table.blockedId] }),
    blockerIdx: index('idx_blocked_blocker').on(table.blockerId),
    blockedIdx: index('idx_blocked_blocked').on(table.blockedId),
  })
);

export type BlockedUser = typeof blockedUsers.$inferSelect;
export type NewBlockedUser = typeof blockedUsers.$inferInsert;
