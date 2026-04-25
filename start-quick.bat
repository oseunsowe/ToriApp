@echo off
REM Quick start: API + Metro in one command

cd /d "%~dp0"

REM Get local IP
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /R "IPv4.*192"') do (
    set "IP=%%a"
)
for /f "tokens=1" %%a in ("!IP!") do set "IP=%%a"
if "!IP!"=="" set "IP=192.168.1.100"

REM Setup
echo TORIAPP Quick Start - IP: !IP!
(echo EXPO_PUBLIC_API_URL=http://!IP!:3000) > "apps\mobile\.env.local"

REM Start services
start "API" cmd /k "cd /d "%cd%\apps\api" & npm run dev"
timeout /t 2
cd apps\mobile
npm run dev -- --clear
