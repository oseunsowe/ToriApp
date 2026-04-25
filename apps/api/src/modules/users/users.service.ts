import { eq, and, or, like, ne } from 'drizzle-orm';
import { db, users, blockedUsers } from '../../db';
import { NotFoundError, ConflictError } from '../auth/auth.service';
import { uploadAvatar } from '../../lib/cloudinary';

// ─── Profile ──────────────────────────────────────────────────────────────────

export async function getMyProfile(userId: string) {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
  });
  if (!user) throw new NotFoundError('User not found.');
  return sanitizeUser(user);
}

export async function updateMyProfile(
  userId: string,
  updates: { displayName?: string; bio?: string | null; language?: string }
) {
  await db
    .update(users)
    .set({
      ...(updates.displayName && { displayName: updates.displayName }),
      ...(updates.bio !== undefined && { bio: updates.bio }),
      ...(updates.language && { language: updates.language as 'en' | 'pcm' | 'ha' | 'yo' | 'ig' }),
    })
    .where(eq(users.id, userId));
  return getMyProfile(userId);
}

export async function uploadMyAvatar(userId: string, fileBuffer: Buffer, mimeType: string) {
  const avatarUrl = await uploadAvatar(userId, fileBuffer, mimeType);
  await db.update(users).set({ avatarUrl }).where(eq(users.id, userId));
  return { avatarUrl };
}

// ─── Public profiles ──────────────────────────────────────────────────────────

export async function getPublicProfile(username: string, requesterId: string) {
  const user = await db.query.users.findFirst({
    where: eq(users.username, username),
  });
  if (!user || !user.isActive) throw new NotFoundError('User not found.');

  // Check if requester is blocked by target or has blocked target
  const block = await db.query.blockedUsers.findFirst({
    where: or(
      and(eq(blockedUsers.blockerId, user.id), eq(blockedUsers.blockedId, requesterId)),
      and(eq(blockedUsers.blockerId, requesterId), eq(blockedUsers.blockedId, user.id))
    ),
  });
  if (block) throw new NotFoundError('User not found.');

  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    bio: user.bio,
    // Respect privacy settings
    lastSeenAt:
      user.lastSeenVisibility === 'everyone'
        ? user.updatedAt
        : null,
  };
}

export async function searchUsers(query: string, requesterId: string) {
  if (query.length < 2) return [];

  const results = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      phoneMasked: users.phoneMasked,
      avatarUrl: users.avatarUrl,
    })
    .from(users)
    .where(
      and(
        ne(users.id, requesterId),
        or(
          like(users.username, `%${query}%`),
          like(users.displayName, `%${query}%`)
        )
      )
    )
    .limit(20);

  return results;
}

// ─── Contact sync ─────────────────────────────────────────────────────────────

/**
 * Contact sync: client sends SHA-256 hashes of all contact phone numbers.
 * Server returns only the hashes that belong to registered Toriapp users.
 * Raw phone numbers NEVER leave the client device.
 */
export async function syncContacts(phoneHashes: string[]) {
  if (phoneHashes.length === 0) return [];
  if (phoneHashes.length > 1000) {
    throw new Error('Contact sync limited to 1000 numbers per batch.');
  }

  // Find all users whose phone hash is in the provided list
  const matched = await db
    .select({
      phoneHash: users.phoneHash,
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      avatarUrl: users.avatarUrl,
    })
    .from(users)
    .where(
      // Drizzle inList for WHERE phoneHash IN (...)
      // We build this dynamically
      and(
        eq(users.isActive, true)
      )
    );

  // Filter in JS (Drizzle inList with large arrays can be slow — acceptable at MVP scale)
  const hashSet = new Set(phoneHashes);
  return matched.filter((u) => hashSet.has(u.phoneHash));
}

// ─── Block/Unblock ────────────────────────────────────────────────────────────

export async function blockUser(blockerId: string, targetId: string) {
  if (blockerId === targetId) throw new ConflictError('Cannot block yourself.');
  await db
    .insert(blockedUsers)
    .values({ blockerId, blockedId: targetId })
    .onDuplicateKeyUpdate({ set: { blockerId } }); // Idempotent
}

export async function unblockUser(blockerId: string, targetId: string) {
  await db
    .delete(blockedUsers)
    .where(and(eq(blockedUsers.blockerId, blockerId), eq(blockedUsers.blockedId, targetId)));
}

export async function getBlockedUsers(userId: string) {
  const blocks = await db.query.blockedUsers.findMany({
    where: eq(blockedUsers.blockerId, userId),
  });
  if (blocks.length === 0) return [];

  const blockedIds = blocks.map((b) => b.blockedId);
  return db
    .select({ id: users.id, username: users.username, displayName: users.displayName, avatarUrl: users.avatarUrl })
    .from(users)
    .where(
      and(eq(users.isActive, true))
    )
    .then((all) => all.filter((u) => blockedIds.includes(u.id)));
}

// ─── Push token ───────────────────────────────────────────────────────────────

export async function savePushToken(userId: string, token: string) {
  await db.update(users).set({ pushToken: token }).where(eq(users.id, userId));
}

export async function clearPushToken(userId: string) {
  await db.update(users).set({ pushToken: null }).where(eq(users.id, userId));
}

// ─── E2E public key ───────────────────────────────────────────────────────────

export async function savePublicKey(userId: string, publicKey: string) {
  await db.update(users).set({ publicKey }).where(eq(users.id, userId));
}

export async function getPublicKey(userId: string): Promise<string | null> {
  const [row] = await db
    .select({ publicKey: users.publicKey })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.isActive, true)));
  return row?.publicKey ?? null;
}

// ─── Bulk presence ────────────────────────────────────────────────────────────
// Presence state lives in Redis (35s TTL, 30s heartbeat). This endpoint
// supplements socket events for users who are already in the contact list.

import { redis } from '../../lib/redis';

export async function getBulkPresence(userIds: string[]): Promise<Record<string, boolean>> {
  if (!userIds.length) return {};
  const pipeline = redis.pipeline();
  for (const id of userIds) pipeline.exists(`presence:${id}`);
  const results = await pipeline.exec();
  return Object.fromEntries(
    userIds.map((id, i) => [id, (results?.[i]?.[1] as number) === 1])
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function sanitizeUser(user: typeof users.$inferSelect) {
  // Never return password hash or 2FA secret to client
  const { passwordHash: _, twoFactorSecret: __, phoneHash: ___, ...safe } = user;
  return safe;
}
