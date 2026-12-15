# WireCharge AI - One-Command Local Launcher (Windows PowerShell)
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Write-Host "Starting WireCharge AI Ecosystem..." -ForegroundColor Cyan

Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\services\ai-ml-service'; & '$Root\.venv\Scripts\python.exe' -m uvicorn app:app --host 127.0.0.1 --port 8001"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\services\api-gateway'; node src/server.js"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\frontend'; npm.cmd run dev"

Write-Host "Launched AI Service (:8001), API Gateway (:4000), and Frontend (:5173)." -ForegroundColor Green
