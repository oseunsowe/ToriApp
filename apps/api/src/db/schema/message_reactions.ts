import {
  mysqlTable,
  varchar,
  timestamp,
  index,
  primaryKey,
} from 'drizzle-orm/mysql-core';

export const messageReactions = mysqlTable(
  'message_reactions',
  {
    messageId: varchar('message_id', { length: 36 }).notNull(),
    userId: varchar('user_id', { length: 36 }).notNull(),
    emoji: varchar('emoji', { length: 8 }).notNull(), // Single emoji, max 2 chars + ZWJ sequences
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.messageId, table.userId] }), // One reaction per user per message
    messageIdx: index('idx_reactions_message').on(table.messageId),
    userIdx: index('idx_reactions_user').on(table.userId),
  })
);

export type MessageReaction = typeof messageReactions.$inferSelect;
export type NewMessageReaction = typeof messageReactions.$inferInsert;
