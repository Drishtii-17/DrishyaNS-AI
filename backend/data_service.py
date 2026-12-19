from typing import Any, Dict, List, Optional

import pandas as pd
import yfinance as yf

from backend.config import DEFAULT_HISTORY_PERIOD, MACRO_SYMBOLS, TRACKED_STOCKS
from backend.db import upsert_macro, upsert_ohlcv


def _to_float(value: Any, fallback: Optional[float] = None) -> Optional[float]:
    if value is None:
        return fallback
    try:
        if pd.isna(value):
            return fallback
        return float(value)
    except (TypeError, ValueError):
        return fallback


def _flatten_yf_df(df: Optional[pd.DataFrame]) -> pd.DataFrame:
    if df is None or df.empty:
        return pd.DataFrame()
    out = df.copy()
    if isinstance(out.columns, pd.MultiIndex):
        out.columns = pd.Index(
            [col[0] if isinstance(col, tuple) else col for col in out.columns]
        )
    out = out.reset_index()
    col_names = [str(c) for c in out.columns]
    date_col = (
        "Date"
        if "Date" in col_names
        else ("Datetime" if "Datetime" in col_names else col_names[0])
    )
    out = out.rename(columns={date_col: "date"})
    out["date"] = pd.to_datetime(out["date"]).dt.strftime("%Y-%m-%d")
    if "Close" not in out.columns:
        return pd.DataFrame()
    out = out.dropna(subset=["Close"])
    out = out.drop_duplicates(subset=["date"], keep="last")
    return out


def sync_stock_data(symbol: str, period: str = DEFAULT_HISTORY_PERIOD) -> int:
    ticker = yf.Ticker(symbol)
    raw = ticker.history(period=period, interval="1d", auto_adjust=False)
    df = _flatten_yf_df(raw)
    if df.empty:
        return 0

    rows: List[Dict[str, Any]] = []
    for rec in df.to_dict(orient="records"):
        close_v = _to_float(rec.get("Close"))
        if close_v is None:
            continue
        rows.append(
            {
                "symbol": symbol,
                "date": str(rec.get("date", "")),
                "open": _to_float(rec.get("Open"), close_v),
                "high": _to_float(rec.get("High"), close_v),
                "low": _to_float(rec.get("Low"), close_v),
                "close": close_v,
                "volume": _to_float(rec.get("Volume"), 0.0),
            }
        )
    return upsert_ohlcv(symbol, rows)


def sync_macro_data(period: str = DEFAULT_HISTORY_PERIOD) -> Dict[str, int]:
    counts: Dict[str, int] = {}
    for item in MACRO_SYMBOLS:
        try:
            ticker = yf.Ticker(item["symbol"])
            raw = ticker.history(period=period, interval="1d", auto_adjust=False)
            df = _flatten_yf_df(raw)
            if df.empty:
                counts[item["key"]] = 0
                continue
            rows: List[Dict[str, Any]] = []
            for rec in df.to_dict(orient="records"):
                close_v = _to_float(rec.get("Close"))
                if close_v is None:
                    continue
                rows.append(
                    {
                        "macro_key": item["key"],
                        "date": str(rec.get("date", "")),
                        "close": close_v,
                    }
                )
            counts[item["key"]] = upsert_macro(item["key"], rows)
        except Exception:
            counts[item["key"]] = 0
    return counts


def sync_all_data(period: str = DEFAULT_HISTORY_PERIOD) -> Dict[str, Any]:
    stock_counts: Dict[str, int] = {}
    errors: Dict[str, str] = {}
    for stock in TRACKED_STOCKS:
        sym: str = str(stock["symbol"])
        try:
            stock_counts[sym] = sync_stock_data(sym, period=period)
        except Exception as exc:
            stock_counts[sym] = 0
            errors[sym] = str(exc)

    macro_counts = sync_macro_data(period=period)
    return {"stocks": stock_counts, "macro": macro_counts, "errors": errors}
