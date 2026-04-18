# Authentication Flow Fix — Complete Summary

## Changes Made

### STEP 1: AsyncStorage/Keychain Error Handling
**File:** `apps/mobile/app/(auth)/otp.tsx`
- Added try/catch for `saveTokens()` call
- Proper error logging with user-facing messages in both English and Pidgin
- Returns early on storage failure to prevent navigation
- Added console logging for token save confirmation

**File:** `apps/api/src/modules/auth/auth.controller.ts`
- Added `phoneMasked` field to verify-otp response user object
- Ensures mobile app receives masked phone for display

### STEP 2: Auth Store Hydration State
**File:** `apps/mobile/src/stores/authStore.ts`
- Added `isHydrated: boolean` state field (initially false)
- Added `setHydrated()` action
- Implemented `onRehydrateStorage` callback to set `isHydrated = true` after Zustand hydration
- State persists: isAuthenticated, user, language
- State NOT persisted: accessToken (refreshed on demand), isHydrated (always false on launch)

### STEP 3: Root Layout Route Guard
**File:** `apps/mobile/app/index.tsx`
- Removed manual `useEffect` timer-based hydration check
- Now uses `isHydrated` from auth store directly
- Shows blank screen while `!isHydrated`
- Prevents race condition where unhydrated state causes incorrect redirects
- Uses `router.replace()` (not `push`) to prevent back-navigation to index

### STEP 4: Termii OTP Integration
**File:** `apps/api/src/modules/auth/auth.service.ts`
- Changed SMS channel from 'dnd' to 'generic' for better OTP delivery
- Added console logging for successful SMS send
- Termii API key from .env: `TERMII_API_KEY=TLVimSFJKdXDZyjuymDwefuANfeLbSIUBtoyVtNBmflZiLvrprCEVChYYDLJCS`
- OTP hashing uses bcrypt (constant-time comparison for security)
- OTP is single-use (deleted from Redis after verification)

**File:** `apps/mobile/app/(auth)/phone.tsx`
- Removed ALL dev mode code:
  - `DEV_PHONE` constant
  - `IS_DEV` flag
  - Dev mode UI box with test number and skip button
  - All dev mode styles

### STEP 5: Navigation After OTP Success
**File:** `apps/mobile/app/(auth)/otp.tsx` (line 115)
- Confirmed uses `router.replace('/')` not `router.push()`
- This prevents back-navigation to auth screens after login
- Root index will redirect to /(tabs)/chats based on auth state

## Complete Auth Flow

### First-Time User
1. App starts → Root index checks `isHydrated`
2. `isHydrated = false` → Show blank screen
3. Zustand hydrates from storage → `isHydrated = true`, `isAuthenticated = false`
4. Root index redirects to `/(auth)` (language select)
5. User selects language → go to phone entry
6. User enters phone → API sends OTP via Termii SMS
7. User receives SMS with 6-digit code
8. User enters OTP → API verifies and creates user/session
9. Mobile saves tokens to secure keychain
10. Mobile updates auth store: `setTokens()`, `setUser()`, auto-sets `isAuthenticated = true`
11. Navigate with `router.replace('/')` to root
12. Root index (now `isHydrated = true`, `isAuthenticated = true`, `user` set) redirects to `/(tabs)/chats`
13. ✅ User lands on chat home

### Returning User
1. App starts → Root index checks `isHydrated`
2. `isHydrated = false` → Show blank screen
3. Zustand hydrates from MMKV storage:
   - `isHydrated = true`
   - `isAuthenticated = true` (persisted)
   - `user = {...}` (persisted)
   - `accessToken = null` (not persisted)
4. Root index redirects to `/(tabs)/chats`
5. First API call refreshes `accessToken` using refresh token from secure keychain
6. ✅ User sees chat home, never sees auth screens

## Security Improvements
- ✅ Constant-time OTP comparison (bcrypt)
- ✅ Single-use OTP (deleted after verify)
- ✅ Tokens in secure keychain (not MMKV)
- ✅ Phone numbers hashed before storage
- ✅ Rate limiting on OTP requests (3 per 10 min)
- ✅ No dev mode shortcuts in production
- ✅ Proper error handling for storage failures

## Testing Checklist (STEP 6)

### 6a. Clear Storage & Fresh Start
- [ ] Run: Clear app data and keychain
- [ ] Open app → should see blank screen briefly
- [ ] Should be redirected to language select (/(auth))

### 6b. Complete OTP Flow
- [ ] Enter phone number (e.g., +2348012345678)
- [ ] Receive real SMS from Termii on physical phone
- [ ] Open SMS and copy 6-digit code
- [ ] Enter code in OTP screen
- [ ] Auto-submit on 6 digits
- [ ] Should navigate to chat home (/(tabs)/chats)
- [ ] Should NOT see "Unmatched Route" error
- [ ] Should NOT see "Failed to set item auth" error

### 6c. Returning User
- [ ] Kill app (force stop)
- [ ] Reopen app
- [ ] Should skip all auth screens
- [ ] Should go directly to chat home
- [ ] Should NOT show language select or phone entry

### 6d. Error Scenarios
- [ ] Wrong OTP → Error message in correct language
- [ ] Expired OTP → Navigate to phone screen to resend
- [ ] Network error during OTP verify → Show error, allow retry
- [ ] Network error during token save → Show error, don't navigate

### 6e. Language Support
- [ ] Select English → Error messages in English
- [ ] Select Pidgin → Error messages in Pidgin
- [ ] Language persists across reopens

## Environment Variables Required
```
TERMII_API_KEY=TLVimSFJKdXDZyjuymDwefuANfeLbSIUBtoyVtNBmflZiLvrprCEVChYYDLJCS
TERMII_SENDER_ID=TORIAPP
TERMII_BASE_URL=https://api.ng.termii.com/api
JWT_PRIVATE_KEY=<base64-encoded RS256 private key>
JWT_PUBLIC_KEY=<base64-encoded RS256 public key>
DATABASE_URL=mysql://root:@localhost:3306/toriapp_dev
REDIS_URL=redis://localhost:6379
```

## Files Modified

1. **Mobile App:**
   - `apps/mobile/app/index.tsx` — Root redirect guard
   - `apps/mobile/app/(auth)/phone.tsx` — Remove dev mode
   - `apps/mobile/app/(auth)/otp.tsx` — Add token save error handling
   - `apps/mobile/src/stores/authStore.ts` — Add hydration state

2. **API:**
   - `apps/api/src/modules/auth/auth.controller.ts` — Include phoneMasked in response
   - `apps/api/src/modules/auth/auth.service.ts` — Fix Termii channel

---

**Status:** ✅ All fixes implemented. Ready for STEP 6 testing.
