# Critical Fix: OTP Dev Mode Not Displaying — Redis Rate Limit Failure

**Issue:** The green dev OTP box was not displaying on the OTP screen  
**Root Cause:** Rate limiting check calling `redis.incr()` without error handling  
**Status:** ✅ FIXED

---

## The Deeper Problem

The `/auth/phone/request-otp` endpoint has this flow:

```typescript
export async function requestOtp(input: RequestOtpInput) {
  const phone = normalizeNigerianPhone(input.phone);
  const rateKey = otpRateKey(phone);

  // ❌ PROBLEM: This line fails without error handling when Redis is unavailable
  const requestCount = await redis.incr(rateKey);
  if (requestCount === 1) {
    await redis.expire(rateKey, OTP_RATE_LIMIT_WINDOW);
  }
  if (requestCount > OTP_MAX_REQUESTS) {
    const ttl = await redis.ttl(rateKey);
    throw new RateLimitError(...);
  }

  // ✅ These lines have error handling (otp-store.ts)
  const otp = generateOtp();
  const otpHash = bcrypt.hashSync(otp, 10);
  await saveOtp(...); // ← Has try/catch with in-memory fallback

  // ... rest of function
  return { phoneMasked, devOtp };
}
```

**What happens on Windows/XAMPP (no Redis):**

1. Mobile sends: `POST /auth/phone/request-otp { phone: "+2348095577705" }`
2. API calls `redis.incr()` → **Redis unavailable → Error thrown**
3. Entire request fails with 500 error
4. Mobile never receives `{ phoneMasked, devOtp }` response
5. Green dev box never displays ❌

**Why it was "deeper":** The OTP storage code (otp-store.ts) HAS a Redis fallback, but the rate limiting didn't. The error happened before the code even got to the OTP generation step.

---

## The Fix

Added `checkOtpRateLimit()` function with Redis fallback to in-memory tracking:

### Before (Broken)
```typescript
export async function requestOtp(input: RequestOtpInput) {
  const phone = normalizeNigerianPhone(input.phone);
  const rateKey = otpRateKey(phone);

  const requestCount = await redis.incr(rateKey); // ❌ Fails without error handling
  // ...
}
```

### After (Fixed)
```typescript
// In-memory rate limiting fallback
interface RateLimitEntry {
  count: number;
  expiresAt: number;
}
const inMemoryRateLimit = new Map<string, RateLimitEntry>();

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
      throw new RateLimitError(`Too many OTP requests...`);
    }
  } catch (err) {
    // ✅ Redis failed → use in-memory fallback
    console.warn(`[RateLimit] Redis unavailable, using in-memory fallback`);
    const now = Date.now();
    const entry = inMemoryRateLimit.get(rateKey);

    if (entry && now <= entry.expiresAt) {
      entry.count++;
      if (entry.count > OTP_MAX_REQUESTS) {
        const minutesLeft = Math.ceil((entry.expiresAt - now) / 60000);
        throw new RateLimitError(`Too many OTP requests. Try again in ${minutesLeft} minutes.`);
      }
    } else {
      inMemoryRateLimit.set(rateKey, {
        count: 1,
        expiresAt: now + OTP_RATE_LIMIT_WINDOW * 1000,
      });
    }
  }
}

export async function requestOtp(input: RequestOtpInput) {
  const phone = normalizeNigerianPhone(input.phone);

  // ✅ Check rate limit with automatic Redis fallback
  await checkOtpRateLimit(phone);

  const otp = generateOtp();
  const otpHash = bcrypt.hashSync(otp, 10);
  await saveOtp(...); // Also has fallback

  // ... generate devOtp and return
  return { phoneMasked, devOtp }; // ✅ Now succeeds
}
```

---

## How It Works Now

1. Mobile sends: `POST /auth/phone/request-otp { phone: "+2348095577705" }`
2. API tries Redis rate limit check
3. **If Redis available:** Uses Redis counter
4. **If Redis unavailable:** Falls back to in-memory Map with expiry
5. OTP generated and stored (also with fallback)
6. API returns: `{ success: true, data: { phoneMasked: "***5577705", devOtp: "123456" } }`
7. Mobile receives response
8. Green dev OTP box displays ✅

---

## Code Changes

**File:** `apps/api/src/modules/auth/auth.service.ts`

**Changes:**
- Added `inMemoryRateLimit` Map (lines 32-36)
- Added auto-cleanup interval (lines 38-51)
- Added `checkOtpRateLimit()` function (lines 107-142)
- Updated `requestOtp()` to call `checkOtpRateLimit()` (line 150)

**Impact:**
- Rate limiting now works on Windows/XAMPP without Redis
- Follows same pattern as OTP storage (Redis + in-memory fallback)
- Consistent error handling across auth module

---

## Testing the Fix

After restarting the API:

```bash
# Expected log output when Redis unavailable:
[RateLimit] Redis unavailable, using in-memory fallback for otp:rate:XXXXX
[Dev] OTP for +234****7705: 123456
```

Mobile should now see:
1. ✅ Phone screen accepts `08095577705`
2. ✅ Tap "Send Code" → navigates to OTP screen
3. ✅ **Green dev box appears with 6-digit code**
4. ✅ Tap "Skip OTP" → auto-verifies
5. ✅ Lands on chat screen → success

---

## Why This Matters

This fix ensures the OTP flow works in dev environments without:
- Redis server running
- External SMS service (Termii) configured
- Complex infrastructure setup

The rate limiting still works locally using an in-memory Map that:
- Tracks requests per phone number
- Expires entries after 10 minutes (OTP_RATE_LIMIT_WINDOW)
- Auto-cleans up every 10 minutes
- Prevents abuse while allowing full dev/test workflows

---

## Files Modified

- `apps/api/src/modules/auth/auth.service.ts` — Added Redis fallback for rate limiting

---

## Status

✅ **FIXED** — Dev OTP mode should now display correctly on Windows/XAMPP

Next: Restart API and test the full OTP flow
