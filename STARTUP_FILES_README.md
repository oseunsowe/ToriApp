# 📁 Startup Files Guide

Here are all the startup files created to help you run TORIAPP:

---

## 🟢 **RECOMMENDED: Use These**

### 1. **`start-metro-direct.bat`** ⭐ **START HERE**
**Best option if QR code didn't appear before**

Double-click this file to start:
- ✅ Automatically installs dependencies if needed
- ✅ Runs Expo/Metro directly (bypasses Turbo issues)
- ✅ Starts API in background
- ✅ Shows QR code in terminal

**How to use:**
```
Just double-click: start-metro-direct.bat
```

**Result:**
- API window opens (http://localhost:3001)
- Metro/Expo window opens with QR code
- Scan QR code with Expo Go app

---

### 2. **`QUICK_START.txt`**
**Quick reference card - Keep this open**

One-page reference with:
- Quick start steps
- Common commands
- Troubleshooting checklist
- Keyboard shortcuts
- Port numbers

**View with:** Notepad, VS Code, or any text editor

---

### 3. **`METRO_QR_TROUBLESHOOT.md`** 
**If QR code still doesn't appear**

Comprehensive troubleshooting guide with:
- Common errors and solutions
- Step-by-step debugging
- Port management
- Cache clearing
- Fallback options (web version)

---

## 🟡 **ALTERNATIVE: Manual Commands**

If the batch files don't work, use these commands manually:

### **Terminal 1: Start API**
```bash
npm run dev:api
```

### **Terminal 2: Start Mobile (Direct)**
```bash
cd apps/mobile
npm run dev
```

### **Terminal 3: Start Entire Stack**
```bash
npm run dev
```

---

## 🔴 **OTHER: Original Files**

### **`start-dev.bat`**
- Uses Turbo build system
- Starts both API and mobile
- May have QR code issues
- Use `start-metro-direct.bat` instead

### **`start-dev.ps1`**
- PowerShell version
- Same as `start-dev.bat`
- For users who prefer PowerShell

### **`start-dev-debug.bat`**
- Includes dependency checking
- Helpful for first-time setup
- Slower than direct version

---

## 📋 **Decision Tree**

```
Does the QR code appear?
    ↓
   YES → Scan it with Expo Go → Done! ✓
    ↓
    NO → Read METRO_QR_TROUBLESHOOT.md
         OR Try: cd apps/mobile && npm run dev
```

---

## 🚀 **Fastest Path**

**Just want to get started?**

```bash
# From project root
start-metro-direct.bat
```

Then:
1. Wait for "Ready on https://192.168.x.x:8081"
2. Open Expo Go app on phone
3. Tap "Scan"
4. Scan the QR code from terminal
5. App loads! ✅

---

## 🎯 **What Each File Does**

| File | Purpose | Use When |
|------|---------|----------|
| `start-metro-direct.bat` | Direct Expo startup | QR code not showing (BEST OPTION) |
| `start-dev.bat` | Turbo-based startup | Prefer Turbo workflow |
| `start-dev-debug.bat` | Startup with checks | First-time setup |
| `start-dev.ps1` | PowerShell startup | Prefer PowerShell |
| `QUICK_START.txt` | Quick reference | Quick lookup |
| `START_DEV_GUIDE.md` | Complete guide | Detailed instructions |
| `METRO_QR_TROUBLESHOOT.md` | Problem solving | QR code issues |
| `STARTUP_FILES_README.md` | This file | Understanding all options |

---

## ⚡ **Quick Commands Reference**

```bash
# Direct Metro (best for QR code)
cd apps/mobile && npm run dev

# Direct API
cd apps/api && npm run dev

# Everything at once
npm run dev

# Mobile only (through Turbo)
npm run dev:mobile

# API only (through Turbo)
npm run dev:api

# Web preview (no phone needed)
cd apps/mobile && npm run web

# Clear cache
cd apps/mobile && expo start --clear

# Full reset
npm run clean && npm install && npm run dev
```

---

## 🔧 **Troubleshooting Quick Fix**

**QR code not appearing?**

```bash
cd apps/mobile
npm install
npm run dev
```

If that still doesn't work:

```bash
cd apps/mobile
expo start --clear
```

If that still doesn't work:

```bash
cd apps/mobile
npm run web
```
(Opens in browser instead)

---

## 📱 **Testing the App**

Once Metro shows "Ready on https://...":

1. Open **Expo Go** app on phone (download from App Store/Google Play)
2. Tap the **"Scan"** button
3. Scan the **QR code** from the terminal
4. App loads in seconds!

---

## 🛑 **Stopping Services**

- **Batch files:** Close the command window(s)
- **Terminal commands:** Press `Ctrl+C`
- **Expo only:** Press `q` then `Ctrl+C`

Both API and mobile services will stop.

---

## ❓ **FAQ**

**Q: Which batch file should I use?**  
A: `start-metro-direct.bat` - it's the simplest and most reliable.

**Q: QR code still not showing?**  
A: Read `METRO_QR_TROUBLESHOOT.md` for detailed fixes.

**Q: Can I test without a phone?**  
A: Yes! Run `cd apps/mobile && npm run web` to test in browser.

**Q: Why are there so many files?**  
A: Different options for different situations and preferences.

**Q: What if the API doesn't start?**  
A: Check if MySQL and Redis are running in XAMPP.

**Q: Can I edit these files?**  
A: Yes, they're just scripts. Modify paths/commands as needed.

---

## 📞 **Still Stuck?**

1. Check `METRO_QR_TROUBLESHOOT.md` - has 90% of answers
2. Check terminal error messages - they're helpful!
3. Try the manual commands above
4. Check XAMPP: MySQL + Redis need to be running

---

**TL;DR:** Double-click `start-metro-direct.bat` and scan the QR code. 🎯
