# 🔴 OTP "Something Went Wrong" — Troubleshooting Guide

## ❌ Error You're Seeing

```
Phone Entry
    ↓
Click "Send OTP"
    ↓
Loading...
    ↓
ERROR: Something went wrong. Please try again.
```

---

## 🔍 **Quick Diagnosis**

### **Step 1: Check if API is Running**

The most common cause: **API server not started** or **API crashed**

**Check Terminal #1 (API):**
```
Is it showing these messages?
  ✓ Database connected
  ✓ Redis connected
  ✓ Server listening on port 3001
```

If NO → API is not running. **Go to Step 2 below.**

If YES → API is running. **Skip to Step 3.**

---

## ✅ **Step-by-Step Fixes**

### **Fix #1: Start the API Server**

If API is **NOT** running:

```bash
# Terminal 2 (NEW):
cd apps/api
npm run dev:api

# Should show:
# ✓ Database connected to toriapp_dev
# ✓ Redis connected
# ✓ Server listening on port 3001
```

**Wait 3-5 seconds** for startup to complete.

Then **try OTP again** in the app.

---

### **Fix #2: Verify Database is Running**

If API shows **database connection error**:

```
ERROR: connect ECONNREFUSED 127.0.0.1:3306
```

**This means MySQL is not running.**

```bash
# Check if MySQL running in XAMPP:
1. Open XAMPP Control Panel
2. Look for "MySQL" row
3. Status should show: "Running"
4. If not: Click "Start" button

# Or from command line (Windows):
tasklist | findstr mysql  # Should show mysql process

# If nothing shows:
# Start XAMPP MySQL from XAMPP Control Panel
```

**Wait for MySQL to start** (green indicator), then restart API:

```bash
cd apps/api
npm run dev:api
```

---

### **Fix #3: Verify Redis is Running**

If API shows **Redis connection error**:

```
ERROR: connect ECONNREFUSED 127.0.0.1:6379
```

**This means Redis is not running.**

```bash
# Check if Redis running in XAMPP:
1. Open XAMPP Control Panel
2. Look for "Redis" row
3. Status should show: "Running"
4. If not: Click "Start" button

# Or from command line (Windows):
tasklist | findstr redis  # Should show redis process

# If nothing shows:
# Start XAMPP Redis from XAMPP Control Panel
```

**Wait for Redis to start** (green indicator), then restart API:

```bash
cd apps/api
npm run dev:api
```

---

### **Fix #4: Verify Environment Variables**

If API starts but `/auth/request-otp` fails:

Check that `.env` file has all required variables:

```bash
# Open .env file and verify these are set:

DATABASE_URL=mysql://root:@localhost:3306/toriapp_dev
REDIS_URL=redis://localhost:6379
TERMII_API_KEY=<your-key>  # Should NOT be empty
TERMII_SENDER_ID=TORIAPP
JWT_PRIVATE_KEY=<should-be-base64>
JWT_PUBLIC_KEY=<should-be-base64>
```

If any are **missing or empty** → Add them from the template.

Then restart API:

```bash
npm run dev:api
```

---

### **Fix #5: Check Mobile App API URL**

The mobile app might be pointing to wrong API address.

**Check in mobile app code:**

```typescript
// apps/mobile/src/services/api.ts
// Line ~5:

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:3001';
```

**This should point to your backend.**

#### **For Physical Phone on Same WiFi:**

You need your computer's IP address (not localhost).

```bash
# Get your computer's IP:
ipconfig  # Look for "IPv4 Address: 192.168.x.x"

# Then set in mobile app:
# Or pass as env: EXPO_PUBLIC_API_URL=http://192.168.x.x:3001
```

**Or use tunneling:**

```bash
# In Expo terminal, use tunnel mode:
expo start --tunnel
# This handles networking automatically
```

#### **For Emulator/Simulator:**

Android Emulator:
```
http://10.0.2.2:3001  ← Special address for emulator
```

iOS Simulator:
```
http://localhost:3001  ← Can use localhost
```

---

## 🛠️ **Complete Diagnostic Checklist**

### **1. Services Running**
- [ ] MySQL running in XAMPP (green indicator)
- [ ] Redis running in XAMPP (green indicator)
- [ ] API running (`npm run dev:api`)
  - [ ] Shows "Database connected"
  - [ ] Shows "Redis connected"
  - [ ] Shows "Server listening on port 3001"

### **2. Configuration**
- [ ] `.env` file exists in project root
- [ ] `.env` has `DATABASE_URL=mysql://root:@localhost:3306/toriapp_dev`
- [ ] `.env` has `REDIS_URL=redis://localhost:6379`
- [ ] `.env` has `TERMII_API_KEY` (not empty)
- [ ] `.env` has `JWT_PRIVATE_KEY` (base64)
- [ ] `.env` has `JWT_PUBLIC_KEY` (base64)

### **3. Mobile App**
- [ ] Metro bundler is running
- [ ] App loads in Expo Go
- [ ] App shows language selection
- [ ] Can navigate to phone entry screen

### **4. Network**
- [ ] Can reach API from phone/emulator
  - For physical phone: Use `EXPO_PUBLIC_API_URL=http://192.168.x.x:3001`
  - For Android emulator: Uses `http://10.0.2.2:3001` automatically
  - For iOS simulator: Uses `http://localhost:3001`
  - For tunneling: Use `expo start --tunnel`

---

## 🧪 **Test API Endpoint Directly**

If you want to verify the API works **without the app**:

### **Test from Command Line**

```bash
# Test OTP request endpoint:
curl -X POST http://localhost:3001/auth/request-otp \
  -H "Content-Type: application/json" \
  -d '{"phone": "+2348012345678"}'

# Expected response (success):
{
  "success": true,
  "data": {
    "phoneMasked": "+234801***5678",
    "testOtp": "123456"
  }
}

# If error response:
# {
#   "success": false,
#   "error": { "code": "...", "message": "..." }
# }
```

**Possible Error Responses:**

| Response | Meaning | Fix |
|----------|---------|-----|
| `connect ECONNREFUSED` | API not running | Start: `npm run dev:api` |
| `Database error` | MySQL not running | Start MySQL in XAMPP |
| `Redis error` | Redis not running | Start Redis in XAMPP |
| `Invalid Nigerian phone` | Phone format wrong | Use: `+2348012345678` |
| `Too many OTP requests` | Rate limited (3 per 10 min) | Wait 10 minutes |

---

## 📊 **Startup Sequence (Correct Order)**

**DO THIS:**

```
Step 1: Start MySQL in XAMPP Control Panel (green)
Step 2: Start Redis in XAMPP Control Panel (green)
Step 3: Terminal 1 - Start API
        cd apps/api
        npm run dev:api
        (wait for "Server listening on port 3001")

Step 4: Terminal 2 - Start Mobile
        cd apps/mobile
        npm run dev
        (wait for "Ready on https://192.168.x.x:8081")

Step 5: Scan QR code with Expo Go
Step 6: Test OTP flow
```

---

## ⚠️ **Common Mistakes**

### ❌ **Mistake 1: Forgetting to Start API**
You only started mobile app, not backend.
```bash
# Terminal 1 is empty OR only has Metro output
# Terminal 2 doesn't exist
```
**Fix:** Start API in separate terminal:
```bash
cd apps/api && npm run dev:api
```

### ❌ **Mistake 2: MySQL/Redis Not Running**
XAMPP is open but services not started.
```bash
# Check XAMPP Control Panel
# MySQL and Redis should have green status
```
**Fix:** Click "Start" buttons in XAMPP Control Panel

### ❌ **Mistake 3: .env Missing**
Environment variables not configured.
```bash
# .env file doesn't exist in project root
```
**Fix:** Create `.env` with required variables (copy from `.env.example`)

### ❌ **Mistake 4: Wrong API URL**
Mobile app can't reach backend.
```bash
# Physical phone on WiFi: Need computer's IP, not localhost
# Emulator: Should use http://10.0.2.2:3001
```
**Fix:** Set correct `EXPO_PUBLIC_API_URL` or use tunneling

---

## 🔍 **Check API Logs**

The **API Terminal** shows error details.

**Look for messages like:**

```
[Error] Invalid phone format
→ Fix: Use +2348012345678 format

[Error] Database error: ER_ACCESS_DENIED
→ Fix: MySQL not running or wrong credentials

[Error] ECONNREFUSED Redis
→ Fix: Redis not running

[Error] Missing TERMII_API_KEY
→ Fix: Add to .env file

[Auth] OTP sent to +234801***5678
→ Success! Code was sent (or shown on screen in test mode)
```

---

## ✅ **Complete Fix Checklist**

After following all steps above:

- [ ] MySQL running (XAMPP green)
- [ ] Redis running (XAMPP green)
- [ ] API running (`Server listening on port 3001`)
- [ ] Mobile app running (Expo Go)
- [ ] Enter phone: 080 1234 5678
- [ ] Click "Send OTP"
- [ ] See test OTP code on screen (green box)
- [ ] Copy code and enter
- [ ] Auto-submits
- [ ] Land on Chat Home ✓

**If all checkboxes pass → OTP flow works!**

---

## 🆘 **Still Getting Error?**

### **Check These in Order:**

1. **Is API actually running?**
   ```bash
   # Terminal 1 should show:
   ✓ Database connected
   ✓ Redis connected
   ✓ Server listening on port 3001
   ```

2. **Can you reach the API?**
   ```bash
   curl http://localhost:3001/auth/request-otp \
     -H "Content-Type: application/json" \
     -d '{"phone": "+2348012345678"}'
   ```
   If this works → API is fine, mobile app has wrong URL

3. **Check mobile app console for details**
   Look in Expo Go logs (scroll up) for the actual error message

4. **Restart everything fresh**
   ```bash
   # Kill all terminals (Ctrl+C)
   npm run clean
   npm install
   npm run dev:api      # Terminal 1
   npm run dev:mobile   # Terminal 2
   ```

---

## 📞 **Summary**

**The error "Something went wrong" means the API request failed.**

**Most likely causes (in order):**
1. ❌ API not started → Start it: `npm run dev:api`
2. ❌ MySQL not running → Start in XAMPP
3. ❌ Redis not running → Start in XAMPP
4. ❌ Wrong API URL → Check EXPO_PUBLIC_API_URL
5. ❌ .env missing variables → Add them

**Follow the steps above in order.** One of them will fix it.

Once you see the **green test OTP code box**, you know the API is working! 🎉

---

**Status: Likely just needs API started in separate terminal**

Try: `cd apps/api && npm run dev:api` in a new terminal
