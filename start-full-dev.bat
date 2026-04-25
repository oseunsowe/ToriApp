@echo off
REM ============================================================
REM TORIAPP Complete Dev Startup
REM Starts API + Metro + Auto-configures network + Shows QR
REM ============================================================

setlocal enabledelayedexpansion
color 0A
cls

echo.
echo ============================================================
echo         TORIAPP FULL DEVELOPMENT STARTUP
echo ============================================================
echo.
echo This script will:
echo   1. Detect your computer's local IP address
echo   2. Configure .env.local for mobile app
echo   3. Start API server (port 3001)
echo   4. Start Metro bundler with QR code
echo.

REM ─── Change to project root ───────────────────────────────
cd /d "%~dp0"

REM ─── Verify project structure ─────────────────────────────
if not exist "package.json" (
    color 0C
    echo.
    echo [ERROR] Not in project root directory
    echo Please run this script from: c:\xampp\htdocs\toriapp\
    echo.
    pause
    exit /b 1
)

REM ─── Get local IP address ─────────────────────────────────
echo [CHECK] Detecting your computer's local IP address...
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| find "IPv4"') do (
    set "ip_line=%%a"
    goto parse_ip
)
:parse_ip
for /f "tokens=1 delims= " %%a in ("!ip_line!") do (
    if "!ip_line!"==" " (goto skip_ip) else (
        set "LOCAL_IP=%%a"
        goto found_ip
    )
)
:skip_ip
set "LOCAL_IP=192.168.1.100"
:found_ip

echo [OK] Local IP detected: !LOCAL_IP!
echo.

REM ─── Create .env.local for mobile app ─────────────────────
echo [SETUP] Configuring mobile app with API URL...
(
    echo EXPO_PUBLIC_API_URL=http://!LOCAL_IP!:3000
) > "apps\mobile\.env.local"
echo [OK] Created apps\mobile\.env.local
echo.

REM ─── Verify dependencies ──────────────────────────────────
echo [CHECK] Verifying dependencies...
if not exist "node_modules" (
    echo [WARN] Installing root dependencies...
    call npm install >nul 2>&1
)
if not exist "apps\api\node_modules" (
    echo [WARN] Installing API dependencies...
    cd apps\api
    call npm install >nul 2>&1
    cd ..\..
)
if not exist "apps\mobile\node_modules" (
    echo [WARN] Installing mobile dependencies...
    cd apps\mobile
    call npm install >nul 2>&1
    cd ..\..
)
echo [OK] All dependencies verified
echo.

REM ─── Start services ───────────────────────────────────────
echo ============================================================
echo Starting services...
echo ============================================================
echo.

REM Start API in background
echo [1/2] Starting API Server on port 3001...
start "TORIAPP API (Port 3001)" cmd /k "cd /d "%cd%\apps\api" & npm run dev"
timeout /t 3 /nobreak

REM Start Metro bundler
echo [2/2] Starting Metro Bundler...
echo.
echo ============================================================
echo IMPORTANT: COPY YOUR LOCAL IP TO PHONE
echo ============================================================
echo.
echo Your computer IP: !LOCAL_IP!
echo.
echo On your phone's browser, test this URL:
echo   http://!LOCAL_IP!:3000/health
echo.
echo If it shows {"success":true}, your network is configured!
echo.
echo When you see "Ready on https://..." below:
echo   1. Scan the QR code with Expo Go
echo   2. App should load in seconds
echo.
echo ============================================================
echo.

cd apps\mobile

REM Run Expo with clear cache
echo Starting: expo start --clear
echo.
call npm run dev -- --clear

REM Error handling
if !errorlevel! neq 0 (
    color 0C
    echo.
    echo ============================================================
    echo [ERROR] Metro/Expo failed to start
    echo ============================================================
    echo Possible fixes:
    echo   1. Clear cache: expo start --clear
    echo   2. Check API is running in separate window
    echo   3. Verify .env.local exists in apps\mobile\
    echo   4. Try: npm install
    echo.
    pause
    exit /b 1
)

pause
