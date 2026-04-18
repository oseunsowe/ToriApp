import type { Request, Response } from 'express';
import { z, ZodError } from 'zod';
import * as svc from './ajo.service';

function handleError(res: Response, err: unknown) {
  if (err instanceof ZodError) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input.', details: err.flatten() } });
  }
  const message = err instanceof Error ? err.message : 'Something went wrong.';
  const status =
    message.includes('not found') ? 404 :
    message.includes('not a member') || message.includes('organiser') || message.includes('Access denied') ? 403 :
    message.includes('already') || message.includes('Insufficient') ? 400 : 500;
  return res.status(status).json({ success: false, error: { code: 'AJO_ERROR', message } });
}

// ─── List user's groups ────────────────────────────────────────────────────────

export async function listGroups(req: Request, res: Response) {
  try {
    const groups = await svc.listUserAjoGroups(req.userId);
    return res.json({ success: true, data: groups });
  } catch (err) { return handleError(res, err); }
}

// ─── Get by ID ────────────────────────────────────────────────────────────────

export async function getGroupById(req: Request, res: Response) {
  try {
    const group = await svc.getAjoGroupById(req.params.ajoGroupId, req.userId);
    return res.json({ success: true, data: group });
  } catch (err) { return handleError(res, err); }
}

// ─── Create ───────────────────────────────────────────────────────────────────

const CreateSchema = z.object({
  conversationId: z.string().uuid(),
  name: z.string().min(3).max(80),
  contributionAmountKobo: z.number().int().min(5000),
  cycle: z.enum(['daily', 'weekly', 'monthly']).default('monthly'),
  totalMembers: z.number().int().min(2).max(50),
});

export async function createGroup(req: Request, res: Response) {
  try {
    const body = CreateSchema.parse(req.body);
    const group = await svc.createAjoGroup({ ...body, createdBy: req.userId });
    return res.status(201).json({ success: true, data: group });
  } catch (err) { return handleError(res, err); }
}

// ─── Get group ─────────────────────────────────────────────────────────────────

export async function getGroup(req: Request, res: Response) {
  try {
    const group = await svc.getAjoGroup(req.params.conversationId, req.userId);
    return res.json({ success: true, data: group });
  } catch (err) { return handleError(res, err); }
}

// ─── Contribute ───────────────────────────────────────────────────────────────

export async function contribute(req: Request, res: Response) {
  try {
    const result = await svc.contributeToAjo(req.params.ajoGroupId, req.userId);
    return res.json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
}

// ─── Add member ────────────────────────────────────────────────────────────────

const AddMemberSchema = z.object({
  userId: z.string().uuid(),
});

export async function addMember(req: Request, res: Response) {
  try {
    const { userId } = AddMemberSchema.parse(req.body);
    const group = await svc.addMemberToAjoGroup(req.params.ajoGroupId, userId, req.userId);
    return res.json({ success: true, data: group });
  } catch (err) { return handleError(res, err); }
}

// ─── Activate group ────────────────────────────────────────────────────────────

export async function activate(req: Request, res: Response) {
  try {
    const group = await svc.activateAjoGroup(req.params.ajoGroupId, req.userId);
    return res.json({ success: true, data: group });
  } catch (err) { return handleError(res, err); }
}

// ─── Dissolve ─────────────────────────────────────────────────────────────────

export async function dissolve(req: Request, res: Response) {
  try {
    await svc.dissolveAjoGroup(req.params.ajoGroupId, req.userId);
    return res.json({ success: true, data: { message: 'Ajo group dissolved. Refunds issued.' } });
  } catch (err) { return handleError(res, err); }
}

// ─── Statement ────────────────────────────────────────────────────────────────

export async function statement(req: Request, res: Response) {
  try {
    const data = await svc.getAjoStatement(req.params.ajoGroupId, req.userId);

    // Return JSON — client can render as PDF or display inline
    // Set Content-Disposition so mobile can offer "Save as PDF" via expo-sharing
    const accept = req.headers.accept ?? '';
    if (accept.includes('application/json') || !accept.includes('text/html')) {
      return res.json({ success: true, data });
    }
    // Minimal HTML table for browser download
    res.setHeader('Content-Type', 'text/html');
    return res.send(renderStatementHtml(data));
  } catch (err) { return handleError(res, err); }
}

// ─── HTML statement template ──────────────────────────────────────────────────

function renderStatementHtml(data: Awaited<ReturnType<typeof svc.getAjoStatement>>) {
  const rows = data.contributions
    .map(
      (c) =>
        `<tr><td>${c.round}</td><td>${c.name}</td><td>₦${(c.amountKobo / 100).toLocaleString()}</td><td>${new Date(c.paidAt).toLocaleDateString('en-NG')}</td></tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>${data.group.name} — Ajo Statement</title>
<style>body{font-family:Arial,sans-serif;background:#0D0D0D;color:#fff;padding:24px}
table{width:100%;border-collapse:collapse;margin-top:16px}
th,td{border:1px solid #333;padding:8px;text-align:left}th{background:#1A1A1A;color:#00C896}</style>
</head>
<body>
<h1 style="color:#00C896">${data.group.name}</h1>
<p>Cycle: ${data.group.cycle} | Members: ${data.group.totalMembers} | Status: ${data.group.status}</p>
<p>Contribution: ₦${(data.group.contributionAmountKobo / 100).toLocaleString()} | Rounds completed: ${data.summary.roundsCompleted}</p>
<h2>Contribution History</h2>
<table><tr><th>Round</th><th>Member</th><th>Amount</th><th>Date</th></tr>${rows}</table>
<p style="color:#555;font-size:12px;margin-top:24px">Generated by Toriapp · Synlix Tech Hub, Abuja 🇳🇬</p>
</body></html>`;
}
