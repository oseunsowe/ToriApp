@echo off
setlocal EnableDelayedExpansion

REM ============================================================================
REM Toriapp Metro / Expo launcher (Windows)
REM Usage:
REM   start-metro.bat
REM   start-metro.bat --reset
REM   start-metro.bat --tunnel
REM   start-metro.bat --skip-api
REM   start-metro.bat --test
REM   start-metro.bat --clean
REM   start-metro.bat --api-bg
REM ============================================================================

title Toriapp - Metro Launcher

set API_PORT=3001
set METRO_PORT=8081
set FORCED_IP=192.168.18.3
set FORCE_FIXED_IP=1
set RESET_CACHE=0
set TUNNEL=0
set SKIP_API=0
set CLEAN=0
set TEST_MODE=0
set API_BG=0

for %%A in (%*) do (
    if /I "%%A"=="--reset" set RESET_CACHE=1
    if /I "%%A"=="--tunnel" set TUNNEL=1
    if /I "%%A"=="--skip-api" set SKIP_API=1
    if /I "%%A"=="--clean" set CLEAN=1
    if /I "%%A"=="--test" set TEST_MODE=1
    if /I "%%A"=="--api-bg" set API_BG=1
)

if %CLEAN%==1 (
    echo [*] Killing process on port %METRO_PORT%...
    for /f "tokens=5" %%a in ('netstat -aon 2^>nul ^| findstr ":%METRO_PORT% " ^| findstr "LISTENING"') do (
        taskkill /F /PID %%a >nul 2>&1
    )
    if exist "%~dp0apps\mobile\.expo" rd /s /q "%~dp0apps\mobile\.expo"
    if exist "%~dp0apps\mobile\node_modules\.cache" rd /s /q "%~dp0apps\mobile\node_modules\.cache"
    echo [OK] Metro clean complete.
    goto :EOF
)

cd /d "%~dp0"

echo.
echo =====================================================
echo   TORIAPP ^| Metro / Expo Launcher
echo =====================================================
echo.

call :detect_api_port
echo [CFG] API port: %API_PORT%

echo [1/4] Checking prerequisites...
where node >nul 2>&1
if errorlevel 1 (
    echo [ERR] Node.js is not installed.
    pause
    exit /b 1
)
where npx >nul 2>&1
if errorlevel 1 (
    echo [ERR] npx not found. Reinstall Node.js.
    pause
    exit /b 1
)
if not exist "apps\mobile\package.json" (
    echo [ERR] Missing apps\mobile\package.json
    pause
    exit /b 1
)
if not exist "node_modules\expo" (
    echo [..] Installing dependencies...
    call npm install
    if errorlevel 1 (
        echo [ERR] npm install failed.
        pause
        exit /b 1
    )
)
echo [OK] Prerequisites ready.

echo.
echo [2/4] Checking API on port %API_PORT%...
if %SKIP_API%==0 (
    call :ensure_api_running
    if errorlevel 1 exit /b 1

    curl -sf --max-time 5 "http://localhost:%API_PORT%/health" >nul 2>&1
    if errorlevel 1 (
        echo [WARN] API /health check failed. Metro will still start.
    ) else (
        echo [OK] API /health passed.
    )
) else (
    echo [SKIP] API startup check disabled.
)

echo.
echo [3/4] Detecting LAN IP...
if %FORCE_FIXED_IP%==1 (
    set LOCAL_IP=%FORCED_IP%
) else (
    set LOCAL_IP=
    for /f "usebackq tokens=*" %%i in (`powershell -NoProfile -Command "(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.*' } | Sort-Object InterfaceMetric | Select-Object -First 1).IPAddress"`) do (
        set LOCAL_IP=%%i
    )
    if not defined LOCAL_IP (
        for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i "IPv4"') do (
            for /f "tokens=* delims= " %%b in ("%%a") do (
                if not defined LOCAL_IP set LOCAL_IP=%%b
            )
        )
    )
    if not defined LOCAL_IP set LOCAL_IP=%FORCED_IP%
    if /I "%LOCAL_IP%"=="127.0.0.1" set LOCAL_IP=%FORCED_IP%
    if /I "%LOCAL_IP%"=="localhost" set LOCAL_IP=%FORCED_IP%
)
echo [OK] LAN IP: %LOCAL_IP%
echo [OK] API URL: http://%LOCAL_IP%:%API_PORT%
echo [OK] Metro:   http://%LOCAL_IP%:%METRO_PORT%
call :write_mobile_env

if %TEST_MODE%==1 (
    echo.
    echo [TEST] Running quick app smoke checks...
    if not exist "apps\mobile\.env" (
        echo [WARN] apps\mobile\.env not found.
        echo        Add EXPO_PUBLIC_API_URL=http://%LOCAL_IP%:%API_PORT%
    ) else (
        echo [OK] apps\mobile\.env found.
    )
    curl -sf --max-time 5 "http://localhost:%API_PORT%/health" >nul 2>&1
    if errorlevel 1 (
        echo [WARN] API health test failed.
    ) else (
        echo [OK] API health test passed.
    )
)

echo.
echo [4/4] Starting Metro...
cd /d "%~dp0"
call :free_metro_port
set REACT_NATIVE_PACKAGER_HOSTNAME=%LOCAL_IP%
set EXPO_PACKAGER_PROXY_URL=http://%LOCAL_IP%:%METRO_PORT%
set EXPO_DEVTOOLS_LISTEN_ADDRESS=0.0.0.0
set EXPO_PUBLIC_APP_URL=exp://%LOCAL_IP%:%METRO_PORT%
set EXPO_PUBLIC_API_URL=http://%LOCAL_IP%:%API_PORT%
set EXPO_NO_DEPENDENCY_VALIDATION=1
set EXPO_NO_TELEMETRY=1
set __UNSAFE_EXPO_HOME_DIRECTORY=%~dp0.expo-home
if not exist "%__UNSAFE_EXPO_HOME_DIRECTORY%" mkdir "%__UNSAFE_EXPO_HOME_DIRECTORY%" >nul 2>&1
echo [OK] Metro host override: %REACT_NATIVE_PACKAGER_HOSTNAME%
echo [OK] Expo proxy URL:      %EXPO_PACKAGER_PROXY_URL%
echo [OK] Expo dependency validation disabled for local dev.
echo [OK] Expo offline mode: disabled

if exist "apps\mobile\.expo" (
    echo [..] Clearing stale Expo project state...
    rd /s /q "apps\mobile\.expo" >nul 2>&1
)
mkdir "apps\mobile\.expo" >nul 2>&1
(
echo {
echo   "hostType": "lan",
echo   "lanType": "ip",
echo   "devClient": false
echo }
) > "apps\mobile\.expo\settings.json"
echo [OK] Forced Expo hostType=lan in apps\mobile\.expo\settings.json

echo.
echo -----------------------------------------------------
echo Expo Go Test Flow:
echo 1) Scan the QR code in this terminal.
echo 2) Open phone auth screen and request OTP.
echo 3) Confirm app reaches tabs after OTP verification.
echo -----------------------------------------------------
echo.

if %RESET_CACHE%==1 (
    pushd "%~dp0apps\mobile"
    if %TUNNEL%==1 (
        cmd /c "set EXPO_NO_DEPENDENCY_VALIDATION=1&& npx expo start --clear --tunnel --port %METRO_PORT%"
    ) else (
        cmd /c "set EXPO_NO_DEPENDENCY_VALIDATION=1&& npx expo start --clear --host lan --port %METRO_PORT%"
    )
    popd
) else (
    pushd "%~dp0apps\mobile"
    if %TUNNEL%==1 (
        cmd /c "set EXPO_NO_DEPENDENCY_VALIDATION=1&& npx expo start --tunnel --port %METRO_PORT%"
    ) else (
        cmd /c "set EXPO_NO_DEPENDENCY_VALIDATION=1&& npx expo start --host lan --port %METRO_PORT%"
    )
    popd
)

goto :EOF

:free_metro_port
call :kill_port 8081
call :kill_port 8082
exit /b 0

:kill_port
set TARGET_PORT=%~1
set PORT_IN_USE=0
for /f "tokens=5" %%p in ('netstat -aon 2^>nul ^| findstr ":%TARGET_PORT% " ^| findstr "LISTENING"') do (
    set PORT_IN_USE=1
    echo [..] Releasing port %TARGET_PORT% from PID %%p...
    taskkill /F /PID %%p >nul 2>&1
)
if !PORT_IN_USE!==1 (
    timeout /t 1 /nobreak >nul
    netstat -aon 2>nul | findstr ":%TARGET_PORT% " | findstr "LISTENING" >nul 2>&1
    if not errorlevel 1 (
        echo [WARN] Port %TARGET_PORT% still busy after kill attempt.
    ) else (
        echo [OK] Port %TARGET_PORT% released.
    )
)
exit /b 0

:ensure_api_running
set API_PID=
for /f "tokens=5" %%p in ('netstat -aon 2^>nul ^| findstr ":%API_PORT% " ^| findstr "LISTENING"') do (
    set API_PID=%%p
)

if defined API_PID (
    call :check_api_health
    if not errorlevel 1 (
        echo [OK] API already running on port %API_PORT%.
        exit /b 0
    )
    echo [WARN] API port %API_PORT% is occupied but /health failed. Restarting backend...
    taskkill /F /PID !API_PID! >nul 2>&1
    timeout /t 1 /nobreak >nul
)

echo [..] Starting backend API from apps\api...
call :start_api_process
set WAIT_API=0

:ensure_api_wait_loop
timeout /t 2 /nobreak >nul
set /a WAIT_API+=2
call :check_api_health
if not errorlevel 1 (
    echo [OK] API started on port %API_PORT%.
    exit /b 0
)

if !WAIT_API! geq 40 (
    echo [ERR] API did not start in 40 seconds.
    echo       Check log: %TEMP%\toriapp-api.log
    pause
    exit /b 1
)

echo [..] Waiting for API... !WAIT_API!s
goto :ensure_api_wait_loop

:start_api_process
if %API_BG%==1 (
    start "Toriapp API" /min cmd /c "cd /d %~dp0apps\api && npm run dev > %TEMP%\toriapp-api.log 2>&1"
) else (
    start "Toriapp API" cmd /k "cd /d %~dp0apps\api && npm run dev"
)
exit /b 0

:check_api_health
cmd /c curl -sf --max-time 3 "http://127.0.0.1:%API_PORT%/health" >nul 2>&1
if errorlevel 1 exit /b 1
exit /b 0

:detect_api_port
set API_PORT_FROM_ENV=
if exist "apps\api\.env" (
    for /f "usebackq tokens=1,* delims==" %%K in ("apps\api\.env") do (
        if /I "%%K"=="PORT" set API_PORT_FROM_ENV=%%L
    )
)
if defined API_PORT_FROM_ENV (
    set API_PORT=%API_PORT_FROM_ENV%
)
if not defined API_PORT set API_PORT=3001
exit /b 0

:write_mobile_env
set MOBILE_ENV=apps\mobile\.env
set MOBILE_ENV_LOCAL=apps\mobile\.env.local
echo EXPO_PUBLIC_API_URL=http://%LOCAL_IP%:%API_PORT%>"%MOBILE_ENV%"
echo EXPO_PUBLIC_API_URL=http://%LOCAL_IP%:%API_PORT%>"%MOBILE_ENV_LOCAL%"
echo [OK] Synced mobile API URL to http://%LOCAL_IP%:%API_PORT%
exit /b 0
