# Quick Verification Guide — All FIX_TODO.md Items Complete ✅

> Run this to verify all 7 critical fixes are working
> Expected time: 5 minutes per test suite

---

## Pre-Flight Checklist

Before starting, ensure:
- [ ] Computer is on network (IP: `192.168.18.4`)
- [ ] `.env.local` exists with `EXPO_PUBLIC_API_URL=http://192.168.18.4:3001`
- [ ] Port 3001 is free (or startup script will kill any existing process)
- [ ] Node 20+ and npm installed

---

## Test Suite 1: FRESH INSTALL

**What this tests:** App starts without crashing, auth state initializes

```bash
# Terminal 1: Start API
cd apps/api
npm run dev

# Expected output:
# Server running on http://192.168.18.4:3001
# [Redis] Connected (or in-memory fallback)
# No errors in console
```

```bash
# Terminal 2: Start Mobile
cd apps/mobile
npx expo start --clear

# Expected output:
# Metro starting on http://192.168.18.4:8082
# QR code displays with correct IP (NOT 127.0.0.1)
# App compiles with no TypeErrors
```

**Scan QR with Expo Go:**
- [ ] App opens with loading spinner briefly
- [ ] Lands on phone entry screen
- [ ] No crashes in Metro console

**Expected logs:**
```
[RootLayout] Hydrating auth...
[Auth] Hydrating from storage...
[Auth] No stored auth state, starting fresh
[RootLayout] Routing: { isAuthenticated: false, inAuthGroup: true }
```

---

## Test Suite 2: OTP FLOW

**What this tests:** Phone validation, dev OTP generation, verification, auth state

**Step 1:** On phone entry screen
- [ ] Type `08095577705` (or any valid Nigerian number)
- [ ] Verify it auto-prepends `+234` (logs show: `+2348095577705`)
- [ ] Tap "Send Code"
- [ ] Wait 2 seconds

**Expected logs:**
```
[Phone] handleSendOtp called with: { 
  inputPhone: "08095577705", 
  phoneWithPrefix: "+2348095577705", 
  normalized: "+2348095577705" 
}
[Phone] API response: { phoneMasked: "***5577705", hasDevOtp: true }
[Phone] Navigating to OTP screen with devOtp: "123456"
```

**Step 2:** On OTP screen
- [ ] Green "🧪 DEV TEST CODE" box appears with 6-digit number
- [ ] Numbers are spaced: `1 2 3 4 5 6`
- [ ] Two buttons below: "📋 Copy & Fill" (green) and "⚡ Skip OTP" (red)
- [ ] **Tap "Skip OTP"**

**Expected logs:**
```
[OTP] verify() called with 6 digits
[OTP] Tokens saved to secure storage
[Auth] Logging in...
[Auth] ✓ State saved to storage
[OTP] ✓ OTP verified, navigating to root...
[RootLayout] Routing: { isAuthenticated: true, inAuthGroup: true }
[RootLayout] ✓ Authenticated, redirecting to tabs...
```

**Step 3:** Verify successful auth
- [ ] App navigates to `/(tabs)/chats` (chat list screen)
- [ ] No errors or "something went wrong" message
- [ ] User data displayed in screen

---

## Test Suite 3: PERSISTENCE

**What this tests:** Auth state saved to storage, survives app reload

**Step 1:** Kill app and reopen
- [ ] While on chat list screen, completely kill Expo Go app
- [ ] Re-open Expo Go → scan QR again
- [ ] Wait 5 seconds

**Expected logs:**
```
[RootLayout] Hydrating auth...
[Auth] Hydrating from storage...
[Auth] ✓ Hydrated: { isAuthenticated: true, hasUser: true }
[RootLayout] Routing: { isAuthenticated: true, inAuthGroup: false, segments: "tabs/chats" }
[RootLayout] ✓ Authenticated, redirecting to tabs...
```

**Expected behavior:**
- [ ] Loading spinner shows briefly (hydration)
- [ ] **Skips phone entry screen entirely**
- [ ] Lands directly on `/(tabs)/chats`
- [ ] User data still present
- [ ] No re-login required

---

## Test Suite 4: LOGOUT

**What this tests:** Auth state cleared, app redirects to phone screen

**Step 1:** Navigate to logout
- [ ] On chat screen, tap profile/settings icon (varies by implementation)
- [ ] Look for "Logout" or "Sign Out" button
- [ ] Tap it

**Expected logs:**
```
[Auth] Logging out...
[Auth] ✓ Auth state cleared
[RootLayout] Routing: { isAuthenticated: false, inAuthGroup: false, segments: "tabs" }
[RootLayout] ✓ Unauthenticated, redirecting to auth...
```

**Expected behavior:**
- [ ] App immediately redirects to phone entry screen
- [ ] OTP state is reset
- [ ] Can complete full auth flow again from scratch

---

## Troubleshooting

### ❌ "Port 3001 already in use"
```bash
# Startup script will auto-kill process
# Or manually:
netstat -ano | findstr ":3001"
taskkill /PID <PID> /F
```

### ❌ "Metro using wrong IP (127.0.0.1)"
Check that startup command includes:
```bash
expo start --hostname 192.168.18.4 --clear
# NOT:
expo start --clear
```

### ❌ "Cannot reach API (timeout)"
1. Verify IP is correct: `ipconfig | grep "IPv4"`
2. Verify `.env.local`: `EXPO_PUBLIC_API_URL=http://192.168.18.4:3001`
3. Verify API is running: `curl http://192.168.18.4:3001/health`
4. Check firewall isn't blocking port 3001

### ❌ "OTP never arrives / devOtp undefined"
Check API logs for:
```
[Dev] OTP for +234****7705: 123456
```
If not present: NODE_ENV is set to 'production' — change to dev mode

### ❌ "App crashes on load"
Look for errors like:
```
TypeError: Cannot read property 'X' of undefined
```
Check logs starting with `[RootLayout]`, `[Auth]`, `[Storage]`

---

## Performance Checkpoints

While testing, observe:

| Checkpoint | Target | Acceptable |
|-----------|--------|------------|
| Splash → phone screen | <2s | <3s |
| "Send Code" API → OTP screen | <1s | <3s |
| Verify OTP → chat screen | <1s | <2s |
| App reload → chat screen | <2s | <3s |

---

## Success Criteria

✅ **All 4 test suites pass:**
1. Fresh install: App loads to phone screen
2. OTP flow: Green dev box → skip → lands on chat screen
3. Persistence: App reload → lands on chat screen (no re-auth)
4. Logout: Logout → redirects to phone screen → can re-auth

✅ **All expected logs appear** (with `[RootLayout]`, `[Auth]`, `[Phone]`, `[OTP]` prefixes)

✅ **No console errors** (warnings are OK)

---

## Next Steps (If All Tests Pass)

🎉 **Phase 1B is complete!**

Ready for:
- Phase 2 (voice notes, group chats, push notifications)
- Wallet features (fund, withdraw, balance)
- Settings & privacy features
- Ajo groups

---

## Logs to Watch

**Healthy app flow:**
```
[RootLayout] Hydrating auth...
[Auth] Hydrating from storage...
[Auth] No stored auth state, starting fresh
[Phone] handleSendOtp called with: { ... }
[Phone] API response: { phoneMasked: ..., hasDevOtp: true }
[Phone] Navigating to OTP screen with devOtp: "XXXXXX"
[OTP] verify() called with 6 digits
[OTP] ✓ OTP verified, navigating to root...
[RootLayout] Routing: { isAuthenticated: true, inAuthGroup: true }
[RootLayout] ✓ Authenticated, redirecting to tabs...
```

**If something is wrong, logs will show:**
```
[RootLayout] Hydration failed: [Error details]
[Phone] Validation failed: { normalized: null }
[Phone] API error: [Error from server]
[OTP] Failed to save tokens: [Error details]
[Storage] Failed to load auth_state: [Error details]
```

---

## Files to Reference

- Auth flow: `apps/mobile/app/(auth)/phone.tsx` + `otp.tsx`
- API OTP: `apps/api/src/modules/auth/auth.service.ts`
- Storage: `apps/mobile/src/services/storage.ts` (uses SecureStore)
- Root layout: `apps/mobile/app/_layout.tsx`
- Config: `apps/mobile/.env.local`

All fixes verified in `FIX_IMPLEMENTATION_STATUS.md`
