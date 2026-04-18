@echo off
REM ============================================================
REM TORIAPP Development Server Startup (With Debugging)
REM ============================================================

setlocal enabledelayedexpansion

echo.
echo ============================================================
echo TORIAPP Development - Debug Version
echo ============================================================
echo.

cd /d "%~dp0"

REM Check if node_modules exists
if not exist "node_modules" (
    echo [!] node_modules not found. Installing dependencies...
    call npm install
    if !errorlevel! neq 0 (
        echo [ERROR] npm install failed
        pause
        exit /b 1
    )
)

if not exist "apps\mobile\node_modules" (
    echo [!] Mobile dependencies not found. Installing...
    cd apps\mobile
    call npm install
    cd ..\..
    if !errorlevel! neq 0 (
        echo [ERROR] Mobile npm install failed
        pause
        exit /b 1
    )
)

if not exist "apps\api\node_modules" (
    echo [!] API dependencies not found. Installing...
    cd apps\api
    call npm install
    cd ..\..
    if !errorlevel! neq 0 (
        echo [ERROR] API npm install failed
        pause
        exit /b 1
    )
)

echo [OK] All dependencies installed
echo.

REM Start API
echo ============================================================
echo Starting API Server...
echo ============================================================
start "TORIAPP API (Port 3001)" cmd /k "npm run dev:api"

REM Wait for API to start
timeout /t 4 /nobreak

REM Start Mobile App with better output
echo.
echo ============================================================
echo Starting Mobile App (Expo)...
echo ============================================================
echo.
echo If Metro bundler fails, try these fixes:
echo   1. Press 'r' to reload
echo   2. Check the terminal for error messages
echo   3. If stuck, close this window and run: npm run dev:mobile
echo.
echo ============================================================
echo.

start "TORIAPP Mobile (Expo)" cmd /k "cd apps\mobile && npm run dev"

echo.
echo [OK] Services started
echo [INFO] Watch for the QR code in the Mobile window
echo.
pause
