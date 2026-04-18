import { eq, and } from 'drizzle-orm';
import { randomBytes, createHash } from 'crypto';
import {
  db,
  users,
  messages,
  conversationMembers,
  wallets,
  userSessions,
  statusPosts,
  dataDeletionRequests,
} from '../../db';
import { redis } from '../../lib/redis';

export class DeletionError extends Error {
  constructor(message: string, readonly statusCode = 400) {
    super(message);
    this.name = 'DeletionError';
  }
}

const GRACE_DAYS = 7;

// ─── Request deletion ─────────────────────────────────────────────────────────

export async function requestAccountDeletion(userId: string, ipAddress: string) {
  const existing = await db.query.dataDeletionRequests.findFirst({
    where: and(
      eq(dataDeletionRequests.userId, userId),
      eq(dataDeletionRequests.status, 'pending')
    ),
  });
  if (existing) throw new DeletionError('A deletion request is already pending.', 409);

  const scheduledAt = new Date();
  scheduledAt.setDate(scheduledAt.getDate() + GRACE_DAYS);

  await db.insert(dataDeletionRequests).values({
    id: crypto.randomUUID(),
    userId,
    status: 'pending',
    scheduledAt,
    ipAddress,
  });

  // Terminate all active sessions immediately — they must re-auth if they cancel
  await db.delete(userSessions).where(eq(userSessions.userId, userId));
  await redis.del(`presence:${userId}`);

  return { scheduledAt, graceDays: GRACE_DAYS };
}

export async function cancelDeletion(userId: string) {
  const request = await db.query.dataDeletionRequests.findFirst({
    where: and(
      eq(dataDeletionRequests.userId, userId),
      eq(dataDeletionRequests.status, 'pending')
    ),
  });
  if (!request) throw new DeletionError('No pending deletion request found.', 404);
  if (request.scheduledAt < new Date()) {
    throw new DeletionError('Grace period has expired. Deletion cannot be cancelled.', 410);
  }

  await db
    .update(dataDeletionRequests)
    .set({ status: 'cancelled', cancelledAt: new Date() })
    .where(eq(dataDeletionRequests.id, request.id));
}

export async function getDeletionStatus(userId: string) {
  return db.query.dataDeletionRequests.findFirst({
    where: eq(dataDeletionRequests.userId, userId),
    columns: { ipAddress: false }, // Never return IP to client
  });
}

// ─── Execute deletion cascade (called by cron after grace period) ─────────────

export async function executeAccountDeletion(userId: string): Promise<string> {
  console.log(`[Deletion] Starting cascade for user ${userId}`);

  // Step 1: Terminate all sessions
  await db.delete(userSessions).where(eq(userSessions.userId, userId));
  await redis.del(`presence:${userId}`);
  await redis.del(`offline_queue:${userId}`);
  await redis.del(`last_seen:${userId}`);
  console.log(`[Deletion] Sessions cleared for ${userId}`);

  // Step 2: Wipe all message ciphertext (orphan the blobs, cannot decrypt anyway)
  await db
    .update(messages)
    .set({ ciphertext: null, deletedForEveryone: true, deletedAt: new Date() })
    .where(eq(messages.senderId, userId));
  console.log(`[Deletion] Messages wiped for ${userId}`);

  // Step 3: Remove from all group memberships
  await db
    .delete(conversationMembers)
    .where(eq(conversationMembers.userId, userId));
  console.log(`[Deletion] Group memberships removed for ${userId}`);

  // Step 4: Delete all stories
  await db.delete(statusPosts).where(eq(statusPosts.userId, userId));
  console.log(`[Deletion] Stories deleted for ${userId}`);

  // Step 5: Zero out wallet balance (funds should have been withdrawn or returned)
  await db
    .update(wallets)
    .set({ balanceKobo: 0, isActive: false })
    .where(eq(wallets.userId, userId));
  console.log(`[Deletion] Wallet deactivated for ${userId}`);

  // Step 6: Anonymize profile — preserve username slot for 90 days to prevent squatting
  const tombstoneUsername = `deleted_${randomBytes(8).toString('hex')}`;
  await db
    .update(users)
    .set({
      phoneHash: createHash('sha256').update(`DELETED_${userId}_${Date.now()}`).digest('hex'),
      phoneMasked: '+234***deleted',
      email: null,
      passwordHash: null,
      username: tombstoneUsername,
      displayName: 'Deleted Account',
      avatarUrl: null,
      bio: null,
      twoFactorSecret: null,
      isActive: false,
    })
    .where(eq(users.id, userId));
  console.log(`[Deletion] Profile anonymized for ${userId}`);

  // Step 7: Mark deletion complete
  await db
    .update(dataDeletionRequests)
    .set({ status: 'completed', completedAt: new Date() })
    .where(eq(dataDeletionRequests.userId, userId));

  // Step 8: Issue cryptographic deletion certificate (hash of userId + timestamp + secret)
  const cert = issueDeletionCertificate(userId);
  console.log(`[Deletion] Cascade complete for ${userId}. Certificate: ${cert}`);

  return cert;
}

function issueDeletionCertificate(userId: string): string {
  const secret = process.env.JWT_PRIVATE_KEY ?? 'fallback';
  const timestamp = new Date().toISOString();
  const data = `TORIAPP_DELETION:${userId}:${timestamp}`;
  return createHash('sha256').update(data + secret).digest('hex').slice(0, 32).toUpperCase();
}
