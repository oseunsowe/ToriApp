@echo off
REM ============================================================
REM TORIAPP Metro / Expo Direct Startup (Bypasses Turbo)
REM This is the simplest, most reliable way to start
REM ============================================================

setlocal enabledelayedexpansion

echo.
echo ============================================================
echo TORIAPP Direct Metro Startup
echo ============================================================
echo.
echo This bypasses Turbo and runs Expo directly
echo.

cd /d "%~dp0"

REM Start API in background (optional)
echo [1] Starting API Server (background)...
start "TORIAPP API (Port 3001)" cmd /k "npm run dev:api"
timeout /t 3 /nobreak

REM Go directly to mobile folder and run Expo
echo [2] Starting Metro Bundler (Expo)...
echo.
echo ============================================================
echo If you see "Ready on https://192.168.x.x:8081"
echo then the QR code is ready to scan!
echo ============================================================
echo.

cd apps\mobile

REM Install if needed
if not exist "node_modules" (
    echo Installing dependencies...
    call npm install
)

REM Run Expo directly
echo.
echo Starting: expo start
echo.
call npm run dev

REM If it fails, show error
if !errorlevel! neq 0 (
    echo.
    echo [ERROR] Expo failed to start
    echo Try: cd apps/mobile && npm install && npm run dev
    echo.
)

pause
