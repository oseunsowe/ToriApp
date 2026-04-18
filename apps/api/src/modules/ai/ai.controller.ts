import type { Request, Response } from 'express';
import { z, ZodError } from 'zod';
import * as svc from './ai.service';

function handleError(res: Response, err: unknown) {
  if (err instanceof ZodError) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input.', details: err.flatten() } });
  }
  console.error('[AI]', err);
  return res.status(500).json({ success: false, error: { code: 'AI_ERROR', message: 'AI request failed. Try again.' } });
}

// ─── PADI Chat ─────────────────────────────────────────────────────────────────

const ChatSchema = z.object({
  message: z.string().min(1).max(2000),
  history: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string() }))
    .max(20)
    .optional()
    .default([]),
});

export async function chat(req: Request, res: Response) {
  try {
    const { message, history } = ChatSchema.parse(req.body);
    const reply = await svc.padiChat(history, message);
    return res.json({ success: true, data: { reply } });
  } catch (err) { return handleError(res, err); }
}

/** SSE streaming endpoint */
export async function chatStream(req: Request, res: Response) {
  try {
    const { message, history } = ChatSchema.parse(req.body);

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const stream = await svc.padiChatStream(history, message);
    for await (const chunk of stream) {
      res.write(`data: ${JSON.stringify({ delta: chunk })}\n\n`);
    }
    res.write('data: [DONE]\n\n');
    res.end();
  } catch (err) {
    handleError(res, err);
  }
}

// ─── Smart replies ────────────────────────────────────────────────────────────

const SmartReplySchema = z.object({
  lastMessage: z.string().min(1).max(500),
  context: z.string().max(200).optional().default(''),
  language: z.enum(['en', 'pcm']).optional().default('pcm'),
});

export async function smartReplies(req: Request, res: Response) {
  try {
    const { lastMessage, context, language } = SmartReplySchema.parse(req.body);
    const replies = await svc.getSmartReplies(lastMessage, context, language);
    return res.json({ success: true, data: { replies } });
  } catch (err) { return handleError(res, err); }
}

// ─── Translation ──────────────────────────────────────────────────────────────

const TranslateSchema = z.object({
  text: z.string().min(1).max(2000),
  from: z.enum(['en', 'pcm', 'yo', 'ig', 'ha']).optional().default('en'),
  to: z.enum(['en', 'pcm', 'yo', 'ig', 'ha']),
});

export async function translateText(req: Request, res: Response) {
  try {
    const { text, from, to } = TranslateSchema.parse(req.body);
    const translated = await svc.translate(text, from, to);
    return res.json({ success: true, data: { original: text, translated, from, to } });
  } catch (err) { return handleError(res, err); }
}

// ─── Content moderation ───────────────────────────────────────────────────────

const ModerateSchema = z.object({
  text: z.string().min(1).max(4000),
});

export async function moderate(req: Request, res: Response) {
  try {
    const { text } = ModerateSchema.parse(req.body);
    const result = await svc.moderateContent(text);
    return res.json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
}

// ─── Ajo advice ────────────────────────────────────────────────────────────────

const AjoAdviceSchema = z.object({
  goal: z.string().min(3).max(200),
  currentSavings: z.number().int().min(0),
  monthlyContribution: z.number().int().min(0),
});

export async function ajoAdvice(req: Request, res: Response) {
  try {
    const { goal, currentSavings, monthlyContribution } = AjoAdviceSchema.parse(req.body);
    const advice = await svc.getAjoAdvice(goal, currentSavings, monthlyContribution);
    return res.json({ success: true, data: { advice } });
  } catch (err) { return handleError(res, err); }
}
