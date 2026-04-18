# 🚀 TORIAPP Development Server Startup Guide

## Quick Start (2 Options)

### **Option 1: Batch File (Recommended for Windows)**
Double-click the batch file in the project root:
```
start-dev.bat
```

This will:
- Open 2 command windows
- Start API server on **http://localhost:3001**
- Start Mobile app with **Expo CLI**
- Display status and instructions

### **Option 2: PowerShell Script**
Run PowerShell as Administrator, then:
```powershell
Set-ExecutionPolicy -ExecutionPolicy Bypass -Scope Process
.\start-dev.ps1
```

Or right-click `start-dev.ps1` → "Run with PowerShell"

---

## Manual Startup (If Scripts Don't Work)

### Terminal 1: Backend API
```bash
cd apps/api
npm run dev:api
```
✅ API runs on **http://localhost:3001**

### Terminal 2: Mobile App
```bash
cd apps/mobile
npm run dev:mobile
```
✅ Expo will show options:
- Press `i` for iOS Simulator
- Press `a` for Android Emulator  
- Press `w` for Web Preview
- Scan QR code with Expo Go app

---

## Troubleshooting

### "npm command not found"
- **Fix:** Reinstall Node.js from https://nodejs.org (LTS version)
- Restart your terminal after installation

### API fails to start
```bash
cd apps/api
npm install  # Install dependencies
npm run dev:api
```

### Mobile app fails to start
```bash
cd apps/mobile
npm install  # Install dependencies
npm run dev:mobile
```

### Port 3001 already in use
- **Option A:** Kill process using port 3001
  ```bash
  # Windows
  netstat -ano | findstr :3001
  taskkill /PID <PID> /F
  ```
- **Option B:** Change API port in `.env`
  ```
  PORT=3002
  ```

### Database connection error
- Verify MySQL is running (XAMPP)
- Check `.env` has correct `DATABASE_URL`
- Run migrations:
  ```bash
  cd apps/api
  npm run db:push
  ```

### Redis connection error
- Verify Redis is running (XAMPP)
- Check `.env` has correct `REDIS_URL`
- Default: `redis://localhost:6379`

---

## What Each Service Does

### **API Server (Port 3001)**
- Node.js + Express + Socket.io
- Database: MySQL 8.0
- Cache: Redis 7
- Handles: Auth, messages, payments, etc.

### **Mobile App (Expo)**
- React Native 0.74
- Runs on iOS Simulator, Android Emulator, or Web
- Hot reload enabled (changes auto-refresh)

---

## Expected Output

### API Server ✅
```
[Auth] OTP sent to +234801***4567
[Socket] Client connected: ws-abc123
[DB] Connected to toriapp_dev
```

### Mobile App ✅
```
Starting Metro bundler...
✓ Metro bundler started
✓ Expo CLI ready
Press 'i' for iOS, 'a' for Android, 'w' for web
```

---

## Testing the Auth Flow

1. **Open mobile app** (press 'a' for Android or 'i' for iOS)
2. **Select language** → English or Pidgin
3. **Enter phone number** → +234 801 234 5678
4. **Wait for SMS** → Check your phone
5. **Enter 6-digit OTP** → Should auto-submit
6. **You're in!** → See chat home screen

### For Returning Users:
- Close and reopen app
- Should skip login screens entirely
- Go directly to chat home

---

## Stopping the Servers

Press `Ctrl+C` in each window, or close the windows.

Both services will stop automatically.

---

## Environment Variables

Both services read from `.env` in the project root:
- `DATABASE_URL` — MySQL connection
- `REDIS_URL` — Redis connection  
- `TERMII_API_KEY` — SMS provider
- `JWT_PRIVATE_KEY` / `JWT_PUBLIC_KEY` — Auth tokens
- `EXPO_PUBLIC_API_URL` — Mobile API endpoint

If you change `.env`, restart the services for changes to take effect.

---

## Useful Commands

### Run API only
```bash
npm run dev:api
```

### Run mobile only
```bash
npm run dev:mobile
```

### Run full dev stack with Turbo
```bash
npm run dev  # From project root
```

### Check if ports are in use
```bash
# Windows
netstat -ano | findstr :3001
netstat -ano | findstr :8081

# macOS/Linux
lsof -i :3001
lsof -i :8081
```

### View database schema
```bash
cd apps/api
npm run db:studio  # Opens Drizzle Studio UI
```

---

## Quick Tips

✅ **Keep both windows open** while developing  
✅ **Hot reload works** — save file = instant refresh  
✅ **Check console logs** for errors and debug info  
✅ **Mobile IP:** If on phone, replace `localhost` with your computer's IP  
✅ **Clear app cache:** Settings → App → Clear Storage  

---

Need help? Check the logs in each window for detailed error messages.
