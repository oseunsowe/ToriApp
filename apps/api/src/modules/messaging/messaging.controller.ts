import type { Request, Response } from 'express';
import { z, ZodError } from 'zod';
import * as svc from './messaging.service';

function handleError(res: Response, err: unknown) {
  if (err instanceof ZodError) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input.', details: err.flatten() } });
  }
  const message = err instanceof Error ? err.message : 'Something went wrong.';
  const status = message.includes('Not a member') || message.includes('Only the sender') ? 403 : 500;
  return res.status(status).json({ success: false, error: { code: 'ERROR', message } });
}

// ─── Conversations list ───────────────────────────────────────────────────────

export async function getConversations(req: Request, res: Response) {
  try {
    const convos = await svc.getConversations(req.userId);
    return res.json({ success: true, data: convos });
  } catch (err) { return handleError(res, err); }
}

// ─── Create conversation ──────────────────────────────────────────────────────

const CreateConversationSchema = z.object({
  type: z.enum(['direct', 'group']),
  memberIds: z.array(z.string().uuid()).min(1).max(256),
  name: z.string().min(2).max(100).optional(),
});

export async function createConversation(req: Request, res: Response) {
  try {
    const body = CreateConversationSchema.parse(req.body);
    const result = await svc.createConversation(req.userId, body);
    return res
      .status(result.isExisting ? 200 : 201)
      .json({
        success: true,
        data: { ...result, id: result.conversationId },
      });
  } catch (err) { return handleError(res, err); }
}

// ─── Message history ──────────────────────────────────────────────────────────

export async function getMessages(req: Request, res: Response) {
  try {
    const { conversationId } = req.params;
    const cursor = req.query.cursor as string | undefined;
    const limit = Math.min(Number(req.query.limit ?? 50), 100);

    const msgs = await svc.getConversationMessages(conversationId, req.userId, cursor, limit);
    const nextCursor = msgs.length === limit ? msgs[msgs.length - 1].createdAt?.toISOString() : null;

    return res.json({
      success: true,
      data: msgs,
      meta: { cursor: nextCursor, limit },
    });
  } catch (err) { return handleError(res, err); }
}

export async function getMessagesLegacy(req: Request, res: Response) {
  try {
    const { conversationId } = req.params;
    const cursor = req.query.cursor as string | undefined;
    const limit = Math.min(Number(req.query.limit ?? 50), 100);

    const msgs = await svc.getConversationMessages(conversationId, req.userId, cursor, limit);
    const nextCursor = msgs.length === limit ? msgs[msgs.length - 1].createdAt?.toISOString() : undefined;

    return res.json({
      success: true,
      data: {
        messages: msgs,
        nextCursor,
      },
    });
  } catch (err) { return handleError(res, err); }
}

export async function getConversationMeta(req: Request, res: Response) {
  try {
    const { conversationId } = req.params;
    const meta = await svc.getConversationMeta(conversationId, req.userId);
    return res.json({ success: true, data: meta });
  } catch (err) { return handleError(res, err); }
}

// ─── Delete ───────────────────────────────────────────────────────────────────

export async function deleteForMe(req: Request, res: Response) {
  try {
    await svc.deleteMessageForMe(req.params.id, req.userId);
    return res.json({ success: true, data: { message: 'Message hidden.' } });
  } catch (err) { return handleError(res, err); }
}

export async function deleteForEveryone(req: Request, res: Response) {
  try {
    const conversationId = await svc.deleteMessageForEveryone(req.params.id, req.userId);
    const io = req.app.get('io');
    if (io) {
      io.to(`conv:${conversationId}`).emit('message:deleted_for_everyone', {
        messageId: req.params.id,
        conversationId,
      });
    }
    return res.json({ success: true, data: { message: 'Message deleted for everyone.' } });
  } catch (err) { return handleError(res, err); }
}

// ─── Forward message ─────────────────────────────────────────────────────────

const ForwardSchema = z.object({
  conversationIds: z.array(z.string().uuid()).min(1).max(5),
});

export async function forwardMessage(req: Request, res: Response) {
  try {
    const { conversationIds } = ForwardSchema.parse(req.body);
    const { messageId } = req.params;
    const forwarded = await svc.forwardMessage(messageId, req.userId, conversationIds);

    const io = req.app.get('io');
    if (io) {
      for (const msg of forwarded) {
        io.to(`conv:${msg.conversationId}`).emit('message:new', msg);
        // Notify sender's other devices too
        io.to(`user:${req.userId}`).emit('message:new', msg);
      }
    }

    return res.status(201).json({
      success: true,
      data: { forwarded: forwarded.length, messages: forwarded },
    });
  } catch (err) { return handleError(res, err); }
}

// ─── Reactions ────────────────────────────────────────────────────────────────

const ReactSchema = z.object({
  emoji: z.string().min(1).max(8),
});

export async function addReaction(req: Request, res: Response) {
  try {
    const { emoji } = ReactSchema.parse(req.body);
    const { conversationId } = await svc.reactToMessage(req.params.id, req.userId, emoji);
    const io = req.app.get('io');
    if (io && conversationId) {
      io.to(`conv:${conversationId}`).emit('message:reaction', {
        messageId: req.params.id,
        conversationId,
        emoji,
        userId: req.userId,
      });
    }
    return res.json({ success: true, data: { message: 'Reaction added.' } });
  } catch (err) { return handleError(res, err); }
}

export async function removeReaction(req: Request, res: Response) {
  try {
    const { conversationId } = await svc.removeReaction(req.params.id, req.userId);
    const io = req.app.get('io');
    if (io && conversationId) {
      io.to(`conv:${conversationId}`).emit('message:reaction_removed', {
        messageId: req.params.id,
        conversationId,
        userId: req.userId,
      });
    }
    return res.json({ success: true, data: { message: 'Reaction removed.' } });
  } catch (err) { return handleError(res, err); }
}
