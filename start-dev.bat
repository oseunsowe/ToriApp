@echo off
REM ============================================================
REM TORIAPP Development Server Startup Script
REM Starts both API (port 3001) and Mobile (Expo) in parallel
REM ============================================================

setlocal enabledelayedexpansion

echo.
echo ============================================================
echo TORIAPP Development Environment
echo ============================================================
echo.
echo Starting:
echo   1. Backend API (port 3001)
echo   2. Mobile App (Expo)
echo.
echo To stop: Close each window or press Ctrl+C
echo.
echo ============================================================
echo.

REM Navigate to project root
cd /d "%~dp0"

REM Start API server in new window
echo [1/2] Starting API server...
start "TORIAPP API (Port 3001)" cmd /k "npm run dev:api"

REM Wait a moment for API to start
timeout /t 3 /nobreak

REM Start mobile app in new window
echo [2/2] Starting Mobile App (Expo)...
start "TORIAPP Mobile (Expo)" cmd /k "npm run dev:mobile"

echo.
echo ============================================================
echo Both services started in separate windows
echo ============================================================
echo.
echo API:     http://localhost:3001
echo Mobile:  Press 'i' (iOS), 'a' (Android), or 'w' (web) in the Expo window
echo.
echo Note: Keep both windows open. Close them when you're done.
echo ============================================================
echo.

pause
