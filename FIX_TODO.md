# FIX_TODO.md — Toriapp Auth & OTP Complete Fix Plan

> Status: IN PROGRESS  
> Environment: Windows / XAMPP / Expo Go / React Native  
> Last updated: 2026-04-19

---

## KNOWN ERRORS (in order of priority)

| # | Error | File | Status |
|---|-------|------|--------|
| 1 | `createStorageAdapter is not a function` | `src/stores/walletStore.ts` | ❌ Open |
| 2 | `timeout of 15000ms exceeded` — Termii API | `app/(auth)/phone.tsx` | ❌ Open |
| 3 | Auth loop — always redirects to `/(auth)` | `app/_layout.tsx` | ❌ Open |
| 4 | `Failed to set item auth in AsyncStorage` | `store/authStore.ts` | ❌ Open |
| 5 | `Unmatched Route` after OTP | `app/_layout.tsx` | ❌ Open |
| 6 | MMKV unavailable — state lost on reload | `lib/storage.ts` | ❌ Open |

---

## FIX 1 — `createStorageAdapter is not a function`

**File:** `apps/mobile/src/stores/walletStore.ts`

### What's wrong
`createStorageAdapter` was a MMKV helper that no longer exists after the storage rewrite. The wallet store crashes on import, which prevents the entire router from loading.

### Fix

**Step 1.** Open `apps/mobile/src/stores/walletStore.ts`  
Find this line (exact wording may vary):
```typescript
import { createStorageAdapter } from '../services/storage';
```
Delete it.

**Step 2.** Replace the Zustand persist storage config with AsyncStorage:
```typescript
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const useWalletStore = create(
  persist(
    (set, get) => ({
      // keep all existing wallet state here — do not change
    }),
    {
      name: 'wallet-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
```

**Step 3.** Search for every other file with the same broken import:
```bash
grep -r "createStorageAdapter" apps/mobile/src --include="*.ts" --include="*.tsx" -l
```
Apply the same fix to each file found.

**Step 4.** Search and remove all remaining MMKV references:
```bash
grep -r "react-native-mmkv\|MMKV\|mmkv" apps/mobile/src --include="*.ts" --include="*.tsx" -l
```
Replace each with AsyncStorage equivalent.

**Step 5.** If other files imported `createStorageAdapter` and you want to keep a single adapter pattern, add this to `apps/mobile/src/services/storage.ts`:
```typescript
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createJSONStorage } from 'zustand/middleware';

export const createStorageAdapter = () => createJSONStorage(() => AsyncStorage);
```

**Verified when:** App loads with zero `TypeError` crashes in Metro logs.

---

## FIX 2 — Termii API timeout (Dev Mode OTP Bypass)

**Files:**  
- API: `apps/api/src/routes/auth.ts` (or wherever send-otp is handled)  
- Mobile: `apps/mobile/app/(auth)/phone.tsx`  
- Mobile: `apps/mobile/app/(auth)/otp.tsx`

### What's wrong
Termii API is pending approval. Every OTP request times out after 15 seconds. The app must work in dev without Termii.

### Fix — API side

Open the OTP send handler. Replace the Termii call with:

```typescript
export const sendOtp = async (phone: string) => {
  const code = Math.floor(100000 + Math.random() * 900000).toString();

  // Store in Redis (or in-memory fallback — see Fix 3)
  await saveOtp(phone, code);

  if (process.env.NODE_ENV !== 'production') {
    console.log(`[DEV OTP] Phone: ${phone} | Code: ${code}`);
    return { success: true, devOtp: code };
  }

  // Production: uncomment when Termii is approved
  // await callTermii(phone, code);
  return { success: true };
};
```

### Fix — Mobile: phone.tsx

Replace `handleSendOtp` entirely:

```typescript
const handleSendOtp = async () => {
  try {
    setLoading(true);
    setError('');
    console.log('[Phone] Sending OTP...');

    const response = await api.post('/auth/send-otp', { phone: normalizedPhone });
    const { devOtp } = response.data;

    router.push({
      pathname: '/(auth)/otp',
      params: {
        phone: normalizedPhone,
        ...(devOtp && { devOtp }),
      },
    });
  } catch (error: any) {
    console.error('[Phone] Error:', error.message);
    setError('Failed to send code. Please try again.');
  } finally {
    setLoading(false);
  }
};
```

### Fix — Mobile: otp.tsx

Add green dev OTP box and auto-submit:

```typescript
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';

// Inside component:
const { phone, devOtp } = useLocalSearchParams<{ phone: string; devOtp?: string }>();
const [otp, setOtp] = useState('');

// Auto-submit when 6 digits filled
useEffect(() => {
  if (otp.length === 6) {
    handleVerifyOtp();
  }
}, [otp]);

// Green test box — add to JSX above the OTP input fields
{devOtp && (
  <View style={{
    borderWidth: 1.5,
    borderColor: '#00C853',
    borderRadius: 12,
    padding: 16,
    marginVertical: 16,
    alignItems: 'center',
    backgroundColor: '#0a1f0a',
  }}>
    <Text style={{ color: '#00C853', fontSize: 13, marginBottom: 8, fontWeight: '500' }}>
      Dev mode — test OTP
    </Text>
    <Text style={{ color: '#ffffff', fontSize: 32, fontFamily: 'monospace', letterSpacing: 8, marginBottom: 12 }}>
      {devOtp}
    </Text>
    <TouchableOpacity
      onPress={() => {
        setOtp(devOtp);
        Clipboard.setStringAsync(devOtp);
      }}
      style={{
        backgroundColor: '#00C853',
        paddingHorizontal: 24,
        paddingVertical: 10,
        borderRadius: 8,
      }}
    >
      <Text style={{ color: '#000', fontWeight: '600', fontSize: 14 }}>
        Copy & Fill
      </Text>
    </TouchableOpacity>
  </View>
)}
```

**Verified when:** Green box appears on OTP screen with code. Tap "Copy & Fill" → fields fill → auto-submits.

---

## FIX 3 — Redis not running on Windows/XAMPP

**File:** `apps/api/src/services/otpService.ts` (or wherever OTP is stored)

### What's wrong
The API logs show Redis adapter attached, but XAMPP has no Redis. OTP writes fail silently. The verify endpoint always returns invalid because the code was never stored.

### Fix

Add an in-memory fallback alongside Redis:

```typescript
import redis from '../lib/redis';

// In-memory fallback for when Redis is unavailable
const otpStore = new Map<string, { code: string; expiresAt: number }>();

// Clean up expired entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, val] of otpStore.entries()) {
    if (now > val.expiresAt) otpStore.delete(key);
  }
}, 5 * 60 * 1000);

export const saveOtp = async (phone: string, code: string): Promise<void> => {
  try {
    await redis.set(`otp:${phone}`, code, 'EX', 300);
  } catch {
    otpStore.set(phone, { code, expiresAt: Date.now() + 300_000 });
  }
};

export const getOtp = async (phone: string): Promise<string | null> => {
  try {
    return await redis.get(`otp:${phone}`);
  } catch {
    const entry = otpStore.get(phone);
    if (!entry || Date.now() > entry.expiresAt) return null;
    return entry.code;
  }
};

export const deleteOtp = async (phone: string): Promise<void> => {
  try { await redis.del(`otp:${phone}`); } catch {}
  otpStore.delete(phone);
};
```

Replace all direct `redis.get/set/del` OTP calls with `getOtp / saveOtp / deleteOtp`.

**Verified when:** API console shows `[DEV OTP] Phone: 2348095577705 | Code: 482917` with no Redis errors.

---

## FIX 4 — Storage layer (MMKV → AsyncStorage)

**File:** `apps/mobile/src/lib/storage.ts` (create if missing)

### What's wrong
MMKV does not work in Expo Go. Auth token is never persisted. Every app open starts fresh.

### Fix

Create `apps/mobile/src/lib/storage.ts`:

```typescript
import AsyncStorage from '@react-native-async-storage/async-storage';

const AUTH_KEY = 'auth_state';

export const Storage = {
  saveAuth: async (token: string, user: object): Promise<void> => {
    try {
      const payload = JSON.stringify({ token, user });
      await AsyncStorage.setItem(AUTH_KEY, payload);
      console.log('[Storage] Auth saved successfully');
    } catch (e) {
      console.error('[Storage] FAILED to save auth:', e);
      throw e;
    }
  },

  loadAuth: async (): Promise<{ token: string; user: object } | null> => {
    try {
      const raw = await AsyncStorage.getItem(AUTH_KEY);
      console.log('[Storage] Loaded auth_state:', raw ? 'EXISTS' : 'NULL');
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      console.error('[Storage] FAILED to load auth:', e);
      return null;
    }
  },

  clearAuth: async (): Promise<void> => {
    await AsyncStorage.removeItem(AUTH_KEY);
    console.log('[Storage] Auth cleared');
  },
};
```

**Verified when:** After login, kill app and reopen. Log shows `[Storage] Loaded auth_state: EXISTS`.

---

## FIX 5 — Auth store hydration

**File:** `apps/mobile/src/stores/authStore.ts`

### What's wrong
Auth store reads storage synchronously or before AsyncStorage resolves. Always returns `isAuthenticated: false`.

### Fix

```typescript
import { create } from 'zustand';
import { Storage } from '../lib/storage';

interface AuthState {
  token: string | null;
  user: object | null;
  isAuthenticated: boolean;
  isHydrated: boolean;
  hydrate: () => Promise<void>;
  login: (token: string, user: object) => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  isAuthenticated: false,
  isHydrated: false,

  hydrate: async () => {
    console.log('[Auth] Hydrating from storage...');
    const stored = await Storage.loadAuth();
    if (stored) {
      console.log('[Auth] Found stored session, user is authenticated');
      set({ token: stored.token, user: stored.user, isAuthenticated: true, isHydrated: true });
    } else {
      console.log('[Auth] No stored auth state, starting fresh');
      set({ isHydrated: true });
    }
  },

  login: async (token, user) => {
    console.log('[Auth] Saving login...');
    await Storage.saveAuth(token, user);
    set({ token, user, isAuthenticated: true });
    console.log('[Auth] Login saved');
  },

  logout: async () => {
    await Storage.clearAuth();
    set({ token: null, user: null, isAuthenticated: false });
  },
}));
```

**Verified when:** Log shows `[Auth] Found stored session` on second app open.

---

## FIX 6 — Root layout auth guard

**File:** `apps/mobile/app/_layout.tsx`

### What's wrong
Root layout redirects before hydration completes. Always sends user to `/(auth)`.

### Fix

```typescript
import { useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { Slot, useRouter, useSegments } from 'expo-router';
import { useAuthStore } from '../src/stores/authStore';

export default function RootLayout() {
  const { isHydrated, isAuthenticated, hydrate } = useAuthStore();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    hydrate();
  }, []);

  useEffect(() => {
    if (!isHydrated) return;

    const inAuthGroup = segments[0] === '(auth)';
    console.log('[RootLayout] Routing:', { isAuthenticated, inAuthGroup, segments: segments[0] });

    if (isAuthenticated && inAuthGroup) {
      router.replace('/(tabs)');
    } else if (!isAuthenticated && !inAuthGroup) {
      router.replace('/(auth)');
    }
  }, [isHydrated, isAuthenticated]);

  // Show spinner until storage is read
  if (!isHydrated) {
    return (
      <View style={{ flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator color="#00C853" size="large" />
      </View>
    );
  }

  return <Slot />;
}
```

**Verified when:** Log shows `[RootLayout] Routing: { isAuthenticated: true }` → no redirect to auth.

---

## FIX 7 — Axios base URL (physical device cannot use localhost)

**File:** `apps/mobile/src/lib/api.ts`

### What's wrong
`localhost` does not resolve on a physical Android/iOS device. Must use the machine's local IP address.

### Fix

```typescript
import axios from 'axios';

const api = axios.create({
  baseURL: process.env.EXPO_PUBLIC_API_URL ?? 'http://192.168.18.2:3001',
  timeout: 10000,
});

api.interceptors.request.use(config => {
  console.log(`[API] ${config.method?.toUpperCase()} ${config.url}`);
  return config;
});

api.interceptors.response.use(
  res => res,
  error => {
    console.error('[API] Error:', error.message, error.response?.data ?? '');
    return Promise.reject(error);
  }
);

export default api;
```

Add to `apps/mobile/.env`:
```
EXPO_PUBLIC_API_URL=http://192.168.18.2:3001
```

> ⚠️ Replace `192.168.18.2` with your actual machine IP if it changes. Run `ipconfig` on Windows to check.

**Verified when:** No more `timeout` errors. API logs show `[API] POST /auth/send-otp`.

---

## COMPLETE VERIFICATION CHECKLIST

Run through this after all fixes are applied. Do not mark done until every box is ticked.

```
FRESH INSTALL TEST
[ ] npm run dev (API) starts with no errors on port 3001
[ ] npx expo start --clear starts with no TypeError crashes
[ ] App opens → spinner shows briefly → lands on phone entry screen

OTP FLOW TEST
[ ] Enter phone: 8095577705 (Nigeria, +234 auto-applied)
[ ] Tap "Send Code" → no timeout error → navigates to OTP screen
[ ] Green dev box shows 6-digit code
[ ] Tap "Copy & Fill" → all 6 OTP fields fill instantly
[ ] Auto-submits → no error → navigates to /(tabs) home screen

PERSISTENCE TEST
[ ] Kill app completely
[ ] Reopen app → spinner shows briefly
[ ] Lands directly on /(tabs) — NO auth screen shown
[ ] Log shows: [Auth] Found stored session, user is authenticated

LOGOUT TEST
[ ] Trigger logout
[ ] App redirects to /(auth) phone screen
[ ] Can complete OTP flow again from scratch
```

---

## ENVIRONMENT REFERENCE

| Variable | Value |
|----------|-------|
| API port | 3001 |
| API local IP | 192.168.18.2 |
| Mobile env var | `EXPO_PUBLIC_API_URL` |
| Auth storage key | `auth_state` |
| OTP storage TTL | 300 seconds (5 min) |
| OTP length | 6 digits |
| Dev mode flag | `NODE_ENV !== 'production'` |
| Termii status | Pending approval — bypassed in dev |

---

## WHEN TERMII IS APPROVED (Production Checklist)

- [ ] Add Termii API key to `apps/api/.env` as `TERMII_API_KEY`
- [ ] Uncomment the Termii call in `sendOtp` service
- [ ] Set `NODE_ENV=production` on the server
- [ ] Remove `devOtp` from API response
- [ ] Set `EXPO_PUBLIC_DEV_MODE=false` in mobile `.env`
- [ ] The green test box will not render (it checks for `devOtp` in response)
- [ ] Phone number format for Termii: `2348095577705` (no `+`, no leading `0`)
- [ ] Use `channel: "dnd"` for Nigerian numbers (not `generic`)
