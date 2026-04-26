import { eq, and, desc, lt, inArray, ne } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import { db, messages, conversations, conversationMembers, messageReactions, users } from '../../db';
import { redis } from '../../lib/redis';
import type {
  MessageSendPayload,
  WireMessage,
  MessageStatusUpdate,
} from './messaging.types';

const OFFLINE_QUEUE_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days

// ─── Presence ─────────────────────────────────────────────────────────────────

export async function setOnline(userId: string): Promise<void> {
  // Key expires in 35s. Client sends heartbeat every 30s to keep alive.
  await redis.setex(`presence:${userId}`, 35, '1');
}

export async function setOffline(userId: string): Promise<void> {
  await redis.del(`presence:${userId}`);
  // Record last-seen timestamp for display
  await redis.set(`last_seen:${userId}`, new Date().toISOString());
}

export async function isOnline(userId: string): Promise<boolean> {
  return (await redis.exists(`presence:${userId}`)) === 1;
}

export async function getLastSeen(userId: string): Promise<string | null> {
  return redis.get(`last_seen:${userId}`);
}

// ─── Conversations list ───────────────────────────────────────────────────────

export async function getConversations(userId: string) {
  const memberships = await db.query.conversationMembers.findMany({
    where: eq(conversationMembers.userId, userId),
  });
  if (!memberships.length) return [];

  const convIds = memberships.map((m) => m.conversationId);

  const convRows = await db.query.conversations.findMany({
    where: inArray(conversations.id, convIds),
  });

  // Fetch latest message + unread count per conversation
  const results = await Promise.all(
    convRows.map(async (conv) => {
      const [lastMsg] = await db
        .select()
        .from(messages)
        .where(and(eq(messages.conversationId, conv.id), eq(messages.deletedForEveryone, false)))
        .orderBy(desc(messages.createdAt))
        .limit(1);

      // Unread count requires a lastReadAt column — deferred to Phase 2 read-receipts feature
      const unreadCount = 0;

      // For DMs, resolve the other participant's display name and avatar
      let name = conv.name ?? 'Unknown';
      let avatarUrl: string | null = conv.avatarUrl ?? null;

      if (conv.type === 'direct') {
        const otherMember = memberships.find(
          (m) => m.conversationId === conv.id && m.userId !== userId
        );
        if (otherMember) {
          const [otherUser] = await db
            .select({ displayName: users.displayName, avatarUrl: users.avatarUrl })
            .from(users)
            .where(eq(users.id, otherMember.userId));
          if (otherUser) {
            name = otherUser.displayName;
            avatarUrl = otherUser.avatarUrl ?? null;
          }
        }
      }

      const isOnline = conv.type === 'direct'
        ? await redis.exists(`presence:${memberships.find((m) => m.conversationId === conv.id && m.userId !== userId)?.userId ?? ''}`) === 1
        : false;

      return {
        id: conv.id,
        type: conv.type,
        name,
        avatarUrl,
        lastMessageText: lastMsg
          ? (lastMsg.type === 'system' ? (lastMsg.ciphertext ?? '[Encrypted message]') : '[Encrypted message]')
          : null,
        lastMessageAt: lastMsg?.createdAt?.toISOString() ?? conv.createdAt?.toISOString() ?? null,
        unreadCount,
        isOnline,
      };
    })
  );

  return results.sort((a, b) =>
    new Date(b.lastMessageAt ?? 0).getTime() - new Date(a.lastMessageAt ?? 0).getTime()
  );
}

// ─── Create conversation ──────────────────────────────────────────────────────

export async function createConversation(
  creatorId: string,
  params: {
    type: 'direct' | 'group';
    memberIds: string[];
    name?: string;
  }
) {
  const { type, memberIds, name } = params;

  // For DMs: check if conversation already exists between these two users
  if (type === 'direct') {
    const [otherId] = memberIds.filter((id) => id !== creatorId);
    if (!otherId) throw new Error('DM requires exactly one other user.');

    const existingMemberships = await db
      .select({ conversationId: conversationMembers.conversationId })
      .from(conversationMembers)
      .where(eq(conversationMembers.userId, creatorId));

    for (const { conversationId } of existingMemberships) {
      const conv = await db.query.conversations.findFirst({
        where: and(eq(conversations.id, conversationId), eq(conversations.type, 'direct')),
      });
      if (!conv) continue;
      const otherMember = await db.query.conversationMembers.findFirst({
        where: and(
          eq(conversationMembers.conversationId, conversationId),
          eq(conversationMembers.userId, otherId)
        ),
      });
      if (otherMember) return { conversationId, isExisting: true };
    }
  }

  if (type === 'group' && (!name || name.trim().length < 2)) {
    throw new Error('Group name is required (min 2 characters).');
  }

  const convId = uuidv4();
  const allMembers = Array.from(new Set([creatorId, ...memberIds]));

  await db.insert(conversations).values({
    id: convId,
    type,
    name: type === 'group' ? name!.trim() : null,
    createdBy: creatorId,
  });

  await db.insert(conversationMembers).values(
    allMembers.map((uid) => ({
      conversationId: convId,
      userId: uid,
      role: (uid === creatorId ? 'admin' : 'member') as 'admin' | 'member',
    }))
  );

  return { conversationId: convId, isExisting: false };
}

// ─── Conversation room membership ─────────────────────────────────────────────

/**
 * Returns all conversation IDs the user is a member of.
 * Used to join the user's socket to all their rooms on connect.
 */
export async function getUserConversationIds(userId: string): Promise<string[]> {
  const memberships = await db
    .select({ conversationId: conversationMembers.conversationId })
    .from(conversationMembers)
    .where(eq(conversationMembers.userId, userId));
  return memberships.map((m) => m.conversationId);
}

// ─── Message persistence ──────────────────────────────────────────────────────

export async function persistMessage(
  payload: MessageSendPayload,
  senderId: string
): Promise<WireMessage> {
  const id = uuidv4();
  const now = new Date();

  // Verify sender is a member of the conversation
  const membership = await db.query.conversationMembers.findFirst({
    where: and(
      eq(conversationMembers.conversationId, payload.conversationId),
      eq(conversationMembers.userId, senderId)
    ),
  });
  if (!membership) throw new Error('Not a member of this conversation.');

  // Check conversation allows sending (group restrictions)
  const convo = await db.query.conversations.findFirst({
    where: eq(conversations.id, payload.conversationId),
  });
  if (!convo) throw new Error('Conversation not found.');
  if (convo.whoCanSend === 'admins_only' && membership.role === 'member') {
    throw new Error('Only admins can send in this group.');
  }

  await db.insert(messages).values({
    id,
    conversationId: payload.conversationId,
    senderId,
    type: payload.type,
    ciphertext: payload.ciphertext,
    replyToId: payload.replyToId,
    createdAt: now,
    updatedAt: now,
  });

  // Update conversation's lastMessageAt
  await db
    .update(conversations)
    .set({ lastMessageAt: now })
    .where(eq(conversations.id, payload.conversationId));

  return {
    id,
    localId: payload.localId,
    conversationId: payload.conversationId,
    senderId,
    type: payload.type,
    ciphertext: payload.ciphertext,
    replyToId: payload.replyToId,
    deletedForEveryone: false,
    createdAt: now.toISOString(),
  };
}

// ─── Message status ───────────────────────────────────────────────────────────

export async function markDelivered(
  messageId: string,
  _recipientId: string
): Promise<MessageStatusUpdate> {
  const now = new Date();
  const msg = await db.query.messages.findFirst({
    where: eq(messages.id, messageId),
  });
  if (!msg) throw new Error('Message not found.');

  return {
    messageId,
    conversationId: msg.conversationId,
    status: 'delivered',
    updatedAt: now.toISOString(),
  };
}

export async function markRead(
  conversationId: string,
  lastReadMessageId: string,
  _readerId: string
): Promise<MessageStatusUpdate> {
  const now = new Date();
  return {
    messageId: lastReadMessageId,
    conversationId,
    status: 'read',
    updatedAt: now.toISOString(),
  };
}

// ─── Offline queue ────────────────────────────────────────────────────────────

/**
 * Enqueue a message for an offline user.
 * Uses a Redis sorted set keyed by timestamp for ordered delivery.
 */
export async function enqueueOffline(userId: string, message: WireMessage): Promise<void> {
  const queueKey = `offline_queue:${userId}`;
  const score = Date.now();
  await redis.zadd(queueKey, score, JSON.stringify(message));
  // Prune entries older than 30 days
  const cutoff = Date.now() - OFFLINE_QUEUE_TTL_SECONDS * 1000;
  await redis.zremrangebyscore(queueKey, '-inf', cutoff);
  // Set TTL on the key itself
  await redis.expire(queueKey, OFFLINE_QUEUE_TTL_SECONDS);
}

/**
 * Flush the offline queue for a user who just came online.
 * Returns messages ordered oldest-first, then clears the queue.
 */
export async function flushOfflineQueue(userId: string): Promise<WireMessage[]> {
  const queueKey = `offline_queue:${userId}`;
  const raw = await redis.zrangebyscore(queueKey, '-inf', '+inf');
  if (raw.length === 0) return [];
  await redis.del(queueKey);
  return raw.map((r) => JSON.parse(r) as WireMessage);
}

// ─── Forward message ──────────────────────────────────────────────────────────

const FORWARD_MAX_RECIPIENTS = 5;

export async function forwardMessage(
  messageId: string,
  senderId: string,
  conversationIds: string[]
): Promise<WireMessage[]> {
  if (conversationIds.length > FORWARD_MAX_RECIPIENTS) {
    throw new Error(`You can forward to at most ${FORWARD_MAX_RECIPIENTS} chats at once.`);
  }
  if (conversationIds.length === 0) throw new Error('No recipients specified.');

  // Fetch original message
  const original = await db.query.messages.findFirst({
    where: and(eq(messages.id, messageId), eq(messages.deletedForEveryone, false)),
  });
  if (!original) throw new Error('Message not found or has been deleted.');
  if (!original.ciphertext) throw new Error('Cannot forward a deleted message.');

  const now = new Date();
  const forwarded: WireMessage[] = [];

  for (const conversationId of conversationIds) {
    // Verify sender is a member of the target conversation
    const membership = await db.query.conversationMembers.findFirst({
      where: and(
        eq(conversationMembers.conversationId, conversationId),
        eq(conversationMembers.userId, senderId)
      ),
    });
    if (!membership) continue; // Skip conversations user is not in (don't throw)

    const id = uuidv4();
    await db.insert(messages).values({
      id,
      conversationId,
      senderId,
      type: original.type,
      ciphertext: original.ciphertext,
      forwardedFromId: messageId,
      createdAt: now,
      updatedAt: now,
    });

    await db
      .update(conversations)
      .set({ lastMessageAt: now })
      .where(eq(conversations.id, conversationId));

    const wire: WireMessage = {
      id,
      localId: id,
      conversationId,
      senderId,
      type: original.type,
      ciphertext: original.ciphertext,
      forwardedFromId: messageId,
      deletedForEveryone: false,
      createdAt: now.toISOString(),
    };
    forwarded.push(wire);

    // Enqueue for offline members
    const memberRows = await db
      .select({ userId: conversationMembers.userId })
      .from(conversationMembers)
      .where(eq(conversationMembers.conversationId, conversationId));
    const onlineChecks = await Promise.all(memberRows.map((r) => isOnline(r.userId)));
    const offlineMembers = memberRows.filter((_, i) => !onlineChecks[i] && memberRows[i].userId !== senderId);
    await Promise.all(offlineMembers.map((r) => enqueueOffline(r.userId, wire)));
  }

  return forwarded;
}

// ─── Message actions (REST-backed) ────────────────────────────────────────────

export async function deleteMessageForMe(messageId: string, userId: string): Promise<void> {
  // Verify sender or member
  const msg = await db.query.messages.findFirst({ where: eq(messages.id, messageId) });
  if (!msg) throw new Error('Message not found.');

  // We track "deleted for me" per-user in Redis (avoid DB row per user per message)
  await redis.sadd(`msg_deleted_me:${messageId}`, userId);
  await redis.expire(`msg_deleted_me:${messageId}`, 30 * 24 * 60 * 60);
}

export async function deleteMessageForEveryone(messageId: string, senderId: string): Promise<string> {
  const msg = await db.query.messages.findFirst({ where: eq(messages.id, messageId) });
  if (!msg) throw new Error('Message not found.');
  if (msg.senderId !== senderId) throw new Error('Only the sender can delete for everyone.');

  // Wipe ciphertext and mark deleted
  await db
    .update(messages)
    .set({ ciphertext: null, deletedForEveryone: true, deletedAt: new Date() })
    .where(eq(messages.id, messageId));

  return msg.conversationId;
}

export async function reactToMessage(
  messageId: string,
  userId: string,
  emoji: string
): Promise<{ conversationId: string }> {
  await db
    .insert(messageReactions)
    .values({ messageId, userId, emoji })
    .onDuplicateKeyUpdate({ set: { emoji } }); // Replace existing reaction
  const msg = await db.query.messages.findFirst({
    columns: { conversationId: true },
    where: eq(messages.id, messageId),
  });
  return { conversationId: msg?.conversationId ?? '' };
}

export async function removeReaction(
  messageId: string,
  userId: string
): Promise<{ conversationId: string }> {
  await db
    .delete(messageReactions)
    .where(and(eq(messageReactions.messageId, messageId), eq(messageReactions.userId, userId)));
  const msg = await db.query.messages.findFirst({
    columns: { conversationId: true },
    where: eq(messages.id, messageId),
  });
  return { conversationId: msg?.conversationId ?? '' };
}

// ─── Conversation listing ─────────────────────────────────────────────────────

export async function getConversationMessages(
  conversationId: string,
  userId: string,
  cursor?: string,
  limit = 50
) {
  // Verify membership
  const membership = await db.query.conversationMembers.findFirst({
    where: and(
      eq(conversationMembers.conversationId, conversationId),
      eq(conversationMembers.userId, userId)
    ),
  });
  if (!membership) throw new Error('Not a member of this conversation.');

  const query = db
    .select()
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, conversationId),
        eq(messages.deletedForEveryone, false),
        cursor ? lt(messages.createdAt, new Date(cursor)) : undefined
      )
    )
    .orderBy(desc(messages.createdAt))
    .limit(limit);

  const rows = await query;

  // Filter messages the requester deleted for themselves
  const deletedForMe = await Promise.all(
    rows.map((m) => redis.sismember(`msg_deleted_me:${m.id}`, userId))
  );

  return rows
    .filter((_, i) => !deletedForMe[i])
    .map(({ ciphertext, ...m }) => ({
      ...m,
      // Return null ciphertext for deleted messages (already filtered deletedForEveryone above)
      ciphertext,
    }));
}

export async function getConversationMeta(conversationId: string, userId: string) {
  const membership = await db.query.conversationMembers.findFirst({
    where: and(
      eq(conversationMembers.conversationId, conversationId),
      eq(conversationMembers.userId, userId)
    ),
  });
  if (!membership) throw new Error('Not a member of this conversation.');

  const conversation = await db.query.conversations.findFirst({
    where: eq(conversations.id, conversationId),
  });
  if (!conversation) throw new Error('Conversation not found.');

  if (conversation.type !== 'direct') {
    return {
      conversationId,
      type: conversation.type,
      peerId: null,
      peerPublicKeyHex: null,
    };
  }

  const otherMember = await db.query.conversationMembers.findFirst({
    where: and(
      eq(conversationMembers.conversationId, conversationId),
      ne(conversationMembers.userId, userId)
    ),
  });

  if (!otherMember) {
    return {
      conversationId,
      type: conversation.type,
      peerId: null,
      peerPublicKeyHex: null,
    };
  }

  const [peer] = await db
    .select({ publicKey: users.publicKey, username: users.username })
    .from(users)
    .where(eq(users.id, otherMember.userId))
    .limit(1);

  return {
    conversationId,
    type: conversation.type,
    peerId: otherMember.userId,
    peerUsername: peer?.username ?? null,
    peerPublicKeyHex: peer?.publicKey ?? null,
  };
}

// ─── Sender info for notifications ────────────────────────────────────────────

export async function getSenderInfo(userId: string) {
  const user = await db
    .select({ displayName: users.displayName })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return { displayName: user[0]?.displayName ?? 'Unknown' };
}
