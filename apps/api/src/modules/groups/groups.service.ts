import { eq, and, ne } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import { randomBytes } from 'crypto';
import { db, conversations, conversationMembers, messages } from '../../db';
import type { MemberRole } from '@toriapp/shared';

const MAX_GROUP_SIZE = 1_000;

// ─── Errors ───────────────────────────────────────────────────────────────────

export class GroupError extends Error {
  constructor(message: string, readonly statusCode = 400) {
    super(message);
    this.name = 'GroupError';
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function assertMembership(conversationId: string, userId: string) {
  const m = await db.query.conversationMembers.findFirst({
    where: and(
      eq(conversationMembers.conversationId, conversationId),
      eq(conversationMembers.userId, userId)
    ),
  });
  if (!m) throw new GroupError('Not a member of this group.', 403);
  return m;
}

async function assertAdmin(conversationId: string, userId: string) {
  const m = await assertMembership(conversationId, userId);
  if (m.role === 'member') throw new GroupError('Admin permission required.', 403);
  return m;
}

async function assertSuperAdmin(conversationId: string, userId: string) {
  const m = await assertMembership(conversationId, userId);
  if (m.role !== 'super_admin') throw new GroupError('Super admin permission required.', 403);
  return m;
}

// ─── Create ───────────────────────────────────────────────────────────────────

interface CreateGroupInput {
  name: string;
  description?: string;
  type: 'group' | 'broadcast';
  memberIds?: string[]; // Additional members beyond creator
}

export async function createGroup(creatorId: string, input: CreateGroupInput) {
  const conversationId = uuidv4();
  const allMemberIds = [creatorId, ...(input.memberIds ?? [])];
  const uniqueIds = [...new Set(allMemberIds)];

  if (uniqueIds.length > MAX_GROUP_SIZE) {
    throw new GroupError(`Groups are limited to ${MAX_GROUP_SIZE} members.`);
  }

  await db.insert(conversations).values({
    id: conversationId,
    type: input.type,
    name: input.name,
    description: input.description,
    createdBy: creatorId,
    memberCount: uniqueIds.length,
  });

  // Insert members — creator is super_admin, others are members
  await db.insert(conversationMembers).values(
    uniqueIds.map((uid) => ({
      conversationId,
      userId: uid,
      role: (uid === creatorId ? 'super_admin' : 'member') as MemberRole,
      addedBy: creatorId,
    }))
  );

  // Emit a system message: "Group created"
  await db.insert(messages).values({
    id: uuidv4(),
    conversationId,
    senderId: creatorId,
    type: 'system',
    systemText: `${input.name} group created`,
  });

  return getGroupDetails(conversationId, creatorId);
}

// ─── Read ─────────────────────────────────────────────────────────────────────

export async function getGroupDetails(conversationId: string, requesterId: string) {
  await assertMembership(conversationId, requesterId);

  const group = await db.query.conversations.findFirst({
    where: eq(conversations.id, conversationId),
  });
  if (!group) throw new GroupError('Group not found.', 404);

  const members = await db.query.conversationMembers.findMany({
    where: eq(conversationMembers.conversationId, conversationId),
  });

  return { ...group, members };
}

export async function listMyGroups(userId: string) {
  const memberships = await db.query.conversationMembers.findMany({
    where: eq(conversationMembers.userId, userId),
  });

  const ids = memberships.map((m) => m.conversationId);
  if (ids.length === 0) return [];

  // Fetch all groups in one query using in-memory filter (acceptable at MVP scale)
  const all = await db
    .select()
    .from(conversations)
    .where(ne(conversations.type, 'direct'));

  return all.filter((c) => ids.includes(c.id));
}

// ─── Members ──────────────────────────────────────────────────────────────────

export async function addMembers(conversationId: string, adminId: string, userIds: string[]) {
  const group = await db.query.conversations.findFirst({
    where: eq(conversations.id, conversationId),
  });
  if (!group) throw new GroupError('Group not found.', 404);

  // Check who-can-add-members setting
  const admin = await assertMembership(conversationId, adminId);
  if (group.whoCanAddMembers === 'admins_only' && admin.role === 'member') {
    throw new GroupError('Only admins can add members.', 403);
  }

  // Enforce size limit
  const current = await db.query.conversationMembers.findMany({
    where: eq(conversationMembers.conversationId, conversationId),
  });
  if (current.length + userIds.length > MAX_GROUP_SIZE) {
    throw new GroupError(`Adding these members would exceed the ${MAX_GROUP_SIZE} limit.`);
  }

  // Skip already-members
  const existingIds = new Set(current.map((m) => m.userId));
  const toAdd = userIds.filter((id) => !existingIds.has(id));
  if (toAdd.length === 0) return;

  await db.insert(conversationMembers).values(
    toAdd.map((uid) => ({
      conversationId,
      userId: uid,
      role: 'member' as MemberRole,
      addedBy: adminId,
    }))
  );

  await db
    .update(conversations)
    .set({ memberCount: current.length + toAdd.length })
    .where(eq(conversations.id, conversationId));

  // System message
  await db.insert(messages).values({
    id: uuidv4(),
    conversationId,
    senderId: adminId,
    type: 'system',
    systemText: `${toAdd.length} member(s) added`,
  });
}

export async function removeMember(conversationId: string, adminId: string, targetId: string) {
  await assertAdmin(conversationId, adminId);

  const target = await db.query.conversationMembers.findFirst({
    where: and(
      eq(conversationMembers.conversationId, conversationId),
      eq(conversationMembers.userId, targetId)
    ),
  });
  if (!target) throw new GroupError('Member not found.', 404);

  // Cannot remove super_admin unless you are also super_admin
  if (target.role === 'super_admin') {
    await assertSuperAdmin(conversationId, adminId);
  }

  await db
    .delete(conversationMembers)
    .where(
      and(
        eq(conversationMembers.conversationId, conversationId),
        eq(conversationMembers.userId, targetId)
      )
    );

  const remaining = await db
    .select({ userId: conversationMembers.userId })
    .from(conversationMembers)
    .where(eq(conversationMembers.conversationId, conversationId));
  await db
    .update(conversations)
    .set({ memberCount: remaining.length })
    .where(eq(conversations.id, conversationId));

  await db.insert(messages).values({
    id: uuidv4(),
    conversationId,
    senderId: adminId,
    type: 'system',
    systemText: `A member was removed`,
  });
}

export async function leaveGroup(conversationId: string, userId: string) {
  const m = await assertMembership(conversationId, userId);

  // Super admin cannot leave without transferring ownership first
  if (m.role === 'super_admin') {
    const otherAdmins = await db.query.conversationMembers.findMany({
      where: and(
        eq(conversationMembers.conversationId, conversationId),
        ne(conversationMembers.userId, userId)
      ),
    });
    if (otherAdmins.length === 0) {
      // Last member — dissolve the group
      await db
        .update(conversations)
        .set({ isActive: false })
        .where(eq(conversations.id, conversationId));
    } else {
      // Promote the oldest remaining member to super_admin
      const next = otherAdmins.sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime())[0];
      await db
        .update(conversationMembers)
        .set({ role: 'super_admin' })
        .where(
          and(
            eq(conversationMembers.conversationId, conversationId),
            eq(conversationMembers.userId, next.userId)
          )
        );
    }
  }

  await db
    .delete(conversationMembers)
    .where(
      and(
        eq(conversationMembers.conversationId, conversationId),
        eq(conversationMembers.userId, userId)
      )
    );

  await db.insert(messages).values({
    id: uuidv4(),
    conversationId,
    senderId: userId,
    type: 'system',
    systemText: `A member left the group`,
  });
}

// ─── Role management ──────────────────────────────────────────────────────────

export async function promoteMember(
  conversationId: string,
  adminId: string,
  targetId: string,
  role: 'admin' | 'member'
) {
  await assertSuperAdmin(conversationId, adminId);

  const target = await db.query.conversationMembers.findFirst({
    where: and(
      eq(conversationMembers.conversationId, conversationId),
      eq(conversationMembers.userId, targetId)
    ),
  });
  if (!target) throw new GroupError('Member not found.', 404);

  await db
    .update(conversationMembers)
    .set({ role })
    .where(
      and(
        eq(conversationMembers.conversationId, conversationId),
        eq(conversationMembers.userId, targetId)
      )
    );
}

// ─── Settings ─────────────────────────────────────────────────────────────────

interface GroupSettings {
  name?: string;
  description?: string;
  whoCanSend?: 'everyone' | 'admins_only';
  whoCanAddMembers?: 'everyone' | 'admins_only';
}

export async function updateGroupSettings(
  conversationId: string,
  adminId: string,
  settings: GroupSettings
) {
  await assertAdmin(conversationId, adminId);
  await db.update(conversations).set(settings).where(eq(conversations.id, conversationId));
}

// ─── Invite link ──────────────────────────────────────────────────────────────

export async function generateInviteLink(conversationId: string, adminId: string) {
  await assertAdmin(conversationId, adminId);

  const token = randomBytes(16).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  await db
    .update(conversations)
    .set({ inviteLinkToken: token, inviteLinkExpiresAt: expiresAt })
    .where(eq(conversations.id, conversationId));

  return { token, expiresAt, url: `/groups/join/${token}` };
}

export async function revokeInviteLink(conversationId: string, adminId: string) {
  await assertAdmin(conversationId, adminId);
  await db
    .update(conversations)
    .set({ inviteLinkToken: null, inviteLinkExpiresAt: null })
    .where(eq(conversations.id, conversationId));
}

export async function joinViaInvite(token: string, userId: string) {
  const group = await db.query.conversations.findFirst({
    where: eq(conversations.inviteLinkToken, token),
  });
  if (!group) throw new GroupError('Invalid or expired invite link.', 404);
  if (!group.inviteLinkExpiresAt || group.inviteLinkExpiresAt < new Date()) {
    throw new GroupError('Invite link has expired.', 410);
  }
  if (group.memberCount >= MAX_GROUP_SIZE) {
    throw new GroupError('This group is full.', 409);
  }

  // Idempotent — ignore if already a member
  const existing = await db.query.conversationMembers.findFirst({
    where: and(
      eq(conversationMembers.conversationId, group.id),
      eq(conversationMembers.userId, userId)
    ),
  });
  if (existing) return getGroupDetails(group.id, userId);

  await db.insert(conversationMembers).values({
    conversationId: group.id,
    userId,
    role: 'member',
  });

  await db
    .update(conversations)
    .set({ memberCount: group.memberCount + 1 })
    .where(eq(conversations.id, group.id));

  await db.insert(messages).values({
    id: uuidv4(),
    conversationId: group.id,
    senderId: userId,
    type: 'system',
    systemText: `A new member joined via invite link`,
  });

  return getGroupDetails(group.id, userId);
}

// ─── Announcements ────────────────────────────────────────────────────────────

export async function postAnnouncement(
  conversationId: string,
  adminId: string,
  text: string
) {
  await assertAdmin(conversationId, adminId);
  const id = uuidv4();
  await db.insert(messages).values({
    id,
    conversationId,
    senderId: adminId,
    type: 'system',
    systemText: `📢 ${text}`,
  });
  return { id };
}
