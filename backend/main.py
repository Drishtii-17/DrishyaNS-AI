from typing import List, Optional

import numpy as np
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from backend.config import DEFAULT_FORECAST_DAYS, DEFAULT_HISTORY_PERIOD, TRACKED_STOCKS
from backend.data_service import sync_all_data, sync_macro_data, sync_stock_data
from backend.db import (
    get_all_runs,
    get_db_stats,
    get_latest_runs_for_symbol,
    get_macro_snapshot,
    get_ohlcv,
    get_stocks_with_summary,
    get_watchlist,
    init_db,
    toggle_watchlist,
)
from backend.features import FEATURE_COLUMNS, get_indicator_payload
from backend.models import AVAILABLE_MODELS, train_models_for_symbol

init_db()

app = FastAPI(
    title="DrishyaNS/AI — Nifty 50 Stock Prediction API",
    description="Academic AI/ML backend serving Nifty 50 historical data, technical & macro indicators, Ridge / Random Forest / XGBoost / LSTM predictions, and SQLite persistence.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class TrainRequest(BaseModel):
    symbol: str = "^NSEI"
    models: Optional[List[str]] = Field(default=None)
    forecast_days: int = Field(default=DEFAULT_FORECAST_DAYS, ge=1, le=15)
    test_ratio: float = Field(default=0.2, ge=0.1, le=0.35)
    lstm_epochs: int = Field(default=16, ge=5, le=50)
    sync_first: bool = False


class WatchlistToggleRequest(BaseModel):
    symbol: str
    note: str = ""


class SyncRequest(BaseModel):
    symbol: Optional[str] = None
    period: str = DEFAULT_HISTORY_PERIOD


def _valid_symbol(symbol: str) -> str:
    allowed = {s["symbol"] for s in TRACKED_STOCKS}
    if symbol not in allowed:
        raise HTTPException(status_code=404, detail=f"Symbol '{symbol}' is not in tracked Nifty 50 assets.")
    return symbol


def _compute_naive_baseline(symbol: str, test_ratio: float = 0.2):
    rows = get_ohlcv(symbol)
    if len(rows) < 60:
        return None
    closes = np.array([float(r["close"]) for r in rows], dtype=np.float64)
    split_idx = int(len(closes) * (1.0 - test_ratio))
    actual = closes[split_idx:]
    pred = closes[split_idx - 1 : -1]
    if len(actual) == 0 or len(pred) != len(actual):
        return None
    rmse = float(np.sqrt(np.mean((actual - pred) ** 2)))
    mae = float(np.mean(np.abs(actual - pred)))
    mape = float(np.mean(np.abs((actual - pred) / actual)) * 100.0)
    ss_res = float(np.sum((actual - pred) ** 2))
    ss_tot = float(np.sum((actual - np.mean(actual)) ** 2)) or 1.0
    r2 = 1.0 - (ss_res / ss_tot)
    return {
        "model_name": "Naive Persistence Baseline",
        "model_type": "Reference (t -> t+1)",
        "rmse": round(rmse, 4),
        "mae": round(mae, 4),
        "mape": round(mape, 4),
        "r2": round(r2, 4),
        "directional_accuracy": 50.0,
        "notes": "Predicts tomorrow's close equals today's close. Models should aim to match or beat error and exceed 50% directional accuracy.",
    }


@app.get("/api/health")
def health():
    return {"status": "ok", "db": get_db_stats(), "available_models": AVAILABLE_MODELS}


@app.get("/api/overview")
def overview():
    stocks = get_stocks_with_summary()
    macros = get_macro_snapshot()
    db_stats = get_db_stats()
    nifty_runs = get_latest_runs_for_symbol("^NSEI")
    best_nifty = nifty_runs[0] if nifty_runs else None
    nifty_stock = next((s for s in stocks if s["symbol"] == "^NSEI"), None)
    return {
        "nifty": nifty_stock,
        "best_model": {
            "model_name": best_nifty["model_name"],
            "model_type": best_nifty["model_type"],
            "rmse": best_nifty["rmse"],
            "mae": best_nifty["mae"],
            "mape": best_nifty["mape"],
            "r2": best_nifty["r2"],
            "directional_accuracy": best_nifty["directional_accuracy"],
            "next_forecast": best_nifty["forecasts"][0] if best_nifty["forecasts"] else None,
            "trained_at": best_nifty["trained_at"],
        }
        if best_nifty
        else None,
        "stocks_count": len(stocks),
        "feature_count": len(FEATURE_COLUMNS),
        "macro_snapshot": macros,
        "watchlist": get_watchlist(),
        "db_stats": db_stats,
    }


@app.get("/api/stocks")
def list_stocks():
    return {"stocks": get_stocks_with_summary()}


@app.get("/api/macro")
def list_macro():
    return {"macros": get_macro_snapshot()}


@app.get("/api/stocks/{symbol}/history")
def stock_history(symbol: str, limit: int = Query(default=250, ge=30, le=1500)):
    sym = _valid_symbol(symbol)
    indicators = get_indicator_payload(sym, limit=limit)
    if not indicators:
        raise HTTPException(status_code=404, detail=f"No cached history found for {sym}. Run sync first.")
    return {"symbol": sym, "count": len(indicators), "data": indicators}


@app.get("/api/stocks/{symbol}/models")
def stock_models(symbol: str):
    sym = _valid_symbol(symbol)
    runs = get_latest_runs_for_symbol(sym)
    baseline = _compute_naive_baseline(sym)
    return {
        "symbol": sym,
        "baseline": baseline,
        "runs": runs,
    }


@app.get("/api/runs")
def list_runs(limit: int = Query(default=40, ge=1, le=200), symbol: Optional[str] = None):
    if symbol:
        _valid_symbol(symbol)
    return {"runs": get_all_runs(limit=limit, symbol=symbol)}


@app.get("/api/features")
def list_features():
    return {"count": len(FEATURE_COLUMNS), "features": FEATURE_COLUMNS}


@app.get("/api/watchlist")
def read_watchlist():
    return {"watchlist": get_watchlist()}


@app.post("/api/watchlist/toggle")
def update_watchlist(req: WatchlistToggleRequest):
    sym = _valid_symbol(req.symbol)
    return toggle_watchlist(sym, note=req.note)


@app.post("/api/sync")
def sync_data(req: SyncRequest):
    try:
        if req.symbol:
            sym = _valid_symbol(req.symbol)
            count = sync_stock_data(sym, period=req.period)
            macro_counts = sync_macro_data(period=req.period)
            return {"synced": {sym: count}, "macro": macro_counts, "errors": {}}
        return sync_all_data(period=req.period)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Sync failed: {exc}")


@app.post("/api/train")
def train(req: TrainRequest):
    sym = _valid_symbol(req.symbol)
    if req.sync_first:
        try:
            sync_stock_data(sym, period=DEFAULT_HISTORY_PERIOD)
            sync_macro_data(period=DEFAULT_HISTORY_PERIOD)
        except Exception:
            pass

    results, errors = train_models_for_symbol(
        symbol=sym,
        models=req.models,
        test_ratio=req.test_ratio,
        forecast_days=req.forecast_days,
        lstm_epochs=req.lstm_epochs,
    )
    if not results and errors:
        raise HTTPException(status_code=500, detail=f"Training failed: {errors}")

    return {
        "symbol": sym,
        "trained": results,
        "errors": errors,
        "runs": get_latest_runs_for_symbol(sym),
    }


@app.get("/api/db-info")
def db_info():
    return {
        "stats": get_db_stats(),
        "tables": [
            {
                "name": "stocks",
                "purpose": "Metadata for Nifty 50 index and 10 constituent stocks across major Indian sectors.",
                "key": "symbol (PK)",
            },
            {
                "name": "ohlcv_data",
                "purpose": "Cached daily Open, High, Low, Close, and Volume history sourced from Yahoo Finance.",
                "key": "(symbol, date) Composite PK",
            },
            {
                "name": "macro_meta & macro_data",
                "purpose": "Global/Indian macro signals (India VIX, USD/INR, S&P 500, Gold, Crude Oil) aligned without lookahead leakage.",
                "key": "(macro_key, date) Composite PK",
            },
            {
                "name": "model_runs",
                "purpose": "Every training run with hyperparameters JSON, chronological split boundaries, RMSE, MAE, MAPE, R², and directional accuracy.",
                "key": "id (Auto Increment PK)",
            },
            {
                "name": "predictions",
                "purpose": "Out-of-sample test predictions (actual vs. predicted) and multi-day forward forecasts linked to each model run.",
                "key": "run_id (FK -> model_runs)",
            },
            {
                "name": "feature_importances",
                "purpose": "Top ranked technical and macro feature weights per trained model run.",
                "key": "run_id (FK -> model_runs)",
            },
            {
                "name": "watchlist",
                "purpose": "Persistent user-bookmarked stocks synced directly from the React UI.",
                "key": "symbol (PK / FK -> stocks)",
            },
        ],
    }
