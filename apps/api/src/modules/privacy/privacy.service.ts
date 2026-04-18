import { eq, and, gt, desc } from 'drizzle-orm';
import { db, users, userSessions, messages, statusPosts, transactions, dataDeletionRequests, dataDownloadRequests } from '../../db';
import { deleteSession } from '../auth/auth.service';

// ─── Privacy summary ──────────────────────────────────────────────────────────

export async function getPrivacySummary(userId: string) {
  const [user, sessionCount, messageCount, storyCount] = await Promise.all([
    db.query.users.findFirst({ where: eq(users.id, userId) }),
    db.query.userSessions.findMany({ where: and(eq(userSessions.userId, userId), gt(userSessions.expiresAt, new Date())) }),
    db.select({ id: messages.id }).from(messages).where(eq(messages.senderId, userId)),
    db.select({ id: statusPosts.id }).from(statusPosts).where(eq(statusPosts.userId, userId)),
  ]);

  return {
    dataStored: {
      profile: {
        displayName: user?.displayName,
        username: user?.username,
        hasAvatar: !!user?.avatarUrl,
        hasBio: !!user?.bio,
        language: user?.language,
      },
      messages: {
        count: messageCount.length,
        note: 'Message content is encrypted. Server cannot read it.',
      },
      stories: { count: storyCount.length },
      activeSessions: sessionCount.length,
    },
    privacySettings: {
      lastSeenVisibility: user?.lastSeenVisibility,
      profilePhotoVisibility: user?.profilePhotoVisibility,
    },
    dataRights: {
      canExport: true,
      canDelete: true,
      gracePeriodDays: 7,
      deletionIsPermanent: true,
      encryptionNote: 'End-to-end encryption means only you can read your messages.',
    },
  };
}

// ─── Privacy settings update ──────────────────────────────────────────────────

interface PrivacySettings {
  lastSeenVisibility?: 'everyone' | 'contacts' | 'nobody';
  profilePhotoVisibility?: 'everyone' | 'contacts' | 'nobody';
}

export async function updatePrivacySettings(userId: string, settings: PrivacySettings) {
  await db.update(users).set(settings).where(eq(users.id, userId));
}

// ─── Session list + remote logout ─────────────────────────────────────────────

export async function listActiveSessions(userId: string) {
  return db.query.userSessions.findMany({
    where: and(eq(userSessions.userId, userId), gt(userSessions.expiresAt, new Date())),
    columns: { tokenHash: false },
  });
}

export async function remoteLogout(userId: string, sessionId: string) {
  await deleteSession(userId, sessionId);
}

// ─── Audit log ────────────────────────────────────────────────────────────────

/**
 * Returns a chronological log of privacy-sensitive events for the user:
 * logins, data exports, deletion requests, and wallet transactions.
 * IP addresses are never included in the response.
 */
export async function getAuditLog(userId: string, limit = 50) {
  const [sessions, exports, deletions, txns] = await Promise.all([
    db.query.userSessions.findMany({
      where: eq(userSessions.userId, userId),
      columns: { id: true, deviceName: true, createdAt: true, tokenHash: false, ipAddress: false },
      orderBy: [desc(userSessions.createdAt)],
    }),
    db.query.dataDownloadRequests.findMany({
      where: eq(dataDownloadRequests.userId, userId),
      orderBy: [desc(dataDownloadRequests.createdAt)],
    }),
    db.query.dataDeletionRequests.findMany({
      where: eq(dataDeletionRequests.userId, userId),
      orderBy: [desc(dataDeletionRequests.createdAt)],
    }),
    db.query.transactions.findMany({
      where: eq(transactions.walletId, userId), // walletId resolved from userId
      columns: { id: true, type: true, amountKobo: true, description: true, createdAt: true },
      orderBy: [desc(transactions.createdAt)],
    }),
  ]);

  const events = [
    ...sessions.map((s) => ({
      type: 'login' as const,
      description: `Login from ${s.deviceName ?? 'unknown device'}`,
      at: s.createdAt,
    })),
    ...exports.map((e) => ({
      type: 'data_export' as const,
      description: `Data export requested — status: ${e.status}`,
      at: e.createdAt,
    })),
    ...deletions.map((d) => ({
      type: 'deletion_request' as const,
      description: `Account deletion requested — status: ${d.status}`,
      at: d.createdAt,
    })),
    ...txns.map((t) => ({
      type: 'transaction' as const,
      description: `${t.type === 'credit' ? 'Received' : 'Sent'} ₦${(t.amountKobo / 100).toLocaleString()} — ${t.description ?? ''}`,
      at: t.createdAt,
    })),
  ]
    .sort((a, b) => new Date(b.at ?? 0).getTime() - new Date(a.at ?? 0).getTime())
    .slice(0, limit);

  return events;
}
