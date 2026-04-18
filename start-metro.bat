@echo off
setlocal EnableDelayedExpansion

:: =============================================================================
::  Toriapp — Metro / Expo Go Launcher (Windows)
::  Synlix Tech Hub, Abuja
::
::  Usage:
::    start-metro.bat              :: start Metro with QR code (LAN mode)
::    start-metro.bat --reset      :: clear Metro cache first
::    start-metro.bat --tunnel     :: Expo tunnel mode (works across networks)
::    start-metro.bat --skip-api   :: skip API startup check
::    start-metro.bat --clean      :: kill stale Metro on port 8081 and exit
::
::  NOTE: Your IP is DHCP-assigned (iPhone hotspot or router).
::        If the QR stops working, re-run this script to refresh the IP.
::        To make it static: Control Panel > Network > Wi-Fi > Properties >
::        TCP/IPv4 > Use the following IP address.
:: =============================================================================

title Toriapp — Metro Launcher

:: ── Flags ─────────────────────────────────────────────────────────────────────
set RESET_CACHE=0
set TUNNEL=0
set SKIP_API=0
set CLEAN=0

for %%A in (%*) do (
    if /I "%%A"=="--reset"    set RESET_CACHE=1
    if /I "%%A"=="--tunnel"   set TUNNEL=1
    if /I "%%A"=="--skip-api" set SKIP_API=1
    if /I "%%A"=="--clean"    set CLEAN=1
)

:: ── Banner ────────────────────────────────────────────────────────────────────
cls
echo.
echo   =====================================================
echo    TORIAPP  ^|  Metro / Expo Go Launcher
echo    Synlix Tech Hub, Abuja
echo   =====================================================
echo.

:: ── Clean mode ────────────────────────────────────────────────────────────────
if %CLEAN%==1 (
    echo [*] Killing process on port 8081 ...
    for /f "tokens=5" %%a in ('netstat -aon 2^>nul ^| findstr ":8081" ^| findstr "LISTENING"') do (
        taskkill /F /PID %%a >nul 2>&1
    )
    echo [*] Clearing Metro cache ...
    if exist "%~dp0apps\mobile\.expo"               rd /s /q "%~dp0apps\mobile\.expo"
    if exist "%~dp0apps\mobile\node_modules\.cache" rd /s /q "%~dp0apps\mobile\node_modules\.cache"
    echo [OK] Clean complete.
    goto :EOF
)

:: ── Change to project root ────────────────────────────────────────────────────
cd /d "%~dp0"

:: ============================================================================
:: STEP 1 — Prerequisites
:: ============================================================================
echo [1/4] Checking prerequisites ...
echo.

where node >nul 2>&1
if errorlevel 1 (
    echo [ERR] node not found. Install Node.js 20 LTS: https://nodejs.org
    pause & exit /b 1
)
for /f "tokens=*" %%v in ('node --version') do set NODE_VER=%%v
echo  [OK] Node.js %NODE_VER%

where npx >nul 2>&1
if errorlevel 1 ( echo [ERR] npx not found. Reinstall Node.js. & pause & exit /b 1 )
echo  [OK] npx found

if not exist "apps\api\.env" (
    echo [ERR] Missing apps\api\.env
    echo       Copy apps\api\.env.example to apps\api\.env and fill in values.
    pause & exit /b 1
)
echo  [OK] .env present

:: npm workspaces — packages are hoisted to root node_modules
if not exist "node_modules\expo" (
    echo  [..] Packages not installed -- running npm install ...
    call npm install
    if errorlevel 1 ( echo [ERR] npm install failed. & pause & exit /b 1 )
)
echo  [OK] node_modules present

:: ============================================================================
:: STEP 2 — Backend services
:: ============================================================================
echo.
echo [2/4] Checking backend services ...
echo.

:: ── MySQL (3306) ──────────────────────────────────────────────────────────────
netstat -ano 2>nul | findstr ":3306 " | findstr "LISTENING" >nul 2>&1
if errorlevel 1 (
    echo  [..] MySQL not running -- attempting to start XAMPP MySQL ...
    if exist "C:\xampp\mysql\bin\mysqld.exe" (
        start "" "C:\xampp\mysql\bin\mysqld.exe" --defaults-file="C:\xampp\mysql\bin\my.ini"
        timeout /t 5 /nobreak >nul
        netstat -ano 2>nul | findstr ":3306 " | findstr "LISTENING" >nul 2>&1
        if errorlevel 1 (
            echo [ERR] MySQL failed to start. Open XAMPP Control Panel and start MySQL then re-run.
            pause & exit /b 1
        )
        echo  [OK] MySQL started     port 3306
    ) else (
        echo  [!!] XAMPP not found. Open XAMPP Control Panel, start MySQL, then press any key ...
        pause >nul
        netstat -ano 2>nul | findstr ":3306 " | findstr "LISTENING" >nul 2>&1
        if errorlevel 1 ( echo [ERR] MySQL still not running. & pause & exit /b 1 )
    )
) else (
    echo  [OK] MySQL             port 3306
)

:: ── Redis (6379) ──────────────────────────────────────────────────────────────
netstat -ano 2>nul | findstr ":6379 " | findstr "LISTENING" >nul 2>&1
if errorlevel 1 (
    echo  [..] Redis not running -- attempting to start ...
    set REDIS_EXE=
    if exist "C:\Program Files\Redis\redis-server.exe" set REDIS_EXE=C:\Program Files\Redis\redis-server.exe
    if exist "C:\Redis\redis-server.exe"               set REDIS_EXE=C:\Redis\redis-server.exe
    if defined REDIS_EXE (
        start "" "!REDIS_EXE!"
        timeout /t 3 /nobreak >nul
        netstat -ano 2>nul | findstr ":6379 " | findstr "LISTENING" >nul 2>&1
        if errorlevel 1 (
            echo [ERR] Redis failed to start. Check: !REDIS_EXE!
            pause & exit /b 1
        )
        echo  [OK] Redis started     port 6379
    ) else (
        echo [ERR] Redis not found.
        echo       Install via:  winget install Redis.Redis
        pause & exit /b 1
    )
) else (
    echo  [OK] Redis             port 6379
)

:: ── API (3001) ────────────────────────────────────────────────────────────────
if %SKIP_API%==0 (
    netstat -ano 2>nul | findstr ":3001 " | findstr "LISTENING" >nul 2>&1
    if errorlevel 1 (
        echo  [..] API not running -- starting in background ...
        start "Toriapp API" /min cmd /c "cd /d %~dp0apps\api && npm run dev > %TEMP%\toriapp-api.log 2>&1"
        set WAIT_API=0
        :wait_api_loop
        timeout /t 2 /nobreak >nul
        set /a WAIT_API+=2
        netstat -ano 2>nul | findstr ":3001 " | findstr "LISTENING" >nul 2>&1
        if not errorlevel 1 goto :api_up
        if !WAIT_API! geq 30 (
            echo [ERR] API did not start after 30s.
            echo       Log: %TEMP%\toriapp-api.log
            pause & exit /b 1
        )
        echo  [..] Waiting for API ... (!WAIT_API!s^)
        goto :wait_api_loop
        :api_up
        echo  [OK] API started       port 3001
    ) else (
        echo  [OK] API               port 3001
    )
    :: Health check
    curl -sf --max-time 5 "http://localhost:3001/health" >nul 2>&1
    if errorlevel 1 (
        echo  [!!] API /health not responding -- Metro will still start.
        echo       Check log: %TEMP%\toriapp-api.log
    ) else (
        echo  [OK] API /health OK
    )
)

:: ============================================================================
:: STEP 3 — Detect LAN IP (prefer Wi-Fi / DHCP over virtual adapters)
:: ============================================================================
echo.
echo [3/4] Detecting LAN IP address ...
echo.

:: Use PowerShell to get the preferred DHCP IPv4 address (lowest route metric)
set LOCAL_IP=
for /f "usebackq tokens=*" %%i in (`powershell -NoProfile -Command ^
    "(Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.*' -and $_.PrefixOrigin -eq 'Dhcp' } | Sort-Object InterfaceMetric | Select-Object -First 1).IPAddress"`) do (
    set LOCAL_IP=%%i
)

:: Fallback: grab first non-loopback IPv4 from ipconfig
if not defined LOCAL_IP (
    for /f "tokens=2 delims=:" %%a in ('ipconfig 2^>nul ^| findstr /i "IPv4"') do (
        for /f "tokens=1" %%b in ("%%a") do (
            if not defined LOCAL_IP (
                echo %%b | findstr /v "127.0.0.1" >nul 2>&1
                if not errorlevel 1 set LOCAL_IP=%%b
            )
        )
    )
)

if not defined LOCAL_IP set LOCAL_IP=localhost

echo  [OK] LAN IP:  %LOCAL_IP%
echo.

if %TUNNEL%==1 (
    echo   [Tunnel mode] Works across different networks ^(slower startup^)
    echo   IP address does not matter in tunnel mode.
) else (
    echo   [LAN mode] Phone MUST be on the same Wi-Fi / hotspot as this PC
    echo   If the QR fails, re-run this script -- your IP may have changed.
    echo   To make it static see: Control Panel ^> Network ^> Wi-Fi ^> TCP/IPv4
)
echo.
echo   -------------------------------------------------------
echo    API URL  :  http://%LOCAL_IP%:3001
echo    Metro    :  http://%LOCAL_IP%:8082
echo    Expo Go  :  exp://%LOCAL_IP%:8082
echo   -------------------------------------------------------
echo.
echo   In Metro press:  a=Android  i=iOS  r=Reload  j=Debugger  Ctrl+C=Stop
echo.

:: ============================================================================
:: STEP 4 — Launch Metro bundler
:: ============================================================================
echo [4/4] Starting Metro bundler -- QR code will appear below ...
echo.

cd /d "%~dp0apps\mobile"

:: REACT_NATIVE_PACKAGER_HOSTNAME forces Metro to bind on the LAN IP, not 127.0.0.1
set REACT_NATIVE_PACKAGER_HOSTNAME=%LOCAL_IP%
set EXPO_PUBLIC_API_URL=http://%LOCAL_IP%:3001

if %RESET_CACHE%==1 (
    if %TUNNEL%==1 (
        npx expo start --clear --tunnel --port 8081
    ) else (
        npx expo start --clear --lan --port 8081
    )
) else (
    if %TUNNEL%==1 (
        npx expo start --tunnel --port 8081
    ) else (
        npx expo start --lan --port 8081
    )
)
