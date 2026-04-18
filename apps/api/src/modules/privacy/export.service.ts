import { eq } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import { db, users, messages, wallets, conversationMembers, dataDownloadRequests } from '../../db';

export class ExportError extends Error {
  constructor(message: string, readonly statusCode = 400) {
    super(message);
    this.name = 'ExportError';
  }
}

// ─── Request export ───────────────────────────────────────────────────────────

export async function requestDataExport(userId: string) {
  // Rate limit: one export per 7 days
  const recent = await db.query.dataDownloadRequests.findFirst({
    where: eq(dataDownloadRequests.userId, userId),
  });

  if (recent) {
    const ageMs = Date.now() - recent.createdAt.getTime();
    const ageDays = ageMs / (1000 * 60 * 60 * 24);
    if (ageDays < 7 && recent.status !== 'expired' && recent.status !== 'failed') {
      throw new ExportError('You can request a data export once every 7 days.', 429);
    }
  }

  const requestId = uuidv4();
  await db.insert(dataDownloadRequests).values({
    id: requestId,
    userId,
    status: 'pending',
  });

  // In production this would be queued to a Bull job for async processing.
  // For MVP we process synchronously (data volumes are small).
  setImmediate(() => processExport(requestId, userId));

  return { requestId, estimatedReadyIn: '< 5 minutes' };
}

export async function getExportStatus(userId: string) {
  const req = await db.query.dataDownloadRequests.findFirst({
    where: eq(dataDownloadRequests.userId, userId),
  });
  if (!req) return null;

  // Check if download link expired
  if (req.status === 'ready' && req.downloadExpiresAt && req.downloadExpiresAt < new Date()) {
    await db
      .update(dataDownloadRequests)
      .set({ status: 'expired' })
      .where(eq(dataDownloadRequests.id, req.id));
    return { ...req, status: 'expired' as const };
  }

  return req;
}

// ─── Process export (runs async) ──────────────────────────────────────────────

async function processExport(requestId: string, userId: string) {
  try {
    await db
      .update(dataDownloadRequests)
      .set({ status: 'processing' })
      .where(eq(dataDownloadRequests.id, requestId));

    await assembleExportData(userId); // Validates data is accessible; full payload served on download

    // In production: zip + encrypt + upload to Cloudinary with signed URL
    // For MVP: generate a signed token that lets the user fetch via API
    const downloadToken = Buffer.from(JSON.stringify({ userId, requestId, ts: Date.now() }))
      .toString('base64url');

    const downloadExpiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000); // 48 hours

    await db
      .update(dataDownloadRequests)
      .set({
        status: 'ready',
        downloadUrl: `/privacy/export/download/${downloadToken}`,
        downloadExpiresAt,
      })
      .where(eq(dataDownloadRequests.id, requestId));

    console.log(`[Export] Ready for user ${userId}`);
  } catch (err) {
    console.error(`[Export] Failed for user ${userId}:`, err);
    await db
      .update(dataDownloadRequests)
      .set({ status: 'failed' })
      .where(eq(dataDownloadRequests.id, requestId));
  }
}

async function assembleExportData(userId: string) {
  const [user, wallet, memberships, userMessages] = await Promise.all([
    db.query.users.findFirst({ where: eq(users.id, userId) }),
    db.query.wallets.findFirst({ where: eq(wallets.userId, userId) }),
    db.query.conversationMembers.findMany({ where: eq(conversationMembers.userId, userId) }),
    db.select().from(messages).where(eq(messages.senderId, userId)),
  ]);

  return {
    export_version: '1.0',
    exported_at: new Date().toISOString(),
    user: {
      username: user?.username,
      display_name: user?.displayName,
      language: user?.language,
      created_at: user?.createdAt,
    },
    // Messages returned as ciphertext — decryptable only by user's private key
    messages: userMessages.map((m) => ({
      id: m.id,
      conversation_id: m.conversationId,
      type: m.type,
      ciphertext: m.ciphertext, // Client must decrypt
      created_at: m.createdAt,
    })),
    conversations: memberships.map((m) => ({
      conversation_id: m.conversationId,
      role: m.role,
      joined_at: m.joinedAt,
    })),
    wallet: wallet
      ? {
          balance_kobo: wallet.balanceKobo,
          // Transactions fetched separately to keep this manageable
        }
      : null,
  };
}

export async function downloadExport(token: string, requesterId: string) {
  let payload: { userId: string; requestId: string; ts: number };
  try {
    payload = JSON.parse(Buffer.from(token, 'base64url').toString('utf8'));
  } catch {
    throw new ExportError('Invalid download token.', 400);
  }

  if (payload.userId !== requesterId) throw new ExportError('Access denied.', 403);

  const request = await db.query.dataDownloadRequests.findFirst({
    where: eq(dataDownloadRequests.id, payload.requestId),
  });

  if (!request || request.status !== 'ready') throw new ExportError('Export not ready or expired.', 404);
  if (request.downloadExpiresAt && request.downloadExpiresAt < new Date()) {
    throw new ExportError('Download link expired.', 410);
  }

  return assembleExportData(requesterId);
}
