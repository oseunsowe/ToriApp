/**
 * OTP Storage with Redis fallback to in-memory Map
 * Redis preferred, but in-memory works for dev/testing when Redis unavailable
 */
import { redis } from '../../lib/redis';

interface OtpEntry {
  code: string;
  expiresAt: number;
}

const inMemoryStore = new Map<string, OtpEntry>();

export async function saveOtp(phone: string, code: string, ttlSeconds: number = 300): Promise<void> {
  try {
    await redis.setex(`otp:${phone}`, ttlSeconds, code);
    console.log(`[OTP] Saved to Redis: ${phone}`);
  } catch (err) {
    console.warn(`[OTP] Redis unavailable, using in-memory fallback: ${err}`);
    inMemoryStore.set(phone, {
      code,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }
}

export async function getOtp(phone: string): Promise<string | null> {
  try {
    const code = await redis.get(`otp:${phone}`);
    return code ?? null;
  } catch (err) {
    console.warn(`[OTP] Redis unavailable, checking in-memory: ${err}`);
    const entry = inMemoryStore.get(phone);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      inMemoryStore.delete(phone);
      return null;
    }
    return entry.code;
  }
}

export async function deleteOtp(phone: string): Promise<void> {
  try {
    await redis.del(`otp:${phone}`);
  } catch (err) {
    console.warn(`[OTP] Redis delete failed: ${err}`);
  }
  inMemoryStore.delete(phone);
}

// Cleanup expired entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  let count = 0;
  for (const [phone, entry] of inMemoryStore.entries()) {
    if (now > entry.expiresAt) {
      inMemoryStore.delete(phone);
      count++;
    }
  }
  if (count > 0) {
    console.log(`[OTP] Cleaned up ${count} expired in-memory entries`);
  }
}, 5 * 60 * 1000);
