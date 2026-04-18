import {
  mysqlTable,
  varchar,
  boolean,
  timestamp,
  int,
  mysqlEnum,
  index,
} from 'drizzle-orm/mysql-core';

export const conversations = mysqlTable(
  'conversations',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    type: mysqlEnum('type', ['direct', 'group', 'broadcast', 'ajo'])
      .notNull()
      .default('direct'),
    name: varchar('name', { length: 100 }), // Required for group/broadcast/ajo
    avatarUrl: varchar('avatar_url', { length: 500 }),
    description: varchar('description', { length: 500 }),
    createdBy: varchar('created_by', { length: 36 }).notNull(),
    // Group settings
    whoCanSend: mysqlEnum('who_can_send', ['everyone', 'admins_only'])
      .notNull()
      .default('everyone'),
    whoCanAddMembers: mysqlEnum('who_can_add_members', ['everyone', 'admins_only'])
      .notNull()
      .default('everyone'),
    inviteLinkToken: varchar('invite_link_token', { length: 64 }).unique(),
    inviteLinkExpiresAt: timestamp('invite_link_expires_at'),
    memberCount: int('member_count').notNull().default(0),
    lastMessageAt: timestamp('last_message_at'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
  },
  (table) => ({
    typeIdx: index('idx_conversations_type').on(table.type),
    lastMessageIdx: index('idx_conversations_last_message').on(table.lastMessageAt),
    createdByIdx: index('idx_conversations_created_by').on(table.createdBy),
  })
);

export type Conversation = typeof conversations.$inferSelect;
export type NewConversation = typeof conversations.$inferInsert;
