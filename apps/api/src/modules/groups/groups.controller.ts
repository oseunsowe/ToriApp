import type { Request, Response } from 'express';
import { z, ZodError } from 'zod';
import * as svc from './groups.service';
import { GroupError } from './groups.service';

function handleError(res: Response, err: unknown) {
  if (err instanceof ZodError) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input.', details: err.flatten() } });
  }
  if (err instanceof GroupError) {
    return res.status(err.statusCode).json({ success: false, error: { code: 'GROUP_ERROR', message: err.message } });
  }
  console.error('[Groups]', err);
  return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Something went wrong.' } });
}

const CreateGroupSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  type: z.enum(['group', 'broadcast']).default('group'),
  memberIds: z.array(z.string().uuid()).max(999).optional(),
});

const AddMembersSchema = z.object({
  userIds: z.array(z.string().uuid()).min(1).max(50),
});

const PromoteMemberSchema = z.object({
  role: z.enum(['admin', 'member']),
});

const UpdateSettingsSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  whoCanSend: z.enum(['everyone', 'admins_only']).optional(),
  whoCanAddMembers: z.enum(['everyone', 'admins_only']).optional(),
});

const AnnouncementSchema = z.object({
  text: z.string().min(1).max(1000),
});

export async function createGroup(req: Request, res: Response) {
  try {
    const input = CreateGroupSchema.parse(req.body);
    const group = await svc.createGroup(req.userId, input);
    return res.status(201).json({ success: true, data: group });
  } catch (err) { return handleError(res, err); }
}

export async function listMyGroups(req: Request, res: Response) {
  try {
    const groups = await svc.listMyGroups(req.userId);
    return res.json({ success: true, data: groups });
  } catch (err) { return handleError(res, err); }
}

export async function getGroup(req: Request, res: Response) {
  try {
    const group = await svc.getGroupDetails(req.params.id, req.userId);
    return res.json({ success: true, data: group });
  } catch (err) { return handleError(res, err); }
}

export async function updateSettings(req: Request, res: Response) {
  try {
    const settings = UpdateSettingsSchema.parse(req.body);
    await svc.updateGroupSettings(req.params.id, req.userId, settings);
    return res.json({ success: true, data: { message: 'Group updated.' } });
  } catch (err) { return handleError(res, err); }
}

export async function addMembers(req: Request, res: Response) {
  try {
    const { userIds } = AddMembersSchema.parse(req.body);
    await svc.addMembers(req.params.id, req.userId, userIds);
    const io = req.app.get('io');
    if (io) {
      // Let new members' sockets join the room on their next connection
      io.to(`conv:${req.params.id}`).emit('message:new', {
        id: 'system', localId: 'system', conversationId: req.params.id,
        senderId: req.userId, type: 'system', ciphertext: '',
        createdAt: new Date().toISOString(),
      });
    }
    return res.json({ success: true, data: { message: `${userIds.length} member(s) added.` } });
  } catch (err) { return handleError(res, err); }
}

export async function removeMember(req: Request, res: Response) {
  try {
    await svc.removeMember(req.params.id, req.userId, req.params.memberId);
    return res.json({ success: true, data: { message: 'Member removed.' } });
  } catch (err) { return handleError(res, err); }
}

export async function leaveGroup(req: Request, res: Response) {
  try {
    await svc.leaveGroup(req.params.id, req.userId);
    return res.json({ success: true, data: { message: 'You left the group.' } });
  } catch (err) { return handleError(res, err); }
}

export async function promoteMember(req: Request, res: Response) {
  try {
    const { role } = PromoteMemberSchema.parse(req.body);
    await svc.promoteMember(req.params.id, req.userId, req.params.memberId, role);
    return res.json({ success: true, data: { message: `Member role updated to ${role}.` } });
  } catch (err) { return handleError(res, err); }
}

export async function generateInviteLink(req: Request, res: Response) {
  try {
    const result = await svc.generateInviteLink(req.params.id, req.userId);
    return res.json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
}

export async function revokeInviteLink(req: Request, res: Response) {
  try {
    await svc.revokeInviteLink(req.params.id, req.userId);
    return res.json({ success: true, data: { message: 'Invite link revoked.' } });
  } catch (err) { return handleError(res, err); }
}

export async function joinViaInvite(req: Request, res: Response) {
  try {
    const group = await svc.joinViaInvite(req.params.token, req.userId);
    return res.status(200).json({ success: true, data: group });
  } catch (err) { return handleError(res, err); }
}

export async function postAnnouncement(req: Request, res: Response) {
  try {
    const { text } = AnnouncementSchema.parse(req.body);
    const result = await svc.postAnnouncement(req.params.id, req.userId, text);
    const io = req.app.get('io');
    if (io) {
      io.to(`conv:${req.params.id}`).emit('message:new', {
        id: result.id, localId: result.id, conversationId: req.params.id,
        senderId: req.userId, type: 'system', ciphertext: '',
        createdAt: new Date().toISOString(),
      });
    }
    return res.json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
}
