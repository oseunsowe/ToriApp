import type { Request, Response, NextFunction } from 'express';
import { verifyToken } from './auth.service';
import { db, users } from '../../db';
import { eq } from 'drizzle-orm';

// Extend Express Request to carry authenticated user
declare global {
  namespace Express {
    interface Request {
      userId: string;
      user?: typeof users.$inferSelect;
    }
  }
}

/**
 * Verifies the Bearer access token (RS256 JWT).
 * Attaches req.userId on success.
 */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Missing Bearer token.' },
    });
    return;
  }

  const token = authHeader.slice(7);
  try {
    const payload = verifyToken(token);
    if (payload.type !== 'access') throw new Error('Wrong token type');
    req.userId = payload.sub as string;
    next();
  } catch {
    res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token.' },
    });
  }
}

/**
 * Same as requireAuth but also loads the full user record into req.user.
 * Use for routes that need user data (profile, etc.).
 */
export async function requireAuthWithUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  // First validate the JWT synchronously
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Missing Bearer token.' } });
    return;
  }
  try {
    const payload = verifyToken(authHeader.slice(7));
    if (payload.type !== 'access') throw new Error('Wrong token type');
    req.userId = payload.sub as string;
  } catch {
    res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token.' } });
    return;
  }

  // Then load the user record
  const user = await db.query.users.findFirst({ where: eq(users.id, req.userId) });
  if (!user || !user.isActive) {
    res.status(401).json({ success: false, error: { code: 'ACCOUNT_INACTIVE', message: 'Account not found or deactivated.' } });
    return;
  }
  req.user = user;
  next();
}

/**
 * Extract device info from request headers for session tracking.
 */
export function extractDeviceInfo(req: Request) {
  return {
    deviceName: (req.headers['x-device-name'] as string) ?? 'Unknown device',
    deviceFingerprint: (req.headers['x-device-fingerprint'] as string) ?? 'unknown',
    ipAddress: (req.ip ?? req.headers['x-forwarded-for'] ?? '0.0.0.0') as string,
    userAgent: req.headers['user-agent'],
  };
}
