import {
  mysqlTable,
  varchar,
  timestamp,
  mysqlEnum,
  index,
  primaryKey,
} from 'drizzle-orm/mysql-core';

export const conversationMembers = mysqlTable(
  'conversation_members',
  {
    conversationId: varchar('conversation_id', { length: 36 }).notNull(),
    userId: varchar('user_id', { length: 36 }).notNull(),
    role: mysqlEnum('role', ['super_admin', 'admin', 'member'])
      .notNull()
      .default('member'),
    mutedUntil: timestamp('muted_until'),
    joinedAt: timestamp('joined_at').notNull().defaultNow(),
    addedBy: varchar('added_by', { length: 36 }),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.conversationId, table.userId] }),
    userIdx: index('idx_conv_members_user').on(table.userId),
    conversationIdx: index('idx_conv_members_conversation').on(table.conversationId),
  })
);

export type ConversationMember = typeof conversationMembers.$inferSelect;
export type NewConversationMember = typeof conversationMembers.$inferInsert;
