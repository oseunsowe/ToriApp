import {
  mysqlTable,
  varchar,
  timestamp,
  mysqlEnum,
  index,
} from 'drizzle-orm/mysql-core';

// 7-day grace period before account + all data is permanently deleted (NDPC compliance)
export const dataDeletionRequests = mysqlTable(
  'data_deletion_requests',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    userId: varchar('user_id', { length: 36 }).notNull().unique(), // One active request per user
    status: mysqlEnum('status', ['pending', 'processing', 'completed', 'cancelled'])
      .notNull()
      .default('pending'),
    // Deletion executes at scheduledAt — user can cancel before this
    scheduledAt: timestamp('scheduled_at').notNull(), // createdAt + 7 days
    completedAt: timestamp('completed_at'),
    cancelledAt: timestamp('cancelled_at'),
    ipAddress: varchar('ip_address', { length: 45 }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => ({
    userIdx: index('idx_deletion_user').on(table.userId),
    scheduledIdx: index('idx_deletion_scheduled').on(table.scheduledAt, table.status),
  })
);

// GDPR/NDPC data portability — user can download all their data
export const dataDownloadRequests = mysqlTable(
  'data_download_requests',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    userId: varchar('user_id', { length: 36 }).notNull(),
    status: mysqlEnum('status', ['pending', 'processing', 'ready', 'expired', 'failed'])
      .notNull()
      .default('pending'),
    downloadUrl: varchar('download_url', { length: 500 }), // Signed Cloudinary URL
    // Download link expires 48 hours after ready
    downloadExpiresAt: timestamp('download_expires_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
  },
  (table) => ({
    userIdx: index('idx_download_user').on(table.userId, table.createdAt),
    statusIdx: index('idx_download_status').on(table.status),
  })
);

export type DataDeletionRequest = typeof dataDeletionRequests.$inferSelect;
export type NewDataDeletionRequest = typeof dataDeletionRequests.$inferInsert;
export type DataDownloadRequest = typeof dataDownloadRequests.$inferSelect;
export type NewDataDownloadRequest = typeof dataDownloadRequests.$inferInsert;
