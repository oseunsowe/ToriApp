import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as ctrl from './auth.controller';
import { requireAuth } from './auth.middleware';

const router = Router();

// ─── Rate limiters ────────────────────────────────────────────────────────────

// OTP requests: 3 per 10 minutes per IP (additional per-phone check in service)
const otpRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: 'RATE_LIMIT', message: 'Too many OTP requests. Try again in 10 minutes.' },
  },
});

// General auth rate limiter: 20 req/min per IP
const authRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: 'RATE_LIMIT', message: 'Too many requests.' },
  },
});

// Login lockout: 10 req/15min per IP for email login
const emailLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { success: false, error: { code: 'RATE_LIMIT', message: 'Too many login attempts.' } },
});

// Password reset: 3 per hour per IP
const resetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3,
  message: { success: false, error: { code: 'RATE_LIMIT', message: 'Too many reset requests.' } },
});

// ─── Routes ───────────────────────────────────────────────────────────────────

// Phone OTP
router.post('/phone/request-otp', otpRateLimiter, ctrl.requestOtp);
router.post('/phone/verify-otp', authRateLimiter, ctrl.verifyOtp);
router.post('/phone/change', requireAuth, otpRateLimiter, ctrl.requestPhoneChange);
router.post('/phone/change/confirm', requireAuth, authRateLimiter, ctrl.confirmPhoneChange);

// Email auth
router.post('/email/register', requireAuth, authRateLimiter, ctrl.registerEmail);
router.get('/email/verify/:token', ctrl.verifyEmail);
router.post('/email/login', emailLoginLimiter, ctrl.loginEmail);
router.post('/email/forgot-password', resetLimiter, ctrl.forgotPassword);
router.post('/email/reset-password', resetLimiter, ctrl.resetPassword);

// Token management
router.post('/refresh', authRateLimiter, ctrl.refreshToken);
router.post('/logout', ctrl.logout);
router.post('/logout-all', requireAuth, ctrl.logoutAll);

// Session management
router.get('/sessions', requireAuth, ctrl.listSessions);
router.delete('/sessions/:id', requireAuth, ctrl.deleteSession);

// 2FA
router.post('/2fa/setup', requireAuth, ctrl.setup2FA);
router.post('/2fa/confirm', requireAuth, ctrl.confirm2FA);
router.delete('/2fa', requireAuth, ctrl.disable2FA);

// Profile setup (after OTP verification)
router.post('/setup-username', requireAuth, ctrl.setupUsername);

// ─── DEV MODE ONLY ────────────────────────────────────────────────────────────
// Demo login for testing (only works in development)
if (process.env.NODE_ENV !== 'production') {
  router.post('/dev-login', ctrl.devLogin);
}

export { router as authRouter };
