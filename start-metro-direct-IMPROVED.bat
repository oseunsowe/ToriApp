@echo off
REM ============================================================
REM TORIAPP Metro / Expo Direct Startup (IMPROVED)
REM Bypasses Turbo and runs Expo directly
REM Enhanced with better error handling and verification
REM ============================================================

setlocal enabledelayedexpansion
color 0A
cls

echo.
echo ============================================================
echo         TORIAPP Direct Metro Startup (IMPROVED)
echo ============================================================
echo.
echo This script will:
echo   1. Verify Node.js is installed
echo   2. Start API server (port 3001)
echo   3. Start Mobile app (Expo)
echo.

REM ─── Check Node.js Installed ───────────────────────────────
echo [CHECK] Verifying Node.js installation...
node --version >nul 2>&1
if !errorlevel! neq 0 (
    echo.
    echo [ERROR] Node.js is not installed or not in PATH
    echo Please install Node.js from https://nodejs.org
    echo.
    pause
    exit /b 1
)
echo [OK] Node.js found
echo.

REM ─── Verify Current Directory ──────────────────────────────
echo [CHECK] Verifying project structure...
if not exist "package.json" (
    echo [ERROR] Not in project root directory
    echo Please run this script from: c:\xampp\htdocs\toriapp\
    echo.
    pause
    exit /b 1
)
echo [OK] Found package.json
echo.

REM ─── Check if apps/api exists ──────────────────────────────
if not exist "apps\api" (
    echo [ERROR] apps\api folder not found
    echo.
    pause
    exit /b 1
)
echo [OK] Found apps\api
echo.

REM ─── Check if apps/mobile exists ──────────────────────────
if not exist "apps\mobile" (
    echo [ERROR] apps\mobile folder not found
    echo.
    pause
    exit /b 1
)
echo [OK] Found apps\mobile
echo.

REM ─── Check if .env exists ──────────────────────────────────
if not exist ".env" (
    echo [WARNING] .env file not found
    echo Please create .env with required variables
    echo.
    REM Don't exit, just warn
)
echo.

REM ─── Check if npm packages installed ───────────────────────
if not exist "node_modules" (
    echo [WARN] Root dependencies not installed
    echo Installing...
    call npm install
    if !errorlevel! neq 0 (
        echo [ERROR] Failed to install root dependencies
        pause
        exit /b 1
    )
)
echo [OK] Root dependencies available
echo.

REM ─── Check API dependencies ────────────────────────────────
if not exist "apps\api\node_modules" (
    echo [WARN] API dependencies not installed
    echo Installing...
    cd apps\api
    call npm install
    if !errorlevel! neq 0 (
        echo [ERROR] Failed to install API dependencies
        cd ..\..
        pause
        exit /b 1
    )
    cd ..\..
)
echo [OK] API dependencies available
echo.

REM ─── Check Mobile dependencies ─────────────────────────────
if not exist "apps\mobile\node_modules" (
    echo [WARN] Mobile dependencies not installed
    echo Installing...
    cd apps\mobile
    call npm install
    if !errorlevel! neq 0 (
        echo [ERROR] Failed to install mobile dependencies
        cd ..\..
        pause
        exit /b 1
    )
    cd ..\..
)
echo [OK] Mobile dependencies available
echo.

echo ============================================================
echo All checks passed! Starting services...
echo ============================================================
echo.

REM ─── Start API Server ──────────────────────────────────────
echo [1/2] Starting API Server (port 3001)...
echo.
start "TORIAPP API" cmd /k "title TORIAPP API (port 3001) & cd /d "%cd%\apps\api" & npm run dev:api"

REM Wait for API to initialize
timeout /t 4 /nobreak
echo.

REM ─── Start Mobile App (Expo) ───────────────────────────────
echo [2/2] Starting Mobile App (Expo Metro)...
echo.
echo ============================================================
echo WHAT TO EXPECT:
echo   1. Metro bundler will start
echo   2. You'll see: "Ready on https://192.168.x.x:8081"
echo   3. Scan the QR code with Expo Go app
echo   4. App loads in Expo Go
echo ============================================================
echo.

cd apps\mobile
if !errorlevel! neq 0 (
    echo [ERROR] Failed to change to apps\mobile directory
    pause
    exit /b 1
)

REM Run Expo with error handling
echo Starting: npm run dev
echo Press 'a' for Android, 'i' for iOS, 'w' for web, 'q' to quit
echo.
call npm run dev

if !errorlevel! neq 0 (
    echo.
    echo ============================================================
    echo [ERROR] Metro/Expo failed to start
    echo ============================================================
    echo Try these fixes:
    echo   1. Clear cache: expo start --clear
    echo   2. Full reset: npm run clean ^&^& npm install
    echo   3. Reinstall: npm install expo
    echo   4. Check: npm --version (should be 6+)
    echo.
)

pause
