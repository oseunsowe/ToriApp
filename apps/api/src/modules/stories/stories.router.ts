import { Router } from 'express';
import multer from 'multer';
import { requireAuth } from '../auth/auth.middleware';
import type { Request, Response } from 'express';
import { z, ZodError } from 'zod';
import * as svc from './stories.service';
import { StoryError } from './stories.service';

const router = Router();
router.use(requireAuth);

const mediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 64 * 1024 * 1024 }, // 64 MB
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/', 'video/'];
    if (allowed.some((t) => file.mimetype.startsWith(t))) cb(null, true);
    else cb(new Error('Only images and videos allowed for stories.'));
  },
});

function handleError(res: Response, err: unknown) {
  if (err instanceof ZodError) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input.', details: err.flatten() } });
  }
  if (err instanceof StoryError) {
    return res.status(err.statusCode).json({ success: false, error: { code: 'STORY_ERROR', message: err.message } });
  }
  console.error('[Stories]', err);
  return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Something went wrong.' } });
}

const PostStorySchema = z.object({
  type: z.enum(['text', 'image', 'video']),
  ciphertext: z.string().optional(),
  bgColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  visibility: z.enum(['everyone', 'contacts', 'custom']).optional(),
});

// Feed — all viewable stories for the current user
router.get('/feed', async (req: Request, res: Response) => {
  try {
    const feed = await svc.getStoriesFeed(req.userId);
    return res.json({ success: true, data: feed });
  } catch (err) { return handleError(res, err); }
});

// My own stories
router.get('/me', async (req: Request, res: Response) => {
  try {
    const stories = await svc.getMyStories(req.userId);
    return res.json({ success: true, data: stories });
  } catch (err) { return handleError(res, err); }
});

// Post a new story
router.post('/', mediaUpload.single('media'), async (req: Request, res: Response) => {
  try {
    const input = PostStorySchema.parse(
      typeof req.body.data === 'string' ? JSON.parse(req.body.data) : req.body
    );
    const result = await svc.postStory(req.userId, input, req.file);
    return res.status(201).json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
});

// View a story (increments view count)
router.post('/:id/view', async (req: Request, res: Response) => {
  try {
    const story = await svc.viewStory(req.params.id, req.userId);
    return res.json({ success: true, data: story });
  } catch (err) { return handleError(res, err); }
});

// Get viewers (owner only)
router.get('/:id/viewers', async (req: Request, res: Response) => {
  try {
    const result = await svc.getStoryViewers(req.params.id, req.userId);
    return res.json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
});

// Delete story
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    await svc.deleteStory(req.params.id, req.userId);
    return res.json({ success: true, data: { message: 'Story deleted.' } });
  } catch (err) { return handleError(res, err); }
});

export { router as storiesRouter };
