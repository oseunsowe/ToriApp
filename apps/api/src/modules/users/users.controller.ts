import type { Request, Response } from 'express';
import * as usersService from './users.service';
import { NotFoundError, ConflictError } from '../auth/auth.service';
import { ZodError, z } from 'zod';

const UpdateProfileSchema = z.object({
  displayName: z.string().min(2).max(50).optional(),
  bio: z.string().max(200).optional().nullable(),
  language: z.enum(['en', 'pcm', 'ha', 'yo', 'ig']).optional(),
});

const SyncContactsSchema = z.object({
  phoneHashes: z.array(z.string().length(64)).max(1000),
});

const PushTokenSchema = z.object({
  token: z.string().min(10).max(200),
});

const PublicKeySchema = z
  .object({
    publicKey: z.string().length(66).optional(),
    publicKeyHex: z.string().length(66).optional(),
  })
  .refine((value) => Boolean(value.publicKey || value.publicKeyHex), {
    message: 'publicKey or publicKeyHex is required',
  });

const BulkPresenceSchema = z.object({
  userIds: z.array(z.string().uuid()).min(1).max(100),
});

function handleError(res: Response, err: unknown) {
  if (err instanceof ZodError) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input.', details: err.flatten() } });
  }
  if (err instanceof NotFoundError) {
    return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: err.message } });
  }
  if (err instanceof ConflictError) {
    return res.status(409).json({ success: false, error: { code: 'CONFLICT', message: err.message } });
  }
  console.error('[Users]', err);
  return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Something went wrong.' } });
}

export async function getMe(req: Request, res: Response) {
  try {
    const profile = await usersService.getMyProfile(req.userId);
    return res.json({ success: true, data: profile });
  } catch (err) { return handleError(res, err); }
}

export async function updateMe(req: Request, res: Response) {
  try {
    const updates = UpdateProfileSchema.parse(req.body);
    const profile = await usersService.updateMyProfile(req.userId, updates);
    return res.json({ success: true, data: profile });
  } catch (err) { return handleError(res, err); }
}

export async function uploadAvatar(req: Request, res: Response) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: { code: 'NO_FILE', message: 'No file uploaded.' } });
    }
    const result = await usersService.uploadMyAvatar(req.userId, req.file.buffer, req.file.mimetype);
    return res.json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
}

export async function getPublicProfile(req: Request, res: Response) {
  try {
    const profile = await usersService.getPublicProfile(req.params.username, req.userId);
    return res.json({ success: true, data: profile });
  } catch (err) { return handleError(res, err); }
}

export async function searchUsers(req: Request, res: Response) {
  try {
    const q = (req.query.q as string) ?? '';
    const results = await usersService.searchUsers(q, req.userId);
    return res.json({ success: true, data: results });
  } catch (err) { return handleError(res, err); }
}

export async function syncContacts(req: Request, res: Response) {
  try {
    const { phoneHashes } = SyncContactsSchema.parse(req.body);
    const matches = await usersService.syncContacts(phoneHashes);
    return res.json({ success: true, data: matches });
  } catch (err) { return handleError(res, err); }
}

export async function blockUser(req: Request, res: Response) {
  try {
    await usersService.blockUser(req.userId, req.params.id);
    return res.json({ success: true, data: { message: 'User blocked.' } });
  } catch (err) { return handleError(res, err); }
}

export async function unblockUser(req: Request, res: Response) {
  try {
    await usersService.unblockUser(req.userId, req.params.id);
    return res.json({ success: true, data: { message: 'User unblocked.' } });
  } catch (err) { return handleError(res, err); }
}

export async function getBlockedUsers(req: Request, res: Response) {
  try {
    const blocked = await usersService.getBlockedUsers(req.userId);
    return res.json({ success: true, data: blocked });
  } catch (err) { return handleError(res, err); }
}

// ─── Push token ───────────────────────────────────────────────────────────────

export async function savePushToken(req: Request, res: Response) {
  try {
    const { token } = PushTokenSchema.parse(req.body);
    await usersService.savePushToken(req.userId, token);
    return res.json({ success: true, data: { message: 'Push token saved.' } });
  } catch (err) { return handleError(res, err); }
}

export async function deletePushToken(req: Request, res: Response) {
  try {
    await usersService.clearPushToken(req.userId);
    return res.json({ success: true, data: { message: 'Push token cleared.' } });
  } catch (err) { return handleError(res, err); }
}

// ─── Public key (E2E) ─────────────────────────────────────────────────────────

export async function savePublicKey(req: Request, res: Response) {
  try {
    const { publicKey, publicKeyHex } = PublicKeySchema.parse(req.body);
    const key = publicKey ?? publicKeyHex!;
    await usersService.savePublicKey(req.userId, key);
    return res.json({ success: true, data: { message: 'Public key registered.' } });
  } catch (err) { return handleError(res, err); }
}

export async function getPublicKeyForUser(req: Request, res: Response) {
  try {
    const key = await usersService.getPublicKey(req.params.id);
    if (!key) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Public key not found.' } });
    return res.json({ success: true, data: { publicKey: key, publicKeyHex: key } });
  } catch (err) { return handleError(res, err); }
}

// ─── Bulk presence ────────────────────────────────────────────────────────────

export async function getBulkPresence(req: Request, res: Response) {
  try {
    const { userIds } = BulkPresenceSchema.parse(req.body);
    const presence = await usersService.getBulkPresence(userIds);
    return res.json({ success: true, data: presence });
  } catch (err) { return handleError(res, err); }
}
