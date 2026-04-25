import { randomBytes, createHash, timingSafeEqual } from 'crypto';
import bcrypt from 'bcryptjs';
import speakeasy from 'speakeasy';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { eq, and, gt } from 'drizzle-orm';
import { db, users, userSessions, wallets } from '../../db';
import { redis } from '../../lib/redis';
import { maskPhone, normalizeNigerianPhone, hashPhone } from '@toriapp/shared';
import { saveOtp, getOtp, deleteOtp } from './otp-store';
import {
  sendEmailVerification,
  sendPasswordResetEmail,
  sendNewDeviceAlert,
} from '../../lib/email';
import type { RequestOtpInput, VerifyOtpInput, SetupUsernameInput } from '@toriapp/shared';

const EMAIL_VERIFY_TTL = 86400;   // 24 hours
const PASSWORD_RESET_TTL = 3600;  // 1 hour
const EMAIL_LOGIN_MAX_ATTEMPTS = 5;
const EMAIL_LOGIN_LOCKOUT = 900;  // 15 minutes

const OTP_TTL = 300; // 5 minutes
const OTP_RATE_LIMIT_WINDOW = 600; // 10 minutes
const OTP_MAX_REQUESTS = 3;
const ACCESS_TOKEN_TTL = '15m';
const REFRESH_TOKEN_TTL_DAYS = 30;

// In-memory rate limiting fallback for when Redis is unavailable
interface RateLimitEntry {
  count: number;
  expiresAt: number;
}
const inMemoryRateLimit = new Map<string, RateLimitEntry>();

// Clean up expired rate limit entries every 10 minutes
setInterval(() => {
  const now = Date.now();
  let count = 0;
  for (const [key, entry] of inMemoryRateLimit.entries()) {
    if (now > entry.expiresAt) {
      inMemoryRateLimit.delete(key);
      count++;
    }
  }
  if (count > 0) {
    console.log(`[RateLimit] Cleaned up ${count} expired entries`);
  }
}, 10 * 60 * 1000);

// ─── JWT helpers ──────────────────────────────────────────────────────────────

function getJwtKeys() {
  const privateKey = Buffer.from(process.env.JWT_PRIVATE_KEY ?? '', 'base64').toString('utf8');
  const publicKey = Buffer.from(process.env.JWT_PUBLIC_KEY ?? '', 'base64').toString('utf8');
  if (!privateKey || !publicKey) throw new Error('JWT keys not configured');
  return { privateKey, publicKey };
}

export function signAccessToken(userId: string): string {
  const { privateKey } = getJwtKeys();
  return jwt.sign({ sub: userId, type: 'access' }, privateKey, {
    algorithm: 'RS256',
    expiresIn: ACCESS_TOKEN_TTL,
  });
}

export function signRefreshToken(userId: string, sessionId: string): string {
  const { privateKey } = getJwtKeys();
  return jwt.sign({ sub: userId, sid: sessionId, type: 'refresh' }, privateKey, {
    algorithm: 'RS256',
    expiresIn: `${REFRESH_TOKEN_TTL_DAYS}d`,
  });
}

export function verifyToken(token: string): jwt.JwtPayload {
  const { publicKey } = getJwtKeys();
  return jwt.verify(token, publicKey, { algorithms: ['RS256'] }) as jwt.JwtPayload;
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

// ─── OTP helpers ──────────────────────────────────────────────────────────────

function generateOtp(): string {
  // Cryptographically secure 6-digit OTP
  const bytes = randomBytes(4);
  const num = bytes.readUInt32BE(0) % 1_000_000;
  return num.toString().padStart(6, '0');
}

function otpRateKey(phone: string): string {
  return `otp:rate:${hashPhone_sync(phone)}`;
}

function otpStoreKey(phone: string): string {
  return `otp:code:${hashPhone_sync(phone)}`;
}

// Sync SHA-256 for Redis key generation (not storage)
function hashPhone_sync(phone: string): string {
  return createHash('sha256').update(phone).digest('hex');
}

// Rate limiting with Redis fallback to in-memory
async function checkOtpRateLimit(phone: string): Promise<void> {
  const rateKey = otpRateKey(phone);

  try {
    // Try Redis first
    const requestCount = await redis.incr(rateKey);
    if (requestCount === 1) {
      await redis.expire(rateKey, OTP_RATE_LIMIT_WINDOW);
    }
    if (requestCount > OTP_MAX_REQUESTS) {
      const ttl = await redis.ttl(rateKey);
      throw new RateLimitError(`Too many OTP requests. Try again in ${Math.ceil(ttl / 60)} minutes.`);
    }
  } catch (err) {
    // Redis failed, use in-memory fallback
    console.warn(`[RateLimit] Redis unavailable, using in-memory fallback for ${rateKey}`);
    const now = Date.now();
    const entry = inMemoryRateLimit.get(rateKey);

    if (entry && now <= entry.expiresAt) {
      // Entry still valid
      entry.count++;
      if (entry.count > OTP_MAX_REQUESTS) {
        const minutesLeft = Math.ceil((entry.expiresAt - now) / 60000);
        throw new RateLimitError(`Too many OTP requests. Try again in ${minutesLeft} minutes.`);
      }
    } else {
      // Create new entry
      inMemoryRateLimit.set(rateKey, {
        count: 1,
        expiresAt: now + OTP_RATE_LIMIT_WINDOW * 1000,
      });
    }
  }
}

// ─── Phone OTP flow ───────────────────────────────────────────────────────────

export async function requestOtp(input: RequestOtpInput) {
  const phone = normalizeNigerianPhone(input.phone);

  // Check rate limit (with Redis fallback to in-memory)
  await checkOtpRateLimit(phone);

  const otp = generateOtp();
  const otpHash = bcrypt.hashSync(otp, 10);

  // Store hashed OTP using Redis with in-memory fallback
  await saveOtp(otpStoreKey(phone), otpHash, OTP_TTL);

  // Send via Termii SMS only in production
  if (process.env.NODE_ENV === 'production') {
    await sendOtpSms(phone, otp);
  } else {
    console.log(`[Dev] OTP for ${maskPhone(phone)}: ${otp}`);
  }

  return {
    phoneMasked: maskPhone(phone),
    devOtp: otp,
  };
}

// ─── DEV LOGIN (bypasses OTP) ─────────────────────────────────────────────────

export async function devLogin(deviceInfo: DeviceInfo) {
  const testPhone = '+2348095577705'; // Test phone number
  const phoneHash = await hashPhone(testPhone);

  // Find or create user
  let user = await db.query.users.findFirst({
    where: eq(users.phoneHash, phoneHash),
  });

  const isNewUser = !user;
  if (!user) {
    const userId = uuidv4();
    await db.insert(users).values({
      id: userId,
      phoneHash,
      phoneMasked: maskPhone(testPhone),
      username: 'demo_user',
      displayName: 'Demo User',
      avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
      language: 'en',
    });
    // Create wallet immediately
    await db.insert(wallets).values({
      id: uuidv4(),
      userId,
      balanceKobo: 50000000, // ₦500,000 for testing
    });
    user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  }

  if (!user) throw new Error('Failed to create user');

  const tokens = await createSession(user.id, deviceInfo);
  console.log('[DevLogin] ✓ Demo user logged in:', maskPhone(testPhone));

  return { user, tokens, isNewUser };
}

export async function verifyOtp(input: VerifyOtpInput, deviceInfo: DeviceInfo) {
  const phone = normalizeNigerianPhone(input.phone);
  const storeKey = otpStoreKey(phone);

  const storedHash = await getOtp(storeKey);
  if (!storedHash) {
    throw new AuthError('OTP expired or not found. Request a new one.');
  }

  // Constant-time comparison via bcrypt (prevents timing attacks)
  const isValid = await bcrypt.compare(input.otp, storedHash);
  if (!isValid) {
    throw new AuthError('Invalid OTP.');
  }

  // Single-use: delete immediately after successful verify
  await deleteOtp(storeKey);

  const phoneHash = await hashPhone(phone);

  // Find or create user
  let user = await db.query.users.findFirst({
    where: eq(users.phoneHash, phoneHash),
  });

  const isNewUser = !user;
  if (!user) {
    const userId = uuidv4();
    await db.insert(users).values({
      id: userId,
      phoneHash,
      phoneMasked: maskPhone(phone),
      username: `user_${randomBytes(4).toString('hex')}`, // Temp username until setup
      displayName: maskPhone(phone),
    });
    // Create wallet immediately on registration
    await db.insert(wallets).values({
      id: uuidv4(),
      userId,
      balanceKobo: 0,
    });
    user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  }

  if (!user) throw new Error('Failed to create user');

  const tokens = await createSession(user.id, deviceInfo);

  // New device alert — send email if user has a verified email
  if (!isNewUser && user.email && user.emailVerified) {
    const knownDevices = await db
      .select({ fingerprint: userSessions.deviceFingerprint })
      .from(userSessions)
      .where(eq(userSessions.userId, user.id));
    const isNewDevice = !knownDevices.some((s) => s.fingerprint === deviceInfo.deviceFingerprint);
    if (isNewDevice) {
      sendNewDeviceAlert(user.email, user.displayName, deviceInfo.deviceName, deviceInfo.ipAddress).catch(() => {});
    }
  }

  return { user, tokens, isNewUser };
}

// ─── Session management ───────────────────────────────────────────────────────

interface DeviceInfo {
  deviceName: string;
  deviceFingerprint: string;
  ipAddress: string;
  userAgent?: string;
}

async function createSession(userId: string, device: DeviceInfo) {
  const sessionId = uuidv4();
  const accessToken = signAccessToken(userId);
  const refreshToken = signRefreshToken(userId, sessionId);
  const tokenHash = hashToken(refreshToken);

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_TTL_DAYS);

  await db.insert(userSessions).values({
    id: sessionId,
    userId,
    tokenHash,
    deviceName: device.deviceName,
    deviceFingerprint: device.deviceFingerprint,
    ipAddress: device.ipAddress,
    userAgent: device.userAgent,
    expiresAt,
  });

  return { accessToken, refreshToken, expiresAt };
}

export async function refreshSession(rawRefreshToken: string, device: DeviceInfo) {
  let payload: jwt.JwtPayload;
  try {
    payload = verifyToken(rawRefreshToken);
  } catch {
    throw new AuthError('Invalid or expired refresh token.');
  }

  if (payload.type !== 'refresh') throw new AuthError('Invalid token type.');

  const tokenHash = hashToken(rawRefreshToken);

  // Check token exists and is not blacklisted
  const session = await db.query.userSessions.findFirst({
    where: and(
      eq(userSessions.tokenHash, tokenHash),
      gt(userSessions.expiresAt, new Date())
    ),
  });

  if (!session) throw new AuthError('Session not found or expired.');

  // Rotate: delete old session, create new one
  await db.delete(userSessions).where(eq(userSessions.id, session.id));
  const tokens = await createSession(session.userId, device);

  return tokens;
}

export async function logout(rawRefreshToken: string) {
  const tokenHash = hashToken(rawRefreshToken);
  await db.delete(userSessions).where(eq(userSessions.tokenHash, tokenHash));
}

export async function logoutAll(userId: string) {
  await db.delete(userSessions).where(eq(userSessions.userId, userId));
}

export async function listSessions(userId: string) {
  return db.query.userSessions.findMany({
    where: and(
      eq(userSessions.userId, userId),
      gt(userSessions.expiresAt, new Date())
    ),
    columns: {
      id: true,
      deviceName: true,
      ipAddress: true,
      lastActiveAt: true,
      createdAt: true,
      tokenHash: false, // Never expose
    },
  });
}

export async function deleteSession(userId: string, sessionId: string) {
  const session = await db.query.userSessions.findFirst({
    where: and(eq(userSessions.id, sessionId), eq(userSessions.userId, userId)),
  });
  if (!session) throw new NotFoundError('Session not found.');
  await db.delete(userSessions).where(eq(userSessions.id, sessionId));
}

// ─── Username setup ───────────────────────────────────────────────────────────

export async function setupUsername(userId: string, input: SetupUsernameInput) {
  const existing = await db.query.users.findFirst({
    where: eq(users.username, input.username),
  });
  if (existing && existing.id !== userId) {
    throw new ConflictError('Username already taken.');
  }

  await db
    .update(users)
    .set({
      username: input.username,
      displayName: input.displayName,
      language: input.language,
    })
    .where(eq(users.id, userId));
}

// ─── Email auth ───────────────────────────────────────────────────────────────

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com','guerrillamail.com','tempmail.com','throwam.com','yopmail.com',
  'sharklasers.com','guerrillamailblock.com','spam4.me','trashmail.com','maildrop.cc',
]);

function isDisposableEmail(email: string): boolean {
  const domain = email.split('@')[1]?.toLowerCase() ?? '';
  return DISPOSABLE_DOMAINS.has(domain);
}

function emailVerifyKey(token: string) { return `email:verify:${token}`; }
function emailResetKey(token: string)  { return `email:reset:${token}`;  }
function emailLoginAttemptsKey(email: string) {
  return `email:attempts:${createHash('sha256').update(email.toLowerCase()).digest('hex')}`;
}

export async function registerEmail(
  userId: string,
  email: string,
  password: string
) {
  const normalised = email.toLowerCase().trim();
  if (isDisposableEmail(normalised)) throw new AuthError('Disposable email addresses are not allowed.');

  // Check uniqueness
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, normalised));
  if (existing) throw new ConflictError('Email already registered.');

  const passwordHash = await bcrypt.hash(password, 12);
  const token = randomBytes(32).toString('hex');

  await db.update(users)
    .set({ email: normalised, passwordHash, emailVerified: false })
    .where(eq(users.id, userId));

  await redis.setex(emailVerifyKey(token), EMAIL_VERIFY_TTL, userId);

  // Get user name for email
  const [user] = await db.select({ displayName: users.displayName }).from(users).where(eq(users.id, userId));
  await sendEmailVerification(normalised, user?.displayName ?? 'there', token);

  return { message: 'Verification email sent.' };
}

export async function verifyEmail(token: string) {
  const userId = await redis.get(emailVerifyKey(token));
  if (!userId) throw new AuthError('Verification link is invalid or expired.');

  await db.update(users).set({ emailVerified: true }).where(eq(users.id, userId));
  await redis.del(emailVerifyKey(token));
  return { message: 'Email verified.' };
}

export async function loginEmail(
  email: string,
  password: string,
  device: DeviceInfo
) {
  const normalised = email.toLowerCase().trim();
  const attemptsKey = emailLoginAttemptsKey(normalised);

  // Check lockout
  const attempts = Number(await redis.get(attemptsKey) ?? 0);
  if (attempts >= EMAIL_LOGIN_MAX_ATTEMPTS) {
    const ttl = await redis.ttl(attemptsKey);
    throw new RateLimitError(`Too many failed attempts. Try again in ${Math.ceil(ttl / 60)} minutes.`);
  }

  const [user] = await db.select().from(users).where(
    and(eq(users.email, normalised), eq(users.isActive, true))
  );
  if (!user?.passwordHash) {
    await redis.setex(attemptsKey, EMAIL_LOGIN_LOCKOUT, String(attempts + 1));
    throw new AuthError('Invalid email or password.');
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    const next = attempts + 1;
    await redis.setex(attemptsKey, EMAIL_LOGIN_LOCKOUT, String(next));
    if (next >= EMAIL_LOGIN_MAX_ATTEMPTS) {
      throw new RateLimitError('Account locked for 15 minutes after too many failed attempts.');
    }
    throw new AuthError('Invalid email or password.');
  }

  // Successful login — clear attempts
  await redis.del(attemptsKey);

  const tokens = await createSession(user.id, device);

  // New device alert
  const knownDevices = await db.select({ fingerprint: userSessions.deviceFingerprint })
    .from(userSessions).where(eq(userSessions.userId, user.id));
  const isNewDevice = !knownDevices.some((s) => s.fingerprint === device.deviceFingerprint);
  if (isNewDevice && user.email) {
    sendNewDeviceAlert(user.email, user.displayName, device.deviceName, device.ipAddress).catch(() => {});
  }

  return { ...tokens, user: { id: user.id, username: user.username, displayName: user.displayName } };
}

export async function forgotPassword(email: string) {
  const normalised = email.toLowerCase().trim();
  const [user] = await db.select({ id: users.id, displayName: users.displayName })
    .from(users).where(eq(users.email, normalised));

  // Always return success to prevent email enumeration
  if (!user) return { message: 'If that email is registered, a reset link was sent.' };

  const token = randomBytes(32).toString('hex');
  await redis.setex(emailResetKey(token), PASSWORD_RESET_TTL, user.id);
  await sendPasswordResetEmail(normalised, user.displayName, token);
  return { message: 'If that email is registered, a reset link was sent.' };
}

export async function resetPassword(token: string, newPassword: string) {
  const userId = await redis.get(emailResetKey(token));
  if (!userId) throw new AuthError('Reset link is invalid or expired.');

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await db.update(users).set({ passwordHash }).where(eq(users.id, userId));
  await redis.del(emailResetKey(token));

  // Invalidate all sessions for security
  await logoutAll(userId);
  return { message: 'Password reset. Please log in again.' };
}

// ─── Phone change ─────────────────────────────────────────────────────────────

export async function requestPhoneChange(userId: string, newPhone: string) {
  const normalised = normalizeNigerianPhone(newPhone);
  const newHash = await hashPhone(normalised);

  // Check not already taken
  const [taken] = await db.select({ id: users.id }).from(users).where(eq(users.phoneHash, newHash));
  if (taken) throw new ConflictError('That phone number is already in use.');

  // Reuse OTP flow for new number
  const otp = generateOtp();
  const otpHash = createHash('sha256').update(otp).digest('hex');
  const key = `phone:change:${userId}`;

  await redis.setex(key, OTP_TTL, JSON.stringify({ otpHash, newPhone: normalised, newHash }));
  await sendOtpSms(normalised, otp);
  return { message: 'OTP sent to new number.' };
}

export async function confirmPhoneChange(userId: string, otp: string) {
  const key = `phone:change:${userId}`;
  const raw = await redis.get(key);
  if (!raw) throw new AuthError('OTP expired or not requested.');

  const { otpHash, newPhone, newHash } = JSON.parse(raw) as {
    otpHash: string; newPhone: string; newHash: string;
  };

  const inputHash = createHash('sha256').update(otp).digest('hex');
  const a = Buffer.from(otpHash, 'hex');
  const b = Buffer.from(inputHash, 'hex');
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new AuthError('Invalid OTP.');
  }

  const maskedNew = maskPhone(newPhone);
  await db.update(users)
    .set({ phoneHash: newHash, phoneMasked: maskedNew })
    .where(eq(users.id, userId));
  await redis.del(key);
  await logoutAll(userId); // Security: force re-login after phone change
  return { message: 'Phone number updated. Please log in again.' };
}

// ─── 2FA / TOTP ───────────────────────────────────────────────────────────────

export async function setup2FA(userId: string) {
  const [user] = await db.select({ displayName: users.displayName }).from(users).where(eq(users.id, userId));
  const secret = speakeasy.generateSecret({
    name: `Toriapp:${user?.displayName ?? userId}`,
    issuer: 'Toriapp',
    length: 20,
  });
  // Store secret temporarily until user confirms with a valid code
  const pendingKey = `2fa:setup:${userId}`;
  await redis.setex(pendingKey, 600, secret.base32); // 10 min to confirm
  return {
    otpauthUrl: secret.otpauth_url,
    base32: secret.base32,
  };
}

export async function confirm2FA(userId: string, token: string) {
  const pendingKey = `2fa:setup:${userId}`;
  const secret = await redis.get(pendingKey);
  if (!secret) throw new AuthError('2FA setup expired. Start over.');

  const valid = speakeasy.totp.verify({ secret, encoding: 'base32', token, window: 1 });
  if (!valid) throw new AuthError('Invalid authenticator code.');

  await db.update(users)
    .set({ twoFactorEnabled: true, twoFactorSecret: secret })
    .where(eq(users.id, userId));
  await redis.del(pendingKey);
  return { message: '2FA enabled.' };
}

export async function disable2FA(userId: string, token: string) {
  const [user] = await db.select({ twoFactorSecret: users.twoFactorSecret })
    .from(users).where(eq(users.id, userId));
  if (!user?.twoFactorSecret) throw new AuthError('2FA is not enabled.');

  const valid = speakeasy.totp.verify({
    secret: user.twoFactorSecret,
    encoding: 'base32',
    token,
    window: 1,
  });
  if (!valid) throw new AuthError('Invalid authenticator code.');

  await db.update(users)
    .set({ twoFactorEnabled: false, twoFactorSecret: null })
    .where(eq(users.id, userId));
  return { message: '2FA disabled.' };
}

export async function verify2FAToken(userId: string, token: string): Promise<boolean> {
  const [user] = await db.select({ twoFactorSecret: users.twoFactorSecret })
    .from(users).where(eq(users.id, userId));
  if (!user?.twoFactorSecret) return true; // 2FA not enabled — pass through
  return speakeasy.totp.verify({ secret: user.twoFactorSecret, encoding: 'base32', token, window: 1 });
}

// ─── Termii SMS integration ───────────────────────────────────────────────────

async function sendOtpSms(phone: string, otp: string): Promise<void> {
  const apiKey = process.env.TERMII_API_KEY;
  const baseUrl = process.env.TERMII_BASE_URL ?? 'https://api.ng.termii.com/api';
  const senderId = process.env.TERMII_SENDER_ID ?? 'TORIAPP';

  if (!apiKey) {
    console.error('[Termii] API key not configured');
    throw new AuthError('SMS service not configured. Please try again later.');
  }

  try {
    const response = await fetch(`${baseUrl}/sms/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: phone,
        from: senderId,
        sms: `Your Toriapp verification code is ${otp}. Valid for 5 minutes. Do not share with anyone.`,
        type: 'plain',
        api_key: apiKey,
        channel: 'generic',
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      console.error(`[Termii] SMS failed for ${maskPhone(phone)}: ${err}`);
      throw new AuthError('Failed to send OTP via SMS. Check your phone number and try again.');
    }

    console.log('[Termii] ✓ OTP sent to', maskPhone(phone));
  } catch (err: any) {
    if (err instanceof AuthError) throw err;
    console.error('[Termii] Error:', err?.message);
    throw new AuthError('SMS service error. Please try again in a moment.');
  }
}

// ─── Custom errors ────────────────────────────────────────────────────────────

export class AuthError extends Error {
  readonly statusCode = 401;
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

export class RateLimitError extends Error {
  readonly statusCode = 429;
  constructor(message: string) {
    super(message);
    this.name = 'RateLimitError';
  }
}

export class ConflictError extends Error {
  readonly statusCode = 409;
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

export class NotFoundError extends Error {
  readonly statusCode = 404;
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}
