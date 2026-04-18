import { z } from 'zod';
import { MESSAGE_TYPES, MAX_MESSAGE_LENGTH, MAX_FORWARD_RECIPIENTS } from '../constants';

export const SendMessageSchema = z.object({
  conversationId: z.string().uuid(),
  ciphertext: z.string().max(MAX_MESSAGE_LENGTH * 2), // Encrypted is larger than plaintext
  type: z.enum(MESSAGE_TYPES),
  replyToId: z.string().uuid().optional(),
  localId: z.string().uuid(), // Client idempotency key
});

export const ReactToMessageSchema = z.object({
  emoji: z.string().emoji().max(2), // Single emoji
});

export const ForwardMessageSchema = z.object({
  recipientIds: z
    .array(z.string().uuid())
    .min(1)
    .max(MAX_FORWARD_RECIPIENTS, `Cannot forward to more than ${MAX_FORWARD_RECIPIENTS} people`),
});

export type SendMessageInput = z.infer<typeof SendMessageSchema>;
export type ReactToMessageInput = z.infer<typeof ReactToMessageSchema>;
export type ForwardMessageInput = z.infer<typeof ForwardMessageSchema>;
