import {
  mysqlTable,
  varchar,
  timestamp,
  mysqlEnum,
  bigint,
  index,
  uniqueIndex,
  json,
} from 'drizzle-orm/mysql-core';

export const transactions = mysqlTable(
  'transactions',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    // Idempotency key — UNIQUE. Use before inserting to prevent double-spend.
    reference: varchar('reference', { length: 100 }).notNull().unique(),
    walletId: varchar('wallet_id', { length: 36 }).notNull(),
    type: mysqlEnum('type', ['credit', 'debit']).notNull(),
    status: mysqlEnum('status', ['pending', 'success', 'failed', 'reversed'])
      .notNull()
      .default('pending'),
    // All amounts in KOBO
    amountKobo: bigint('amount_kobo', { mode: 'number' }).notNull(),
    balanceBeforeKobo: bigint('balance_before_kobo', { mode: 'number' }).notNull(),
    balanceAfterKobo: bigint('balance_after_kobo', { mode: 'number' }).notNull(),
    description: varchar('description', { length: 255 }).notNull(),
    // Optional context
    recipientId: varchar('recipient_id', { length: 36 }), // for P2P transfers
    conversationId: varchar('conversation_id', { length: 36 }), // for in-chat payments
    // Arbitrary metadata (gateway response, note, etc.)
    metadata: json('metadata'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
  },
  (table) => ({
    referenceIdx: uniqueIndex('idx_transactions_reference').on(table.reference),
    walletIdx: index('idx_transactions_wallet').on(table.walletId, table.createdAt),
    recipientIdx: index('idx_transactions_recipient').on(table.recipientId),
    statusIdx: index('idx_transactions_status').on(table.status),
  })
);

export type Transaction = typeof transactions.$inferSelect;
export type NewTransaction = typeof transactions.$inferInsert;
