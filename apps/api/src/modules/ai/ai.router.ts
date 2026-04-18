import { Router, type Request, type Response, type NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../auth/auth.middleware';
import { redis } from '../../lib/redis';
import * as ctrl from './ai.controller';

const router = Router();
router.use(requireAuth);

// ─── Daily limit (Redis-backed, per user, per day) ────────────────────────────

async function dailyAILimit(req: Request, res: Response, next: NextFunction) {
  const userId = req.userId;
  const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  const key = `ai_limit:${userId}:${today}`;

  const count = await redis.incr(key);
  if (count === 1) {
    await redis.expire(key, 86400); // 24-hour TTL
  }

  if (count > 100) {
    return res.status(429).json({
      success: false,
      error: {
        code: 'AI_DAILY_LIMIT',
        message: 'Daily AI request limit (100/day) exceeded. Try again tomorrow.',
      },
    });
  }

  next();
}

// ─── Minute-level limits (express-rate-limit) ─────────────────────────────────

// PADI chat: 30 messages/min (generous but prevents abuse)
const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: { success: false, error: { code: 'RATE_LIMIT', message: 'Too many AI requests. Slow down small.' } },
});

// Translate / moderate: 60/min
const utilLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  message: { success: false, error: { code: 'RATE_LIMIT', message: 'Too many requests.' } },
});

// ─── Routes (all protected by daily + minute-level limits) ──────────────────

// PADI conversational chat
router.post('/chat', dailyAILimit, chatLimiter, ctrl.chat);
router.post('/chat/stream', dailyAILimit, chatLimiter, ctrl.chatStream);

// Smart reply suggestions
router.post('/smart-replies', dailyAILimit, utilLimiter, ctrl.smartReplies);

// Translation (English ↔ Pidgin ↔ Yoruba ↔ Igbo ↔ Hausa)
router.post('/translate', dailyAILimit, utilLimiter, ctrl.translateText);

// Content moderation (internal — also called from messaging service)
router.post('/moderate', dailyAILimit, utilLimiter, ctrl.moderate);

// Ajo savings advice
router.post('/ajo-advice', dailyAILimit, chatLimiter, ctrl.ajoAdvice);

export { router as aiRouter };
