import type { Request, Response } from 'express';
import * as authService from './auth.service';
import { extractDeviceInfo } from './auth.middleware';
import {
  RequestOtpSchema,
  VerifyOtpSchema,
  SetupUsernameSchema,
  RefreshTokenSchema,
} from './auth.validators';
import { ZodError } from 'zod';

// ─── Shared helpers ────────────────────────────────────────────────────────────

function handleError(res: Response, err: unknown) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Invalid input.', details: err.flatten() },
    });
  }
  if (err instanceof authService.AuthError) {
    return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: err.message } });
  }
  if (err instanceof authService.RateLimitError) {
    return res.status(429).json({ success: false, error: { code: 'RATE_LIMIT', message: err.message } });
  }
  if (err instanceof authService.ConflictError) {
    return res.status(409).json({ success: false, error: { code: 'CONFLICT', message: err.message } });
  }
  if (err instanceof authService.NotFoundError) {
    return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: err.message } });
  }
  console.error('[Auth]', err);
  return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Something went wrong.' } });
}

// ─── Phone OTP ────────────────────────────────────────────────────────────────

export async function requestOtp(req: Request, res: Response) {
  try {
    const input = RequestOtpSchema.parse(req.body);
    const result = await authService.requestOtp(input);
    const isDev = process.env.NODE_ENV !== 'production';
    return res.status(200).json({
      success: true,
      data: {
        phoneMasked: result.phoneMasked,
        devOtp: isDev ? result.devOtp : undefined, // Only in dev mode
      }
    });
  } catch (err) {
    return handleError(res, err);
  }
}

export async function verifyOtp(req: Request, res: Response) {
  try {
    const input = VerifyOtpSchema.parse(req.body);
    const device = extractDeviceInfo(req);
    const result = await authService.verifyOtp(input, device);
    return res.status(200).json({
      success: true,
      data: {
        accessToken: result.tokens.accessToken,
        refreshToken: result.tokens.refreshToken,
        expiresAt: result.tokens.expiresAt,
        isNewUser: result.isNewUser,
        user: {
          id: result.user.id,
          username: result.user.username,
          displayName: result.user.displayName,
          avatarUrl: result.user.avatarUrl,
          language: result.user.language,
          phoneMasked: result.user.phoneMasked,
        },
      },
    });
  } catch (err) {
    return handleError(res, err);
  }
}

// ─── DEV MODE LOGIN (no OTP required) ──────────────────────────────────────────
export async function devLogin(req: Request, res: Response) {
  if (process.env.NODE_ENV === 'production') {
    return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Dev login disabled in production' } });
  }
  try {
    const device = extractDeviceInfo(req);
    const result = await authService.devLogin(device);
    return res.status(200).json({
      success: true,
      data: {
        accessToken: result.tokens.accessToken,
        refreshToken: result.tokens.refreshToken,
        expiresAt: result.tokens.expiresAt,
        isNewUser: result.isNewUser,
        user: {
          id: result.user.id,
          username: result.user.username,
          displayName: result.user.displayName,
          avatarUrl: result.user.avatarUrl,
          language: result.user.language,
          phoneMasked: result.user.phoneMasked,
        },
      },
    });
  } catch (err) {
    return handleError(res, err);
  }
}

// ─── Token management ─────────────────────────────────────────────────────────

export async function refreshToken(req: Request, res: Response) {
  try {
    const { refreshToken: token } = RefreshTokenSchema.parse(req.body);
    const device = extractDeviceInfo(req);
    const tokens = await authService.refreshSession(token, device);
    return res.status(200).json({ success: true, data: tokens });
  } catch (err) {
    return handleError(res, err);
  }
}

export async function logout(req: Request, res: Response) {
  try {
    const { refreshToken: token } = RefreshTokenSchema.parse(req.body);
    await authService.logout(token);
    return res.status(200).json({ success: true, data: { message: 'Logged out.' } });
  } catch (err) {
    return handleError(res, err);
  }
}

export async function logoutAll(req: Request, res: Response) {
  try {
    await authService.logoutAll(req.userId);
    return res.status(200).json({ success: true, data: { message: 'All sessions terminated.' } });
  } catch (err) {
    return handleError(res, err);
  }
}

// ─── Sessions ─────────────────────────────────────────────────────────────────

export async function listSessions(req: Request, res: Response) {
  try {
    const sessions = await authService.listSessions(req.userId);
    return res.status(200).json({ success: true, data: sessions });
  } catch (err) {
    return handleError(res, err);
  }
}

export async function deleteSession(req: Request, res: Response) {
  try {
    await authService.deleteSession(req.userId, req.params.id);
    return res.status(200).json({ success: true, data: { message: 'Session terminated.' } });
  } catch (err) {
    return handleError(res, err);
  }
}

// ─── Profile setup ────────────────────────────────────────────────────────────

export async function setupUsername(req: Request, res: Response) {
  try {
    const input = SetupUsernameSchema.parse(req.body);
    await authService.setupUsername(req.userId, input);
    return res.status(200).json({ success: true, data: { message: 'Profile set up.' } });
  } catch (err) {
    return handleError(res, err);
  }
}

// ─── Email auth ───────────────────────────────────────────────────────────────

import { z } from 'zod';

const EmailRegisterSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(128),
});

const EmailLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const ForgotPasswordSchema = z.object({ email: z.string().email() });

const ResetPasswordSchema = z.object({
  token: z.string().length(64),
  newPassword: z.string().min(8).max(128),
});

export async function registerEmail(req: Request, res: Response) {
  try {
    const { email, password } = EmailRegisterSchema.parse(req.body);
    const result = await authService.registerEmail(req.userId, email, password);
    return res.status(201).json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
}

export async function verifyEmail(req: Request, res: Response) {
  try {
    const result = await authService.verifyEmail(req.params.token);
    return res.json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
}

export async function loginEmail(req: Request, res: Response) {
  try {
    const { email, password } = EmailLoginSchema.parse(req.body);
    const device = extractDeviceInfo(req);
    const result = await authService.loginEmail(email, password, device);
    return res.json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
}

export async function forgotPassword(req: Request, res: Response) {
  try {
    const { email } = ForgotPasswordSchema.parse(req.body);
    const result = await authService.forgotPassword(email);
    return res.json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
}

export async function resetPassword(req: Request, res: Response) {
  try {
    const { token, newPassword } = ResetPasswordSchema.parse(req.body);
    const result = await authService.resetPassword(token, newPassword);
    return res.json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
}

// ─── Phone change ─────────────────────────────────────────────────────────────

const PhoneChangeSchema = z.object({ phone: z.string().min(10) });
const PhoneChangeConfirmSchema = z.object({ otp: z.string().length(6) });

export async function requestPhoneChange(req: Request, res: Response) {
  try {
    const { phone } = PhoneChangeSchema.parse(req.body);
    const result = await authService.requestPhoneChange(req.userId, phone);
    return res.json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
}

export async function confirmPhoneChange(req: Request, res: Response) {
  try {
    const { otp } = PhoneChangeConfirmSchema.parse(req.body);
    const result = await authService.confirmPhoneChange(req.userId, otp);
    return res.json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
}

// ─── 2FA ──────────────────────────────────────────────────────────────────────

const TotpTokenSchema = z.object({ token: z.string().length(6) });

export async function setup2FA(req: Request, res: Response) {
  try {
    const result = await authService.setup2FA(req.userId);
    return res.json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
}

export async function confirm2FA(req: Request, res: Response) {
  try {
    const { token } = TotpTokenSchema.parse(req.body);
    const result = await authService.confirm2FA(req.userId, token);
    return res.json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
}

export async function disable2FA(req: Request, res: Response) {
  try {
    const { token } = TotpTokenSchema.parse(req.body);
    const result = await authService.disable2FA(req.userId, token);
    return res.json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
}
