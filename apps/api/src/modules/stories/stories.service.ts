import { eq, gt, and, asc, lte, inArray } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import { db, statusPosts, conversationMembers, users } from '../../db';
import { uploadMedia } from '../../lib/cloudinary';

export class StoryError extends Error {
  constructor(message: string, readonly statusCode = 400) {
    super(message);
    this.name = 'StoryError';
  }
}

// ─── Post story ───────────────────────────────────────────────────────────────

interface PostStoryInput {
  type: 'text' | 'image' | 'video';
  ciphertext?: string;
  bgColor?: string;
  visibility?: 'everyone' | 'contacts' | 'custom';
}

export async function postStory(
  userId: string,
  input: PostStoryInput,
  file?: { buffer: Buffer; mimetype: string }
) {
  const id = uuidv4();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

  let mediaUrl: string | undefined;
  let thumbnailUrl: string | undefined;

  if (file && (input.type === 'image' || input.type === 'video')) {
    const uploaded = await uploadMedia(userId, file.buffer, file.mimetype, `stories_${userId}`);
    mediaUrl = uploaded.url;
    thumbnailUrl = uploaded.thumbnailUrl;
  }

  await db.insert(statusPosts).values({
    id,
    userId,
    type: input.type,
    ciphertext: input.ciphertext,
    mediaUrl,
    thumbnailUrl,
    bgColor: input.bgColor ?? '#1A1A1A',
    visibility: input.visibility ?? 'contacts',
    seenBy: [],
    expiresAt,
  });

  return { id, expiresAt };
}

// ─── Fetch stories feed ───────────────────────────────────────────────────────

/**
 * Returns stories the requester can see, ordered:
 *  1. Unseen stories first (sorted by createdAt ASC within group)
 *  2. Seen stories last
 */
export async function getStoriesFeed(viewerId: string) {
  const now = new Date();

  // Get viewer conversation IDs
  const memberships = await db
    .select({ conversationId: conversationMembers.conversationId })
    .from(conversationMembers)
    .where(eq(conversationMembers.userId, viewerId));

  const conversationIds = memberships.map((m) => m.conversationId);
  const contactUserIds = new Set<string>();

  if (conversationIds.length > 0) {
    const members = await db
      .select({ userId: conversationMembers.userId })
      .from(conversationMembers)
      .where(inArray(conversationMembers.conversationId, conversationIds));

    for (const member of members) {
      if (member.userId !== viewerId) contactUserIds.add(member.userId);
    }
  }

  const allStories = await db
    .select({
      id: statusPosts.id,
      userId: statusPosts.userId,
      type: statusPosts.type,
      ciphertext: statusPosts.ciphertext,
      mediaUrl: statusPosts.mediaUrl,
      thumbnailUrl: statusPosts.thumbnailUrl,
      bgColor: statusPosts.bgColor,
      seenBy: statusPosts.seenBy,
      expiresAt: statusPosts.expiresAt,
      createdAt: statusPosts.createdAt,
      visibility: statusPosts.visibility,
      displayName: users.displayName,
      avatarUrl: users.avatarUrl,
    })
    .from(statusPosts)
    .innerJoin(users, eq(users.id, statusPosts.userId))
    .where(and(gt(statusPosts.expiresAt, now), eq(users.isActive, true)))
    .orderBy(asc(statusPosts.createdAt));

  // Apply visibility filter
  const visible = allStories.filter((s) => {
    if (s.userId === viewerId) return true; // Always see own stories
    if (s.visibility === 'everyone') return true;
    if (s.visibility === 'contacts') {
      // "contacts" = users who share at least one conversation
      return contactUserIds.has(s.userId);
    }
    return false;
  });

  type FeedGroup = {
    userId: string;
    displayName: string;
    avatarUrl: string | null;
    hasUnseen: boolean;
    stories: Array<{
      id: string;
      userId: string;
      type: 'text' | 'image' | 'video';
      ciphertext: string | null;
      mediaUrl: string | null;
      thumbnailUrl: string | null;
      bgColor: string | null;
      createdAt: Date;
      expiresAt: Date;
      seen: boolean;
    }>;
  };

  const grouped = new Map<string, FeedGroup>();

  for (const story of visible) {
    const seenBy = (story.seenBy as string[]) ?? [];
    const seen = story.userId === viewerId || seenBy.includes(viewerId);
    const existing = grouped.get(story.userId);

    if (!existing) {
      grouped.set(story.userId, {
        userId: story.userId,
        displayName: story.displayName,
        avatarUrl: story.avatarUrl ?? null,
        hasUnseen: story.userId !== viewerId && !seen,
        stories: [
          {
            id: story.id,
            userId: story.userId,
            type: story.type,
            ciphertext: story.ciphertext ?? null,
            mediaUrl: story.mediaUrl ?? null,
            thumbnailUrl: story.thumbnailUrl ?? null,
            bgColor: story.bgColor ?? '#1A1A1A',
            createdAt: story.createdAt,
            expiresAt: story.expiresAt,
            seen,
          },
        ],
      });
      continue;
    }

    existing.stories.push({
      id: story.id,
      userId: story.userId,
      type: story.type,
      ciphertext: story.ciphertext ?? null,
      mediaUrl: story.mediaUrl ?? null,
      thumbnailUrl: story.thumbnailUrl ?? null,
      bgColor: story.bgColor ?? '#1A1A1A',
      createdAt: story.createdAt,
      expiresAt: story.expiresAt,
      seen,
    });
    existing.hasUnseen = existing.hasUnseen || (story.userId !== viewerId && !seen);
  }

  const feed = Array.from(grouped.values())
    .map((group) => ({
      ...group,
      stories: group.stories.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
    }))
    .sort((a, b) => {
      if (a.hasUnseen !== b.hasUnseen) return a.hasUnseen ? -1 : 1;
      const aLast = a.stories[a.stories.length - 1]?.createdAt?.getTime() ?? 0;
      const bLast = b.stories[b.stories.length - 1]?.createdAt?.getTime() ?? 0;
      return bLast - aLast;
    });

  return feed;
}

export async function getMyStories(userId: string) {
  const now = new Date();
  return db
    .select()
    .from(statusPosts)
    .where(and(eq(statusPosts.userId, userId), gt(statusPosts.expiresAt, now)))
    .orderBy(asc(statusPosts.createdAt));
}

// ─── View story ───────────────────────────────────────────────────────────────

export async function viewStory(storyId: string, viewerId: string) {
  const story = await db.query.statusPosts.findFirst({
    where: eq(statusPosts.id, storyId),
  });
  if (!story) throw new StoryError('Story not found.', 404);
  if (story.expiresAt < new Date()) throw new StoryError('Story has expired.', 410);

  const seenBy = story.seenBy as string[];
  if (!seenBy.includes(viewerId)) {
    await db
      .update(statusPosts)
      .set({
        seenBy: [...seenBy, viewerId],
        viewCount: story.viewCount + 1,
      })
      .where(eq(statusPosts.id, storyId));
  }

  return story;
}

export async function getStoryViewers(storyId: string, ownerId: string) {
  const story = await db.query.statusPosts.findFirst({
    where: and(eq(statusPosts.id, storyId), eq(statusPosts.userId, ownerId)),
  });
  if (!story) throw new StoryError('Story not found or not yours.', 404);
  return { viewers: story.seenBy as string[], viewCount: story.viewCount };
}

// ─── Delete story ─────────────────────────────────────────────────────────────

export async function deleteStory(storyId: string, userId: string) {
  const story = await db.query.statusPosts.findFirst({
    where: eq(statusPosts.id, storyId),
  });
  if (!story) throw new StoryError('Story not found.', 404);
  if (story.userId !== userId) throw new StoryError('Cannot delete someone else\'s story.', 403);
  await db.delete(statusPosts).where(eq(statusPosts.id, storyId));
}

// ─── Expiry cron (called by Bull job) ────────────────────────────────────────

/**
 * Purge stories that have passed their 24-hour expiry.
 * Called by a Bull cron job every 15 minutes.
 * Returns count of deleted stories.
 */
export async function purgeExpiredStories(): Promise<number> {
  const now = new Date();
  const expired = await db
    .select({ id: statusPosts.id })
    .from(statusPosts)
    .where(lte(statusPosts.expiresAt, now));

  await db.delete(statusPosts).where(lte(statusPosts.expiresAt, now));

  return expired.length;
}
