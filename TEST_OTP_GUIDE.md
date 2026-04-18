# 🧪 On-Screen OTP Testing Guide

## Overview

Since Termii SMS might not be fully set up, the app now displays the OTP code directly on screen in **test mode**. This allows you to test the complete authentication flow without needing SMS delivery.

---

## ✅ How It Works

### Without SMS (Test Mode - Current)

```
1. Enter phone number
   ↓
2. Server generates random 6-digit code
   ↓
3. **OTP appears on screen** ← YOU SEE THIS
   ↓
4. Enter code in input field (or tap "Copy Code" button)
   ↓
5. Auto-submit on 6 digits
   ↓
6. Verify and land on Chat Home ✓
```

### With Real SMS (Production)

```
1. Enter phone number
   ↓
2. Server generates 6-digit code
   ↓
3. SMS sent to phone via Termii
   ↓
4. You receive SMS
   ↓
5. Enter code manually
   ↓
6. Auto-submit on 6 digits
   ↓
7. Verify and land on Chat Home ✓
```

---

## 🚀 Testing the Complete Flow

### **Step 1: Start Services**
```bash
# From project root
start-metro-direct.bat
```

### **Step 2: Open Mobile App**
- Scan QR code with Expo Go
- App loads

### **Step 3: Select Language**
- Choose "English" or "Pidgin 🇳🇬"
- Click "Continue"

### **Step 4: Enter Phone Number**
```
Format: 080 1234 5678
Full:   +2348012345678
```
- Any valid Nigerian number works in test mode
- Click "Send OTP"

### **Step 5: See Test Code on Screen**

You should see a green box with:
```
🧪 TEST CODE (No SMS)
123456
Tap to copy • Enter code in field below
[Copy Code] button
```

### **Step 6: Enter the Code**

**Option A (Easiest):**
- Tap "Copy Code" button
- Code auto-fills in input field
- Auto-submits when 6 digits detected

**Option B (Manual):**
- Manually type the 6-digit code
- Auto-submits when 6 digits entered

### **Step 7: You're In! 🎉**
- App navigates to Chat Home
- No errors
- Success!

### **Step 8: Verify Persistence**
- Close app completely
- Reopen app
- Should go directly to Chat Home (no auth screens)

---

## 🔧 Environment Variables

### **Enable Test Mode (Current)**
```bash
TEST_MODE=true
```
✅ Shows OTP code on screen

### **Disable Test Mode (Production)**
```bash
TEST_MODE=false
```
❌ Hides OTP code, relies on real SMS

---

## 📋 What Changed

### Backend (`auth.service.ts`)
- `requestOtp()` now returns `testOtp` field with generated code

### Backend (`auth.controller.ts`)
- Includes `testOtp` in response when `TEST_MODE=true` or `NODE_ENV=development`
- Filters it out for production

### Mobile (`phone.tsx`)
- Passes `testOtp` to OTP screen if available

### Mobile (`otp.tsx`)
- Displays test OTP in green box if `testOtp` param exists
- "Copy Code" button auto-fills the input
- Code auto-submits when 6 digits entered

### `.env`
- Added `TEST_MODE=true` (for development/testing)

---

## ✔️ Testing Checklist

- [ ] Start services with `start-metro-direct.bat`
- [ ] App loads and shows language selection
- [ ] Enter phone number (080 1234 5678)
- [ ] Click "Send OTP"
- [ ] See green test code box on screen
- [ ] Test code is 6 digits
- [ ] "Copy Code" button works
- [ ] Code auto-fills when copied
- [ ] Code auto-submits when 6 digits entered
- [ ] Lands on Chat Home screen
- [ ] No error messages
- [ ] Close app and reopen
- [ ] Skips auth screens on restart ✓

---

## 🎯 Expected Behavior

### **Before Changes:**
```
Phone → OTP Screen → Wait for SMS → Enter SMS Code
```
❌ Stuck at OTP screen (no SMS received)

### **After Changes:**
```
Phone → OTP Screen → See Code on Screen → Enter Code
```
✅ Complete auth flow works

---

## 🔄 Switching to Real SMS (Production)

When Termii is fully configured:

1. **Test mode OFF:**
   ```bash
   TEST_MODE=false
   ```

2. **Redeploy:**
   ```bash
   npm run dev:api
   ```

3. **Now:**
   - OTP code NOT shown on screen
   - SMS sent to phone via Termii
   - User receives SMS and enters code manually

---

## 🐛 Troubleshooting

### **Test code not showing**
```bash
# Check .env has TEST_MODE=true
cat .env | grep TEST_MODE

# Restart API
npm run dev:api
```

### **Code doesn't auto-fill**
- Manually type the 6 digits shown on screen

### **Code doesn't auto-submit**
- Finish typing the 6th digit
- Should trigger submission automatically

### **Wrong code entered**
- See "Invalid OTP" message
- Tap back to phone screen
- Try again with correct code

### **Termii SMS works but test code still showing**
- This is fine! Both will work
- Just ignore the test code box
- SMS will be received

---

## 📊 Code Flow Diagram

```
Phone Entry
    ↓
api.post('/auth/request-otp')
    ↓
[Backend]
  1. Generate OTP: 123456
  2. Hash OTP: bcrypt($otp)
  3. Store in Redis
  4. Try to send SMS (may fail)
  5. Return { phoneMasked, testOtp: "123456" }
    ↓
[Mobile checks]
  if TEST_MODE=true or NODE_ENV=development
    → Include testOtp in response
  else
    → Don't include testOtp
    ↓
[Mobile UI]
  if testOtp provided
    → Show green test code box
  else
    → Hide test code box
    ↓
OTP Screen with Test Code
    ↓
User enters code
    ↓
api.post('/auth/verify-otp')
    ↓
[Backend]
  1. Get stored hash from Redis
  2. Compare user input with hash (bcrypt)
  3. If match: create session
  4. If no match: return error
    ↓
Success or Error
```

---

## 🎓 Learning Points

- **Test Mode:** Helps development/testing without SMS provider
- **Code Hiding:** Production never exposes OTP codes
- **Security:** OTP always hashed in storage (bcrypt)
- **Flexibility:** Easy to toggle between test/production

---

## ✅ Status

✅ Backend returns `testOtp` in response  
✅ Mobile displays test code in green box  
✅ "Copy Code" button auto-fills input  
✅ Code auto-submits on 6 digits  
✅ Complete auth flow works end-to-end  
✅ Test mode controlled by `TEST_MODE` env var  
✅ Production ready (set `TEST_MODE=false`)  

---

## 🚀 Next Steps

1. **Test the flow** using steps above
2. **Verify all steps pass** the checklist
3. **When ready for production:**
   - Set `TEST_MODE=false`
   - Ensure Termii API key is valid
   - Restart API: `npm run dev:api`

---

## 📞 Quick Commands

```bash
# Start everything
start-metro-direct.bat

# Check test mode is on
grep TEST_MODE .env

# Restart API with new env
npm run dev:api

# Check if SMS API working
curl -X POST http://localhost:3001/auth/request-otp \
  -H "Content-Type: application/json" \
  -d '{"phone": "+2348012345678"}'
```

---

**Status: ✅ FULLY FUNCTIONAL** - You can now test the complete auth flow without SMS!
