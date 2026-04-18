#!/usr/bin/env pwsh
# ============================================================
# TORIAPP Development Server Startup Script (PowerShell)
# Starts both API (port 3001) and Mobile (Expo) in parallel
# ============================================================

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "TORIAPP Development Environment" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Starting:" -ForegroundColor Green
Write-Host "  1. Backend API (port 3001)" -ForegroundColor Green
Write-Host "  2. Mobile App (Expo)" -ForegroundColor Green
Write-Host ""
Write-Host "To stop: Press Ctrl+C in either window" -ForegroundColor Yellow
Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""

# Get project root directory
$projectRoot = Split-Path -Parent $MyInvocation.MyCommandPath
Set-Location $projectRoot

# Start API server in new window
Write-Host "[1/2] Starting API server..." -ForegroundColor Green
Start-Process pwsh -ArgumentList "-NoExit", "-Command", "npm run dev:api" `
    -WindowStyle Normal

# Wait for API to start
Start-Sleep -Seconds 3

# Start mobile app in new window
Write-Host "[2/2] Starting Mobile App (Expo)..." -ForegroundColor Green
Start-Process pwsh -ArgumentList "-NoExit", "-Command", "npm run dev:mobile" `
    -WindowStyle Normal

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "Both services started in separate windows" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "API:     http://localhost:3001" -ForegroundColor Cyan
Write-Host "Mobile:  Press 'i' (iOS), 'a' (Android), or 'w' (web) in the Expo window" -ForegroundColor Cyan
Write-Host ""
Write-Host "Note: Keep both windows open. Close them when you're done." -ForegroundColor Yellow
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""

# Keep this window open
Read-Host "Press Enter to exit this window..."
