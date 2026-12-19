from typing import Dict, List, Tuple

import numpy as np
import pandas as pd

from backend.db import get_macro_series, get_ohlcv

FEATURE_COLUMNS: List[str] = [
    "return_1d",
    "return_2d",
    "return_3d",
    "return_5d",
    "return_10d",
    "hl_spread_pct",
    "oc_spread_pct",
    "close_vs_sma5",
    "close_vs_sma10",
    "close_vs_sma20",
    "close_vs_sma50",
    "close_vs_ema12",
    "close_vs_ema26",
    "rsi_14",
    "macd",
    "macd_signal",
    "macd_hist",
    "bb_position",
    "bb_width",
    "volatility_10",
    "volatility_20",
    "atr_pct_14",
    "volume_ratio_20",
    "india_vix_level",
    "india_vix_chg",
    "usd_inr_chg",
    "sp500_chg",
    "gold_chg",
    "crude_oil_chg",
    "day_of_week",
    "month_sin",
    "month_cos",
]


def _compute_rsi(series: pd.Series, window: int = 14) -> pd.Series:
    delta = series.diff()
    gain = delta.clip(lower=0.0)
    loss = (-delta).clip(lower=0.0)
    avg_gain = gain.ewm(alpha=1.0 / window, min_periods=window, adjust=False).mean()
    avg_loss = loss.ewm(alpha=1.0 / window, min_periods=window, adjust=False).mean()
    rs = avg_gain / avg_loss.replace(0, np.nan)
    rsi = 100.0 - (100.0 / (1.0 + rs))
    return rsi.fillna(50.0)


def compute_indicators(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()
    out["date"] = pd.to_datetime(out["date"])
    out = out.sort_values("date").reset_index(drop=True)

    close = out["close"].astype(float)
    high = out["high"].astype(float)
    low = out["low"].astype(float)
    open_ = out["open"].astype(float)
    vol = out["volume"].astype(float).fillna(0.0)

    # Returns (stationary!)
    out["return_1d"] = close.pct_change(1)
    out["return_2d"] = close.pct_change(2)
    out["return_3d"] = close.pct_change(3)
    out["return_5d"] = close.pct_change(5)
    out["return_10d"] = close.pct_change(10)

    # Intraday geometry
    out["hl_spread_pct"] = (high - low) / close.replace(0, np.nan)
    out["oc_spread_pct"] = (close - open_) / open_.replace(0, np.nan)

    # Moving averages
    out["sma_5"] = close.rolling(5).mean()
    out["sma_10"] = close.rolling(10).mean()
    out["sma_20"] = close.rolling(20).mean()
    out["sma_50"] = close.rolling(50).mean()
    out["ema_12"] = close.ewm(span=12, adjust=False).mean()
    out["ema_26"] = close.ewm(span=26, adjust=False).mean()

    out["close_vs_sma5"] = (close / out["sma_5"]) - 1.0
    out["close_vs_sma10"] = (close / out["sma_10"]) - 1.0
    out["close_vs_sma20"] = (close / out["sma_20"]) - 1.0
    out["close_vs_sma50"] = (close / out["sma_50"]) - 1.0
    out["close_vs_ema12"] = (close / out["ema_12"]) - 1.0
    out["close_vs_ema26"] = (close / out["ema_26"]) - 1.0

    # RSI
    out["rsi_14"] = _compute_rsi(close, 14)

    # MACD (normalized relative to close price for scale invariance)
    macd_raw = out["ema_12"] - out["ema_26"]
    macd_signal_raw = macd_raw.ewm(span=9, adjust=False).mean()
    out["macd_raw"] = macd_raw
    out["macd_signal_raw"] = macd_signal_raw
    out["macd_hist_raw"] = macd_raw - macd_signal_raw

    out["macd"] = macd_raw / close.replace(0, np.nan)
    out["macd_signal"] = macd_signal_raw / close.replace(0, np.nan)
    out["macd_hist"] = out["macd_hist_raw"] / close.replace(0, np.nan)

    # Bollinger Bands (20-day, 2 std)
    bb_std = close.rolling(20).std()
    out["bb_upper"] = out["sma_20"] + (2.0 * bb_std)
    out["bb_lower"] = out["sma_20"] - (2.0 * bb_std)
    bb_range = (out["bb_upper"] - out["bb_lower"]).replace(0, np.nan)
    out["bb_position"] = (close - out["bb_lower"]) / bb_range
    out["bb_width"] = bb_range / out["sma_20"].replace(0, np.nan)

    # Volatility & ATR
    out["volatility_10"] = out["return_1d"].rolling(10).std()
    out["volatility_20"] = out["return_1d"].rolling(20).std()
    prev_close = close.shift(1)
    tr = pd.concat(
        [
            high - low,
            (high - prev_close).abs(),
            (low - prev_close).abs(),
        ],
        axis=1,
    ).max(axis=1)
    out["atr_14"] = tr.rolling(14).mean()
    out["atr_pct_14"] = out["atr_14"] / close.replace(0, np.nan)

    # Volume ratio (for ^NSEI index Yahoo occasionally has 0 volume; safely handle)
    vol_ma = vol.rolling(20).mean().replace(0, np.nan)
    out["volume_ratio_20"] = (vol / vol_ma).replace([np.inf, -np.inf], np.nan).fillna(1.0)

    # Calendar cyclical encodings
    out["day_of_week"] = out["date"].dt.dayofweek / 4.0
    month = out["date"].dt.month
    out["month_sin"] = np.sin(2 * np.pi * month / 12.0)
    out["month_cos"] = np.cos(2 * np.pi * month / 12.0)

    return out


def merge_macro_features(df: pd.DataFrame, macro_dict: Dict[str, List[Dict]]) -> pd.DataFrame:
    out = df.copy()
    macro_keys = ["india_vix", "usd_inr", "sp500", "gold", "crude_oil"]
    for key in macro_keys:
        records = macro_dict.get(key, [])
        if records:
            mdf = pd.DataFrame(records)
            mdf["date"] = pd.to_datetime(mdf["date"])
            mdf = mdf.sort_values("date").drop_duplicates(subset=["date"], keep="last")
            mdf = mdf.rename(columns={"close": f"{key}_raw"})
            out = pd.merge(out, mdf[["date", f"{key}_raw"]], on="date", how="left")
            # Forward fill only (strictly past values, NO backward fill to prevent lookahead leakage)
            out[f"{key}_raw"] = out[f"{key}_raw"].ffill()
            # Lagged by 1 session for global markets to avoid US/Indian timezone leakage
            if key in {"sp500", "gold", "crude_oil"}:
                series = out[f"{key}_raw"].shift(1)
            else:
                series = out[f"{key}_raw"]
            out[f"{key}_chg"] = series.pct_change(1).replace([np.inf, -np.inf], np.nan).fillna(0.0)
            if key == "india_vix":
                out["india_vix_level"] = (series / 20.0).fillna(0.8)
        else:
            out[f"{key}_chg"] = 0.0
            if key == "india_vix":
                out["india_vix_level"] = 0.8
    return out


def build_feature_frame(symbol: str) -> Tuple[pd.DataFrame, List[str]]:
    raw_rows = get_ohlcv(symbol)
    if not raw_rows or len(raw_rows) < 120:
        raise ValueError(f"Not enough historical data for {symbol} (need at least 120 trading days).")
    df = pd.DataFrame(raw_rows)
    df = compute_indicators(df)
    macro_dict = get_macro_series()
    df = merge_macro_features(df, macro_dict)

    # Next-day target return (strictly shifted backward onto current feature row)
    df["target_return"] = (df["close"].shift(-1) / df["close"]) - 1.0
    df["target_date"] = df["date"].shift(-1)
    df["target_close"] = df["close"].shift(-1)

    for col in FEATURE_COLUMNS:
        if col not in df.columns:
            df[col] = 0.0
        df[col] = df[col].replace([np.inf, -np.inf], np.nan)

    # Drop warm-up rows where rolling indicators are NaN
    clean = df.dropna(subset=["sma_50", "volatility_20", "atr_pct_14", "bb_position"]).copy()
    clean[FEATURE_COLUMNS] = clean[FEATURE_COLUMNS].ffill().fillna(0.0)
    return clean.reset_index(drop=True), FEATURE_COLUMNS


def get_indicator_payload(symbol: str, limit: int = 250) -> List[Dict]:
    raw_rows = get_ohlcv(symbol)
    if not raw_rows:
        return []
    df = pd.DataFrame(raw_rows)
    df = compute_indicators(df)
    macro_dict = get_macro_series()
    df = merge_macro_features(df, macro_dict)
    df = df.tail(limit).reset_index(drop=True)

    def safe(v):
        if v is None or (isinstance(v, float) and (np.isnan(v) or np.isinf(v))):
            return None
        return round(float(v), 4)

    records = []
    for _, row in df.iterrows():
        records.append(
            {
                "date": row["date"].strftime("%Y-%m-%d"),
                "open": safe(row["open"]),
                "high": safe(row["high"]),
                "low": safe(row["low"]),
                "close": safe(row["close"]),
                "volume": safe(row["volume"]),
                "sma_20": safe(row["sma_20"]),
                "sma_50": safe(row["sma_50"]),
                "ema_12": safe(row["ema_12"]),
                "bb_upper": safe(row["bb_upper"]),
                "bb_lower": safe(row["bb_lower"]),
                "rsi_14": safe(row["rsi_14"]),
                "macd": safe(row["macd_raw"]),
                "macd_signal": safe(row["macd_signal_raw"]),
                "macd_hist": safe(row["macd_hist_raw"]),
                "volatility_20": safe(row["volatility_20"] * 100.0 if pd.notna(row["volatility_20"]) else None),
                "india_vix": safe(row["india_vix_raw"]) if "india_vix_raw" in row else None,
            }
        )
    return records
