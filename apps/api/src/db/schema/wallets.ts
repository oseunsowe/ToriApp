import {
  mysqlTable,
  varchar,
  boolean,
  timestamp,
  bigint,
  uniqueIndex,
} from 'drizzle-orm/mysql-core';

// ALL monetary values in KOBO (1 NGN = 100 KOBO). NEVER use floats.
export const wallets = mysqlTable(
  'wallets',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    userId: varchar('user_id', { length: 36 }).notNull().unique(),
    // Balance in KOBO. bigint because ₦1,000,000,000 = 100,000,000,000 kobo (exceeds int)
    balanceKobo: bigint('balance_kobo', { mode: 'number' }).notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    // Virtual account details (from Paystack/Flutterwave)
    virtualAccountBank: varchar('virtual_account_bank', { length: 50 }),
    virtualAccountNumber: varchar('virtual_account_number', { length: 20 }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
  },
  (table) => ({
    userIdx: uniqueIndex('idx_wallets_user').on(table.userId),
  })
);

export type Wallet = typeof wallets.$inferSelect;
export type NewWallet = typeof wallets.$inferInsert;
