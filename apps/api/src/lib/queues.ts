import Bull from 'bull';
import { eq, lte, and } from 'drizzle-orm';
import { purgeExpiredStories } from '../modules/stories/stories.service';
import { processAutoDeductions } from '../modules/ajo/ajo.service';
import { executeAccountDeletion } from '../modules/privacy/deletion.service';
import { db, dataDeletionRequests } from '../db';

const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';

// ─── Story expiry cron ────────────────────────────────────────────────────────

export const storyExpiryQueue = new Bull('story-expiry', redisUrl, {
  defaultJobOptions: { removeOnComplete: true, removeOnFail: 50 },
});

storyExpiryQueue.process(async () => {
  const count = await purgeExpiredStories();
  if (count > 0) console.log(`[Stories] Purged ${count} expired stories`);
});

// ─── Ajo auto-deduction cron ──────────────────────────────────────────────────

export const ajoDeductionQueue = new Bull('ajo-deductions', redisUrl, {
  defaultJobOptions: { removeOnComplete: true, removeOnFail: 50 },
});

ajoDeductionQueue.process(async () => {
  const count = await processAutoDeductions();
  if (count > 0) console.log(`[Ajo] Processed auto-deductions for ${count} groups`);
});

// ─── Account deletion cron ────────────────────────────────────────────────────

export const accountDeletionQueue = new Bull('account-deletion', redisUrl, {
  defaultJobOptions: { removeOnComplete: true, removeOnFail: 50 },
});

accountDeletionQueue.process(async () => {
  const now = new Date();
  const pending = await db
    .select({ userId: dataDeletionRequests.userId })
    .from(dataDeletionRequests)
    .where(
      and(
        lte(dataDeletionRequests.scheduledAt, now),
        eq(dataDeletionRequests.status, 'pending')
      )
    );

  let executed = 0;
  for (const req of pending) {
    try {
      await executeAccountDeletion(req.userId);
      executed++;
    } catch (err) {
      console.error(`[Deletion] Failed to delete account for ${req.userId}:`, err);
    }
  }

  if (executed > 0) console.log(`[Deletion] Executed account deletion for ${executed} users`);
  return executed;
});

// ─── Bootstrap all crons ──────────────────────────────────────────────────────

export async function startCronJobs() {
  // Story expiry: every 15 minutes
  await storyExpiryQueue.removeRepeatable({ cron: '*/15 * * * *' });
  await storyExpiryQueue.add({}, { repeat: { cron: '*/15 * * * *' } });
  console.log('[Cron] Story expiry job scheduled (every 15 min)');

  // Ajo auto-deductions: every hour (checks nextDueAt internally)
  await ajoDeductionQueue.removeRepeatable({ cron: '0 * * * *' });
  await ajoDeductionQueue.add({}, { repeat: { cron: '0 * * * *' } });
  console.log('[Cron] Ajo auto-deduction job scheduled (hourly)');

  // Account deletion: every hour (executes scheduled deletions)
  await accountDeletionQueue.removeRepeatable({ cron: '0 * * * *' });
  await accountDeletionQueue.add({}, { repeat: { cron: '0 * * * *' } });
  console.log('[Cron] Account deletion job scheduled (hourly)');
}
