# Complete Auth Flow Testing Guide

## ✅ Infrastructure Status

- **API Server:** Running on `http://localhost:3001`
  - Health: ✓ `{"success":true,"data":{"status":"ok","version":"0.1.0","environment":"development"}}`
  - OTP Endpoint: ✓ `/auth/phone/request-otp` returns `devOtp`
  - Verify Endpoint: ✓ `/auth/phone/verify-otp`

- **Metro Bundler:** Running on `http://192.168.18.4:8081`
  - Status: ✓ `packager-status:running`
  - Using host IP: `192.168.18.4` ✓

## 🔄 Complete Auth Flow (Step-by-step)

### Test 1: Fresh App Open → Phone Entry → OTP → Authenticated

1. **Open Expo Go** on your phone/emulator
   - Scan QR code from Metro (or use IP `192.168.18.4:8081`)
   - App should show **loading spinner** while hydrating auth

2. **Land on Auth Screen** (Phone entry)
   - Should NOT show chat screen (auth guard working)
   - Console should show:
     ```
     [RootLayout] Hydrating auth...
     [Auth] Hydrating from storage...
     [Auth] No stored auth state, starting fresh
     [RootLayout] Routing: { isAuthenticated: false, inAuthGroup: true, segments: "(auth)" }
     ```

3. **Enter Phone Number**
   - Input: `0801234567` (any Nigerian number)
   - Click "Send Code"
   - **Check: Green test box appears** showing the OTP code
   - Test code format: 6 digits (e.g., `288204`)
   - Console should show:
     ```
     [OTP] Auto-submitting: 288204
     [OTP] Verify success, saving auth...
     [Auth] Logging in...
     [Storage] Saved: auth_state
     [Auth] ✓ State saved to storage
     [Auth] ✓ Login complete
     ```

4. **Auto-submit or Copy & Fill**
   - Click "Copy & Fill" button in green test box
   - OTP boxes should populate with digits
   - When all 6 boxes filled, auto-submit triggers
   - Show loading spinner in middle box

5. **Redirect to Chat Home**
   - After OTP verification succeeds:
     - Token saved to keychain ✓
     - Auth state saved to AsyncStorage ✓
     - Socket connects ✓
     - Navigate to `/(tabs)/chats` ✓
   - Console should show:
     ```
     [RootLayout] ✓ Authenticated, redirecting to tabs...
     [Socket] Connected to server
     [OTP] ✓ OTP verified, navigating to root...
     ```

### Test 2: Kill App → Reopen → Should Land on Chat (NOT Auth)

1. **Close the app completely**
   - Kill from Expo Go
   - Wait 2 seconds

2. **Reopen app**
   - Scan QR again (or restart from Expo Go)
   - App should show **loading spinner** while hydrating
   - Spinner should disappear after ~1 second

3. **Land on Chat Screen (NOT Auth)**
   - Should see the chats tab directly
   - NO auth screens
   - Console should show:
     ```
     [RootLayout] Hydrating auth...
     [Auth] Hydrating from storage...
     [Auth] ✓ Hydrated: { isAuthenticated: true, hasUser: true }
     [RootLayout] Routing: { isAuthenticated: true, inAuthGroup: false, segments: "(tabs)/chats" }
     [RootLayout] ✓ Authenticated, redirecting to tabs...
     ```
   - **✅ PASS:** Auth persisted across app restart

### Test 3: Logout → Should Go Back to Auth Screen

1. **Navigate to Settings** (if implemented)
   - Look for logout button
   - Or use DevTools: `useAuthStore.getState().logout()`

2. **After Logout**
   - Should redirect to `/(auth)` automatically
   - App should show phone entry screen
   - AsyncStorage should be cleared
   - Console should show:
     ```
     [Auth] Logging out...
     [Storage] Deleted: auth_state
     [Auth] ✓ Auth state cleared
     [RootLayout] ✓ Unauthenticated, redirecting to auth...
     ```

## 🐛 Debugging Commands (in Expo Go DevTools)

```javascript
// Check auth state
useAuthStore.getState()

// Check stored auth data
import AsyncStorage from '@react-native-async-storage/async-storage';
AsyncStorage.getItem('auth_state').then(console.log)

// Manually trigger hydration
await useAuthStore.getState().hydrate()

// Check if hydrated
useAuthStore.getState().isHydrated

// Logout
await useAuthStore.getState().logout()
```

## 📋 Console Logs to Watch For

### Success Logs
```
[RootLayout] Hydrating auth...
[Auth] Hydrating from storage...
[Auth] ✓ Hydrated: { isAuthenticated: true, hasUser: true }
[Storage] Loaded auth_state: EXISTS
[RootLayout] ✓ Authenticated, redirecting to tabs...
[Storage] Saved: auth_state
[Auth] ✓ Login complete
```

### Error Logs to Catch
```
[Auth] Hydration failed:  ← Auth hydration error
[Storage] Failed to load:  ← Storage I/O error
[RootLayout] routing: { isAuthenticated: false, inAuthGroup: false } ← Stuck in wrong group
```

## 🎯 Success Criteria

- [x] Test 1: Fresh app → Phone → OTP → Chat ✓
- [ ] Test 2: Kill app → Reopen → Chat (no auth screens) ← **CRITICAL TEST**
- [ ] Test 3: Logout → Auth screen

**Do not stop until Test 2 passes.** This is the main bug fix verification.

## 📝 Changes Made

### Files Rewritten:
1. **apps/mobile/src/services/storage.ts**
   - Removed MMKV (doesn't work in Expo Go)
   - Pure AsyncStorage only
   - Simple try/catch with logging

2. **apps/mobile/src/stores/authStore.ts**
   - Removed Zustand persist middleware
   - Added explicit `hydrate()` action
   - Added `login()` action that saves to storage
   - Added `logout()` action that clears storage
   - State is NOT persisted automatically anymore

3. **apps/mobile/app/_layout.tsx**
   - Now calls `hydrate()` on mount
   - Waits for `isHydrated=true` before rendering Stack
   - Routes based on auth state after hydration
   - Shows loading spinner while hydrating

4. **apps/mobile/app/(auth)/otp.tsx**
   - Changed from `setTokens()` + `setUser()` to `login()`
   - `login()` saves state to AsyncStorage automatically
   - Fixed endpoint from `/auth/request-otp` to `/auth/phone/request-otp`
   - Fixed endpoint from `/auth/verify-otp` to `/auth/phone/verify-otp`

5. **apps/mobile/app/(auth)/phone.tsx**
   - Fixed endpoint from `/auth/request-otp` to `/auth/phone/request-otp`

6. **Deleted:** `apps/mobile/app/index.tsx` (routing now in `_layout.tsx`)

## 🔗 Related Files (Not Changed)

- `apps/api/src/modules/auth/auth.controller.ts` — Returns `devOtp` in dev mode ✓
- `apps/api/src/modules/auth/auth.router.ts` — Routes at `/phone/request-otp` and `/phone/verify-otp` ✓
- `apps/mobile/src/services/keychain.ts` — Still saves refresh token ✓
- `apps/mobile/src/services/socket.ts` — Still connects after login ✓
