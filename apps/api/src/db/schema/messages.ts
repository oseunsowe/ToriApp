import {
  mysqlTable,
  varchar,
  boolean,
  timestamp,
  mysqlEnum,
  index,
  longtext,
} from 'drizzle-orm/mysql-core';

export const messages = mysqlTable(
  'messages',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    conversationId: varchar('conversation_id', { length: 36 }).notNull(),
    senderId: varchar('sender_id', { length: 36 }).notNull(),
    type: mysqlEnum('type', [
      'text',
      'image',
      'video',
      'audio',
      'voice_note',
      'document',
      'location',
      'payment',
      'system',
    ])
      .notNull()
      .default('text'),
    // CIPHERTEXT ONLY — server never stores plaintext. AES-256-GCM encrypted by client.
    ciphertext: longtext('ciphertext'), // null for deleted-for-everyone
    // Threading
    replyToId: varchar('reply_to_id', { length: 36 }),
    forwardedFromId: varchar('forwarded_from_id', { length: 36 }),
    // Soft deletes
    deletedForEveryone: boolean('deleted_for_everyone').notNull().default(false),
    deletedAt: timestamp('deleted_at'), // set when deleted for everyone
    // System messages are plaintext (e.g., "Alice joined the group")
    systemText: varchar('system_text', { length: 500 }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
  },
  (table) => ({
    // Critical composite index for pagination
    conversationTimeIdx: index('idx_messages_conversation').on(
      table.conversationId,
      table.createdAt
    ),
    senderIdx: index('idx_messages_sender').on(table.senderId),
    replyToIdx: index('idx_messages_reply_to').on(table.replyToId),
  })
);

export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;
