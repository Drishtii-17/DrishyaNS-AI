# DrishyaNS/AI — Nifty 50 Stock Prediction AI/ML Project

A complete, college-ready **full-stack AI/ML web application** that forecasts the **Nifty 50 index (`^NSEI`)** and 10 leading NSE stocks using **Ridge Regression, Random Forest, XGBoost, and a stacked LSTM neural network** — powered entirely by **free open-source tools and zero API keys**.

## Design & Color Palette (Glassmorphism)
Built with **React + Vite + Tailwind CSS + Recharts + Framer Motion**, featuring frosted glassmorphism cards over the exact palette requested:
- **Deep Forest:** `#0F3D3A`
- **Golden Hour:** `#F4B13B`
- **Terracotta Clay:** `#E0745E`
- **Warm Sand:** `#F2E6D6`

## Pages Included
- **Home** — Hero showcase, live/cached Nifty 50 snapshot, pipeline overview, global macro strip, and quick navigation.
- **Dashboard** — Select any of the 11 Nifty 50 assets, toggle SMA 20/50 & Bollinger Bands, switch RSI/MACD oscillators, inspect actual vs. predicted curves, view 5-day forecasts, examine top feature importances, bookmark stocks to SQLite, sync fresh data, and retrain models live.
- **Model Lab** — Configure chronological train/test splits, forecast horizons, and LSTM epochs; compare all 4 models vs. a Naive Persistence Baseline across RMSE, MAE, MAPE, and Directional Accuracy; inspect residual errors and audit every saved training run in SQLite.
- **About** — Clear explanation of the project architecture, why return prediction beats raw price regression, anti-leakage techniques, plain-English guides to all 4 models, live SQLite schema overview, all 32 features, and academic disclaimer.

## Architecture & Tech Stack
- **Data Source (Free, 0 API keys):** `yfinance` (`^NSEI`, top NSE stocks, plus `^INDIAVIX`, `INR=X`, `^GSPC`, `GC=F`, `CL=F`)
- **Database:** SQLite (`data/nifty50_ai.sqlite3`) — normalized tables: `stocks`, `ohlcv_data`, `macro_meta`, `macro_data`, `model_runs`, `predictions`, `feature_importances`, `watchlist`
- **Backend:** Python + FastAPI + Uvicorn
- **ML & Deep Learning:** `scikit-learn` (Ridge, Random Forest), `xgboost`, `tensorflow`/`keras` (stacked LSTM with Huber loss & early stopping)
- **Frontend:** React 18 + Vite + Tailwind CSS v4 + Recharts + Framer Motion + Lucide Icons
- **Walkthrough Notebook:** `notebooks/nifty50_walkthrough.ipynb`

## Quick Start (Windows)

### Option 1: One-click launcher
Double-click `start.bat` (or run `./start.ps1` in PowerShell).

### Option 2: Manual commands
```powershell
# Terminal 1 — Backend API (port 8000)
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload

# Terminal 2 — React Frontend (port 5173)
cd frontend
npm run dev
```

Open:
- **Web UI:** `http://localhost:5173`
- **FastAPI Docs:** `http://127.0.0.1:8000/docs`

### Re-seed or refresh data from CLI
```powershell
python backend/seed.py
```

## Key Academic Highlights (Great for Viva!)
1. **Why next-day return prediction?** Raw stock prices are non-stationary; tree models cannot extrapolate beyond historical highs. Predicting percentage return `(Close_{t+1}/Close_t - 1)` and reconstructing price fixes this limitation.
2. **How is data leakage prevented?**
   - Strict chronological 80/20 split (never randomly shuffled).
   - `StandardScaler` fit strictly on the training partition.
   - Global macro series (`^GSPC`, `GC=F`, `CL=F`) lagged by 1 trading session and forward-filled only.
3. **Why include a Naive Baseline?** Financial series behave close to a random walk; comparing ML/LSTM models against persistence (`P̂_{t+1} = P_t`) gives honest evaluation context.

## Educational Disclaimer
This project is strictly for **academic learning, time-series modeling research, and demonstration**. Stock market predictions are probabilistic and must not be used for financial or investment decisions.
