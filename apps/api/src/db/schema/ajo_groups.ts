import {
  mysqlTable,
  varchar,
  timestamp,
  mysqlEnum,
  bigint,
  int,
  json,
  index,
} from 'drizzle-orm/mysql-core';

export const ajoGroups = mysqlTable(
  'ajo_groups',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    conversationId: varchar('conversation_id', { length: 36 }).notNull().unique(),
    name: varchar('name', { length: 100 }).notNull(),
    contributionAmountKobo: bigint('contribution_amount_kobo', { mode: 'number' }).notNull(),
    cycle: mysqlEnum('cycle', ['daily', 'weekly', 'monthly']).notNull().default('monthly'),
    totalMembers: int('total_members').notNull(),
    // JSON array of userId strings in payout rotation order
    // e.g. ["uuid-1", "uuid-2", "uuid-3"]
    rotationOrder: json('rotation_order').notNull().$type<string[]>(),
    currentRound: int('current_round').notNull().default(0), // 0-indexed
    status: mysqlEnum('status', ['pending', 'active', 'completed', 'paused', 'dissolved'])
      .notNull()
      .default('pending'),
    nextDueAt: timestamp('next_due_at'),
    createdBy: varchar('created_by', { length: 36 }).notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
  },
  (table) => ({
    conversationIdx: index('idx_ajo_conversation').on(table.conversationId),
    statusIdx: index('idx_ajo_status').on(table.status),
    nextDueIdx: index('idx_ajo_next_due').on(table.nextDueAt),
  })
);

// Track individual contributions per round
export const ajoContributions = mysqlTable(
  'ajo_contributions',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    ajoGroupId: varchar('ajo_group_id', { length: 36 }).notNull(),
    userId: varchar('user_id', { length: 36 }).notNull(),
    round: int('round').notNull(),
    amountKobo: bigint('amount_kobo', { mode: 'number' }).notNull(),
    transactionId: varchar('transaction_id', { length: 36 }).notNull().unique(),
    paidAt: timestamp('paid_at').notNull().defaultNow(),
  },
  (table) => ({
    ajoUserRoundIdx: index('idx_ajo_contrib_group_user_round').on(
      table.ajoGroupId,
      table.userId,
      table.round
    ),
  })
);

export type AjoGroup = typeof ajoGroups.$inferSelect;
export type NewAjoGroup = typeof ajoGroups.$inferInsert;
export type AjoContribution = typeof ajoContributions.$inferSelect;
export type NewAjoContribution = typeof ajoContributions.$inferInsert;
