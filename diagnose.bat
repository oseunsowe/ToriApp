@echo off
REM ============================================================
REM TORIAPP Diagnostic Tool
REM Tests API, network, and configuration
REM ============================================================

setlocal enabledelayedexpansion
color 0A
cls

echo.
echo ============================================================
echo           TORIAPP DIAGNOSTIC TOOL
echo ============================================================
echo.

cd /d "%~dp0"

REM ─── 1. Node & NPM ────────────────────────────────────────
echo [TEST 1] Node.js and NPM
echo.
node --version
npm --version
echo.

REM ─── 2. Local IP ──────────────────────────────────────────
echo [TEST 2] Local Network Configuration
echo.
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /R "IPv4.*192"') do (
    set "IP=%%a"
)
for /f "tokens=1" %%a in ("!IP!") do set "IP=%%a"
if "!IP!"=="" set "IP=192.168.1.100"
echo Local IP: !IP!
echo.

REM ─── 3. API Health ────────────────────────────────────────
echo [TEST 3] API Health Check (http://localhost:3000/health)
echo.
curl -s http://localhost:3000/health 2>nul
if !errorlevel! equ 0 (
    echo.
    echo ✓ API is running
) else (
    color 0C
    echo.
    echo ✗ API is NOT running
    echo.
    color 0A
)
echo.

REM ─── 4. Phone OTP Endpoint ────────────────────────────────
echo [TEST 4] Phone OTP Endpoint
echo.
echo Testing: POST /auth/phone/request-otp
echo.
curl -s -X POST http://localhost:3000/auth/phone/request-otp ^
  -H "Content-Type: application/json" ^
  -d "{\"phone\":\"+2348095577705\"}" 2>nul
echo.
echo.

REM ─── 5. Files & Folders ──────────────────────────────────
echo [TEST 5] Project Structure
echo.
if exist "package.json" echo ✓ package.json
if exist "apps\api" echo ✓ apps\api
if exist "apps\mobile" echo ✓ apps\mobile
if exist "apps\mobile\.env.local" (
    echo ✓ apps\mobile\.env.local
    echo.
    echo Content:
    type "apps\mobile\.env.local"
) else (
    echo ✗ apps\mobile\.env.local (NOT FOUND)
)
echo.
echo.

REM ─── 6. Dependencies ──────────────────────────────────────
echo [TEST 6] Dependencies
echo.
if exist "node_modules" echo ✓ Root node_modules
if exist "apps\api\node_modules" echo ✓ API node_modules
if exist "apps\mobile\node_modules" echo ✓ Mobile node_modules
echo.
echo.

REM ─── 7. Key Services ──────────────────────────────────────
echo [TEST 7] Running Services
echo.
tasklist /fi "imagename eq node.exe" >nul 2>&1
if !errorlevel! equ 0 (
    echo ✓ Node.js processes running:
    tasklist /fi "imagename eq node.exe"
) else (
    echo ✗ No Node.js processes found
)
echo.
echo.

REM ─── Summary ──────────────────────────────────────────────
color 0B
echo ============================================================
echo DIAGNOSTIC SUMMARY
echo ============================================================
echo.
echo To start development:
echo   1. Run: start-full-dev-SMART.bat
echo   2. Or manually:
echo      - Start API: cd apps\api ^& npm run dev:api
echo      - Start Metro: cd apps\mobile ^& npm run dev
echo.
echo API Base URL: http://!IP!:3000
echo.
echo All set? Run: start-full-dev-SMART.bat
echo.
color 0A
pause
