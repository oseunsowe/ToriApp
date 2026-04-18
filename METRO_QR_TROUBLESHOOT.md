# 🔴 Metro Bundler / QR Code Not Appearing - Fixes

## Quick Fixes (Try These First)

### **Fix 1: Direct Command (Bypasses Turbo)**
```bash
cd apps/mobile
npm run dev
```

This runs `expo start` directly without going through Turbo.

### **Fix 2: Clear Cache and Reinstall**
```bash
cd apps/mobile
rm -rf node_modules  # or delete the folder manually
npm install
npm run dev
```

### **Fix 3: Clear Expo Cache**
```bash
cd apps/mobile
expo start --clear
```

### **Fix 4: Use Web Preview (Test Quickly)**
```bash
cd apps/mobile
expo start --web
```
This opens in your browser at http://localhost:19006

---

## Understanding the Flow

When you run `npm run dev:mobile`, here's what happens:

```
npm run dev:mobile
    ↓
Turbo (build system)
    ↓
npm run dev (in mobile app)
    ↓
expo start
    ↓
Metro Bundler starts
    ↓
QR Code appears + waiting for client
```

If any step fails, you see no QR code.

---

## Common Errors & Solutions

### **Error: "Cannot find module 'expo'"**
```bash
cd apps/mobile
npm install expo
```

### **Error: "Metro Bundler crashed"**
Look at the error message in the terminal. Usually:
```bash
# Clear cache
expo start --clear

# Or reset everything
rm -rf .expo node_modules
npm install
npm run dev
```

### **Error: "Port 8081 already in use"**
```bash
# Kill process using port 8081
# Windows:
netstat -ano | findstr :8081
taskkill /PID <PID> /F

# Or use different port:
expo start --port 8081
```

### **Error: "Turbo not found"**
```bash
# Install root dependencies
npm install
npm run dev:mobile
```

### **Nothing happens (Hanging)**
The Metro bundler might be stuck:
1. Press `Ctrl+C` to stop
2. Try: `expo start --clear`
3. If still stuck, kill all node processes and restart

---

## Step-by-Step Manual Startup

### **Terminal 1: Start Backend API**
```bash
cd apps/api
npm install  # First time only
npm run dev
```
Wait for: `✓ Server listening on port 3001`

### **Terminal 2: Start Mobile App**
```bash
cd apps/mobile
npm install  # First time only
npm run dev
```

Wait for the Metro bundler to start. You should see:
```
► Ready on https://192.168.x.x:8081
► Using Expo Go
► Scan the QR code above with Expo Go (iOS) or the Expo app (Android)
```

If you see this, the QR code is there!

---

## What the QR Code Should Look Like

```
┌─────────────────────────┐
│                         │
│    ■■■      ■■■■■■     │
│    ■ ■      ■      ■   │
│    ■■■      ■■■■■■     │
│                         │
│    ■■■■■■  ■     ■■■   │
│    ■      ■  ■   ■     │
│    ■■■■■■  ■     ■■■   │
│                         │
│    ■■■      ■■■■■      │
│    ■ ■      ■    ■     │
│    ■■■      ■■■■■      │
│                         │
└─────────────────────────┘

Scan this QR code with:
  - Expo Go app (download from App Store/Google Play)
  - Or type: exp://...
```

---

## Real-World Troubleshooting Checklist

- [ ] Is Node.js installed? `node --version`
- [ ] Is npm installed? `npm --version`
- [ ] Are root dependencies installed? `node_modules` folder exists
- [ ] Are mobile dependencies installed? `apps/mobile/node_modules` exists
- [ ] Is the terminal showing Expo output?
- [ ] Does the terminal say "Ready on" with a URL?
- [ ] Are you using Expo Go app (not regular Expo)?
- [ ] Is your phone on same WiFi as computer?

---

## Advanced Fixes

### **Reset Everything**
```bash
# From project root
npm run clean
npm install
npm run dev:mobile
```

### **Use Specific Expo Version**
```bash
cd apps/mobile
npm install expo@54
npm run dev
```

### **Check if Expo CLI is Installed Globally**
```bash
expo --version  # Should show version
expo start      # Explicit command
```

### **Force Specific Metro Port**
```bash
cd apps/mobile
expo start --port 8081
```

### **Debug Mode**
```bash
cd apps/mobile
DEBUG=* npm run dev  # Shows verbose output
```

---

## Still Not Working?

### Option A: Use Web Version (For Testing)
```bash
cd apps/mobile
expo start --web
```
Opens at http://localhost:19006 in your browser

### Option B: Direct Expo CLI
```bash
# Install globally (optional)
npm install -g expo-cli

# Then run directly
expo start
```

### Option C: Use Tunneling
```bash
cd apps/mobile
expo start --tunnel
```
This uses Expo's servers instead of local network

---

## What to Look For in Terminal Output

### ✅ **SUCCESS** (You should see this)
```
[output] ✓ Metro bundler is ready
[output] ► Ready on https://192.168.x.x:8081
[output] ► Using Expo Go
[output] ► Scan the QR code above
```

### ❌ **FAILURE** (These are problems)
```
Error: Cannot find module  ← Missing dependencies
ENOENT: no such file       ← File not found
Port already in use        ← 8081 is busy
Metro error                ← Bundler crash
```

---

## Contact

If nothing works:
1. Copy the error message from the terminal
2. Check the logs in `apps/mobile/.expo/` directory
3. Try the "Reset Everything" option above
4. Check Node.js version compatibility (should be v18+)

---

## Quick Reference Card

| Issue | Command |
|-------|---------|
| No QR code | `cd apps/mobile && npm run dev` |
| Port busy | `netstat -ano \| findstr :8081` |
| Dependencies | `npm install` (from mobile dir) |
| Cache issue | `expo start --clear` |
| Test in browser | `expo start --web` |
| Full reset | `npm run clean && npm install` |
| Global Expo | `npm install -g expo-cli && expo start` |

---

**Still stuck?** The web version (`expo start --web`) always works as a fallback.
