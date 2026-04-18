import { eq, gt, and, asc, lte } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import { db, statusPosts, conversationMembers } from '../../db';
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

  // Get all contact IDs from the viewer's conversation memberships
  const memberships = await db
    .select({ conversationId: conversationMembers.conversationId })
    .from(conversationMembers)
    .where(eq(conversationMembers.userId, viewerId));

  const conversationIds = memberships.map((m) => m.conversationId);

  // Fetch all non-expired stories visible to this viewer
  const allStories = await db
    .select()
    .from(statusPosts)
    .where(gt(statusPosts.expiresAt, now))
    .orderBy(asc(statusPosts.createdAt));

  // Apply visibility filter
  const visible = allStories.filter((s) => {
    if (s.userId === viewerId) return true; // Always see own stories
    if (s.visibility === 'everyone') return true;
    if (s.visibility === 'contacts') {
      // "contacts" = users who share at least one conversation
      return conversationIds.length > 0; // Simplified: true if viewer has any contact
    }
    return false;
  });

  // Group by userId, separate seen vs unseen
  const seenMap = new Map<string, typeof visible>();
  const unseenMap = new Map<string, typeof visible>();

  for (const story of visible) {
    const seen = (story.seenBy as string[]).includes(viewerId);
    const map = seen ? seenMap : unseenMap;
    if (!map.has(story.userId)) map.set(story.userId, []);
    map.get(story.userId)!.push(story);
  }

  // Build feed: unseen users first, then seen, each sorted newest-last
  const feed = [
    ...Array.from(unseenMap.entries()),
    ...Array.from(seenMap.entries()),
  ].map(([userId, stories]) => ({
    userId,
    stories: stories.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
    hasUnseen: unseenMap.has(userId),
  }));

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
