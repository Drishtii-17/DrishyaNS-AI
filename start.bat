@echo off
title DrishyaNS/AI Launcher
echo Starting DrishyaNS/AI Nifty 50 AI/ML Project...
start "DrishyaNS/AI Backend (FastAPI)" cmd /k "cd /d %~dp0 && python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload"
start "DrishyaNS/AI Frontend (React + Vite)" cmd /k "cd /d %~dp0frontend && npm run dev"
echo.
echo Backend API: http://127.0.0.1:8000/docs
echo Web UI:      http://localhost:5173
pause
