import { Router } from 'express';
import { z, ZodError } from 'zod';
import type { Request, Response } from 'express';
import { requireAuth } from '../auth/auth.middleware';
import * as privacySvc from './privacy.service';
import * as deletionSvc from './deletion.service';
import * as exportSvc from './export.service';
import { DeletionError } from './deletion.service';
import { ExportError } from './export.service';

const router = Router();
router.use(requireAuth);

function handleError(res: Response, err: unknown) {
  if (err instanceof ZodError) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input.' } });
  }
  if (err instanceof DeletionError || err instanceof ExportError) {
    return res.status(err.statusCode).json({ success: false, error: { code: 'PRIVACY_ERROR', message: err.message } });
  }
  console.error('[Privacy]', err);
  return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Something went wrong.' } });
}

const PrivacySettingsSchema = z.object({
  lastSeenVisibility: z.enum(['everyone', 'contacts', 'nobody']).optional(),
  profilePhotoVisibility: z.enum(['everyone', 'contacts', 'nobody']).optional(),
});

// ─── Summary ──────────────────────────────────────────────────────────────────

router.get('/summary', async (req: Request, res: Response) => {
  try {
    const summary = await privacySvc.getPrivacySummary(req.userId);
    return res.json({ success: true, data: summary });
  } catch (err) { return handleError(res, err); }
});

router.patch('/settings', async (req: Request, res: Response) => {
  try {
    const settings = PrivacySettingsSchema.parse(req.body);
    await privacySvc.updatePrivacySettings(req.userId, settings);
    return res.json({ success: true, data: { message: 'Privacy settings updated.' } });
  } catch (err) { return handleError(res, err); }
});

// ─── Sessions ─────────────────────────────────────────────────────────────────

router.get('/sessions', async (req: Request, res: Response) => {
  try {
    const sessions = await privacySvc.listActiveSessions(req.userId);
    return res.json({ success: true, data: sessions });
  } catch (err) { return handleError(res, err); }
});

router.delete('/sessions/:id', async (req: Request, res: Response) => {
  try {
    await privacySvc.remoteLogout(req.userId, req.params.id);
    return res.json({ success: true, data: { message: 'Session terminated.' } });
  } catch (err) { return handleError(res, err); }
});

// ─── Data export ──────────────────────────────────────────────────────────────

router.post('/export', async (req: Request, res: Response) => {
  try {
    const result = await exportSvc.requestDataExport(req.userId);
    return res.status(202).json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
});

router.get('/export/status', async (req: Request, res: Response) => {
  try {
    const status = await exportSvc.getExportStatus(req.userId);
    return res.json({ success: true, data: status });
  } catch (err) { return handleError(res, err); }
});

router.get('/export/download/:token', async (req: Request, res: Response) => {
  try {
    const data = await exportSvc.downloadExport(req.params.token, req.userId);
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="toriapp_data_export_${req.userId}.json"`);
    return res.json(data);
  } catch (err) { return handleError(res, err); }
});

// ─── Account deletion ─────────────────────────────────────────────────────────

router.post('/delete-account', async (req: Request, res: Response) => {
  try {
    const ip = (req.ip ?? req.headers['x-forwarded-for'] ?? '0.0.0.0') as string;
    const result = await deletionSvc.requestAccountDeletion(req.userId, ip);
    return res.status(202).json({
      success: true,
      data: {
        ...result,
        message: `Your account will be permanently deleted on ${result.scheduledAt.toISOString()}. You can cancel before then.`,
      },
    });
  } catch (err) { return handleError(res, err); }
});

router.post('/delete-account/cancel', async (req: Request, res: Response) => {
  try {
    await deletionSvc.cancelDeletion(req.userId);
    return res.json({ success: true, data: { message: 'Account deletion cancelled. Welcome back!' } });
  } catch (err) { return handleError(res, err); }
});

router.get('/delete-account/status', async (req: Request, res: Response) => {
  try {
    const status = await deletionSvc.getDeletionStatus(req.userId);
    return res.json({ success: true, data: status });
  } catch (err) { return handleError(res, err); }
});

// ─── Audit log ────────────────────────────────────────────────────────────────

router.get('/audit-log', async (req: Request, res: Response) => {
  try {
    const limit = Math.min(Number(req.query.limit ?? 50), 200);
    const events = await privacySvc.getAuditLog(req.userId, limit);
    return res.json({ success: true, data: events, meta: { limit, count: events.length } });
  } catch (err) { return handleError(res, err); }
});

export { router as privacyRouter };
