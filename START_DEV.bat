@echo off
REM ============================================================
REM TORIAPP Development Startup (FIXED)
REM Correctly sets API command and Metro hostname
REM ============================================================

setlocal enabledelayedexpansion
color 0A
cls

echo.
echo ============================================================
echo     TORIAPP DEVELOPMENT STARTUP (FIXED)
echo ============================================================
echo.

cd /d "%~dp0"

REM ─── Get local IP address ────────────────────────────────
echo [1] Detecting local IP...
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /R "IPv4.*192"') do (
    set "temp=%%a"
    set "LOCAL_IP=!temp: =!"
    if not "!LOCAL_IP!"=="" goto found_ip
)

:found_ip
if "!LOCAL_IP!"=="" set "LOCAL_IP=192.168.1.100"
echo     ✓ Local IP: !LOCAL_IP!
echo.

REM ─── Create .env.local ───────────────────────────────────
echo [2] Configuring API URL...
(
    echo EXPO_PUBLIC_API_URL=http://!LOCAL_IP!:3000
) > "apps\mobile\.env.local"
echo     ✓ apps/mobile/.env.local created
echo.

REM ─── Kill existing Node processes on port 3001 ───────────
echo [3] Checking port 3001...
netstat -ano | findstr ":3000" >nul
if !errorlevel! equ 0 (
    echo     ⚠ Port 3001 in use, killing process...
    for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3000"') do (
        taskkill /PID %%a /F >nul 2>&1
    )
    timeout /t 1 >nul
)
echo     ✓ Port 3001 ready
echo.

REM ─── Start API ──────────────────────────────────────────
echo [4] Starting API on port 3001...
echo.
start "TORIAPP_API" cmd /k "cd /d "%cd%\apps\api" & npm run dev"
timeout /t 4
echo.

REM ─── Start Metro with correct hostname ───────────────────
echo [5] Starting Metro on !LOCAL_IP!:8082
echo.
echo ============================================================
echo NETWORK CONFIGURATION
echo ============================================================
echo Computer IP:    !LOCAL_IP!
echo API URL:        http://!LOCAL_IP!:3000/health
echo Metro QR:       Will show http://!LOCAL_IP!:8082
echo.
echo NEXT STEPS:
echo   1. Scan QR code with Expo Go
echo   2. App loads with phone entry screen
echo   3. Enter: 08095577705
echo   4. Tap: Skip OTP (red button)
echo.
echo ============================================================
echo.

cd apps\mobile
echo Starting Metro with hostname: !LOCAL_IP!
echo.
call expo start --hostname !LOCAL_IP! --clear

pause
