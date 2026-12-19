Write-Host "Starting DrishyaNS/AI - Nifty 50 Stock Prediction Lab..." -ForegroundColor Yellow

$root = Split-Path -Parent $MyInvocation.MyCommand.Path

# Launch FastAPI backend in a new window
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root'; python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload"

# Launch React + Vite frontend in a new window
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\frontend'; npm run dev"

Write-Host "Backend API: http://127.0.0.1:8000/docs" -ForegroundColor Green
Write-Host "Web UI:      http://localhost:5173" -ForegroundColor Cyan
