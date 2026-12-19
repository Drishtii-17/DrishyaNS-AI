import os
import warnings
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBRegressor

from backend.config import DEFAULT_FORECAST_DAYS, SEQUENCE_LENGTH
from backend.db import save_model_run
from backend.features import build_feature_frame

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "3")
warnings.filterwarnings("ignore")

AVAILABLE_MODELS = ["ridge", "random_forest", "xgboost", "lstm"]


def _safe_float(val: Any) -> Optional[float]:
    if val is None:
        return None
    f = float(val)
    if np.isnan(f) or np.isinf(f):
        return None
    return round(f, 4)


def _compute_metrics(
    actual_prices: np.ndarray,
    pred_prices: np.ndarray,
    prev_closes: np.ndarray,
) -> Dict[str, Optional[float]]:
    rmse = float(np.sqrt(mean_squared_error(actual_prices, pred_prices)))
    mae = float(mean_absolute_error(actual_prices, pred_prices))
    non_zero = actual_prices != 0
    mape = float(np.mean(np.abs((actual_prices[non_zero] - pred_prices[non_zero]) / actual_prices[non_zero])) * 100.0)
    r2 = float(r2_score(actual_prices, pred_prices))

    actual_dir = np.sign(actual_prices - prev_closes)
    pred_dir = np.sign(pred_prices - prev_closes)
    dir_acc = float(np.mean(actual_dir == pred_dir) * 100.0)

    return {
        "rmse": _safe_float(rmse),
        "mae": _safe_float(mae),
        "mape": _safe_float(mape),
        "r2": _safe_float(r2),
        "directional_accuracy": _safe_float(dir_acc),
    }


def _next_business_days(last_date: pd.Timestamp, count: int) -> List[str]:
    dates = pd.bdate_range(start=last_date + pd.Timedelta(days=1), periods=count)
    return [d.strftime("%Y-%m-%d") for d in dates]


def _extract_feature_importances(model_key: str, fitted_model: Any, feature_cols: List[str]) -> List[Dict[str, Any]]:
    importances = None
    if model_key == "ridge":
        coefs = np.abs(fitted_model.named_steps["ridge"].coef_)
        total = np.sum(coefs) or 1.0
        importances = coefs / total
    elif model_key in {"random_forest", "xgboost"}:
        raw = fitted_model.feature_importances_
        total = np.sum(raw) or 1.0
        importances = raw / total

    if importances is None:
        return []
    pairs = [
        {"feature": f, "importance": round(float(v), 5)}
        for f, v in zip(feature_cols, importances)
    ]
    pairs.sort(key=lambda x: x["importance"], reverse=True)
    return pairs[:15]


def _recursive_tabular_forecast(
    fitted_model: Any,
    last_feature_row: np.ndarray,
    last_close: float,
    last_date: pd.Timestamp,
    feature_cols: List[str],
    days: int,
    damp_factor: float = 0.85,
) -> List[Dict[str, Any]]:
    """Multi-day forecast using iterative return prediction with gentle mean-reversion damping."""
    future_dates = _next_business_days(last_date, days)
    row = last_feature_row.copy().reshape(1, -1)
    idx_map = {c: i for i, c in enumerate(feature_cols)}
    price = last_close
    forecasts = []

    for step, fdate in enumerate(future_dates, start=1):
        pred_ret = float(fitted_model.predict(row)[0])
        # Clip extreme single-day predicted moves for stability & damp drift across horizon
        pred_ret = float(np.clip(pred_ret, -0.045, 0.045)) * (damp_factor ** (step - 1))
        price = price * (1.0 + pred_ret)
        forecasts.append(
            {
                "date": fdate,
                "predicted_close": round(float(price), 2),
                "horizon_day": step,
            }
        )
        # Update short-term return lags for next horizon step
        if "return_1d" in idx_map:
            row[0, idx_map["return_1d"]] = pred_ret
        if "return_2d" in idx_map:
            row[0, idx_map["return_2d"]] = (row[0, idx_map["return_2d"]] + pred_ret) * 0.5
        if "return_5d" in idx_map:
            row[0, idx_map["return_5d"]] = row[0, idx_map["return_5d"]] * 0.8 + pred_ret * 0.2
    return forecasts


def _train_tabular(
    symbol: str,
    model_key: str,
    df: pd.DataFrame,
    feature_cols: List[str],
    test_ratio: float = 0.2,
    forecast_days: int = DEFAULT_FORECAST_DAYS,
) -> Dict[str, Any]:
    labeled = df.dropna(subset=["target_return", "target_date", "target_close"]).reset_index(drop=True)
    split_idx = int(len(labeled) * (1.0 - test_ratio))

    train_df = labeled.iloc[:split_idx].copy()
    test_df = labeled.iloc[split_idx:].copy()

    X_train = train_df[feature_cols].to_numpy(dtype=np.float32)
    y_train = train_df["target_return"].to_numpy(dtype=np.float32)
    X_test = test_df[feature_cols].to_numpy(dtype=np.float32)

    if model_key == "ridge":
        model_name = "Ridge Regression"
        model_type = "Linear ML"
        hyperparams = {"alpha": 25.0, "scaler": "StandardScaler", "target": "next_day_return"}
        model = Pipeline([("scaler", StandardScaler()), ("ridge", Ridge(alpha=25.0))])
        notes = "L2-regularized linear model over standardized technical & macro features."
    elif model_key == "random_forest":
        model_name = "Random Forest"
        model_type = "Ensemble ML (Bagging)"
        hyperparams = {
            "n_estimators": 220,
            "max_depth": 8,
            "min_samples_leaf": 6,
            "random_state": 42,
            "target": "next_day_return",
        }
        model = RandomForestRegressor(
            n_estimators=220,
            max_depth=8,
            min_samples_leaf=6,
            random_state=42,
            n_jobs=-1,
        )
        notes = "Bagged decision tree ensemble capturing non-linear indicator interactions."
    elif model_key == "xgboost":
        model_name = "XGBoost"
        model_type = "Ensemble ML (Boosting)"
        hyperparams = {
            "n_estimators": 240,
            "max_depth": 4,
            "learning_rate": 0.035,
            "subsample": 0.8,
            "colsample_bytree": 0.75,
            "reg_lambda": 3.0,
            "random_state": 42,
            "target": "next_day_return",
        }
        model = XGBRegressor(
            n_estimators=240,
            max_depth=4,
            learning_rate=0.035,
            subsample=0.8,
            colsample_bytree=0.75,
            reg_lambda=3.0,
            random_state=42,
            objective="reg:squarederror",
            verbosity=0,
            n_jobs=-1,
        )
        notes = "Gradient-boosted trees with L2 regularization tuned for noisy financial returns."
    else:
        raise ValueError(f"Unsupported tabular model: {model_key}")

    model.fit(X_train, y_train)
    pred_returns = np.clip(model.predict(X_test), -0.08, 0.08)

    prev_closes = test_df["close"].to_numpy(dtype=np.float64)
    actual_prices = test_df["target_close"].to_numpy(dtype=np.float64)
    pred_prices = prev_closes * (1.0 + pred_returns)

    metrics = _compute_metrics(actual_prices, pred_prices, prev_closes)

    test_predictions = []
    for d, act, pred in zip(test_df["target_date"], actual_prices, pred_prices):
        test_predictions.append(
            {
                "date": pd.to_datetime(d).strftime("%Y-%m-%d"),
                "actual_close": round(float(act), 2),
                "predicted_close": round(float(pred), 2),
            }
        )

    # Re-fit on full labeled data for freshest forward forecast
    X_full = labeled[feature_cols].to_numpy(dtype=np.float32)
    y_full = labeled["target_return"].to_numpy(dtype=np.float32)
    model.fit(X_full, y_full)

    latest_row = df.iloc[-1]
    future_forecasts = _recursive_tabular_forecast(
        fitted_model=model,
        last_feature_row=latest_row[feature_cols].to_numpy(dtype=np.float32),
        last_close=float(latest_row["close"]),
        last_date=pd.to_datetime(latest_row["date"]),
        feature_cols=feature_cols,
        days=forecast_days,
    )

    feature_imps = _extract_feature_importances(model_key, model, feature_cols)

    run_id = save_model_run(
        symbol=symbol,
        model_name=model_name,
        model_type=model_type,
        target_type="next_day_return",
        train_rows=len(train_df),
        test_rows=len(test_df),
        train_start=pd.to_datetime(train_df["date"].iloc[0]).strftime("%Y-%m-%d"),
        train_end=pd.to_datetime(train_df["date"].iloc[-1]).strftime("%Y-%m-%d"),
        test_start=pd.to_datetime(test_df["target_date"].iloc[0]).strftime("%Y-%m-%d"),
        test_end=pd.to_datetime(test_df["target_date"].iloc[-1]).strftime("%Y-%m-%d"),
        metrics=metrics,
        hyperparams=hyperparams,
        test_predictions=test_predictions,
        future_forecasts=future_forecasts,
        feature_importances=feature_imps,
        notes=notes,
    )
    return {"run_id": run_id, "model_name": model_name, "metrics": metrics}


def _train_lstm(
    symbol: str,
    df: pd.DataFrame,
    feature_cols: List[str],
    test_ratio: float = 0.2,
    forecast_days: int = DEFAULT_FORECAST_DAYS,
    seq_len: int = SEQUENCE_LENGTH,
    epochs: int = 16,
) -> Dict[str, Any]:
    import tensorflow as tf
    from tensorflow.keras import Sequential
    from tensorflow.keras.callbacks import EarlyStopping
    from tensorflow.keras.layers import LSTM, Dense, Dropout, Input

    tf.keras.utils.set_random_seed(42)

    labeled = df.dropna(subset=["target_return", "target_date", "target_close"]).reset_index(drop=True)
    split_idx = int(len(labeled) * (1.0 - test_ratio))

    # Fit scaler strictly on training split (no data leakage!)
    scaler = StandardScaler()
    raw_features = labeled[feature_cols].to_numpy(dtype=np.float32)
    scaler.fit(raw_features[:split_idx])
    scaled_features = scaler.transform(raw_features).astype(np.float32)
    targets = labeled["target_return"].to_numpy(dtype=np.float32)

    X_seq, y_seq, end_indices = [], [], []
    for i in range(seq_len - 1, len(labeled)):
        X_seq.append(scaled_features[i - seq_len + 1 : i + 1])
        y_seq.append(targets[i])
        end_indices.append(i)

    X_seq = np.array(X_seq, dtype=np.float32)
    y_seq = np.array(y_seq, dtype=np.float32)
    end_indices = np.array(end_indices)

    train_mask = end_indices < split_idx
    test_mask = end_indices >= split_idx

    X_train, y_train = X_seq[train_mask], y_seq[train_mask]
    X_test = X_seq[test_mask]
    test_rows_df = labeled.iloc[end_indices[test_mask]].reset_index(drop=True)
    train_rows_df = labeled.iloc[end_indices[train_mask]].reset_index(drop=True)

    model = Sequential(
        [
            Input(shape=(seq_len, len(feature_cols))),
            LSTM(48, return_sequences=True),
            Dropout(0.2),
            LSTM(24),
            Dropout(0.15),
            Dense(16, activation="relu"),
            Dense(1),
        ]
    )
    model.compile(optimizer=tf.keras.optimizers.Adam(learning_rate=0.0012), loss="huber")

    early_stop = EarlyStopping(monitor="val_loss", patience=4, restore_best_weights=True)
    model.fit(
        X_train,
        y_train,
        epochs=epochs,
        batch_size=32,
        validation_split=0.15,
        verbose=0,
        callbacks=[early_stop],
        shuffle=False,
    )

    pred_returns = np.clip(model.predict(X_test, verbose=0).flatten(), -0.08, 0.08)
    prev_closes = test_rows_df["close"].to_numpy(dtype=np.float64)
    actual_prices = test_rows_df["target_close"].to_numpy(dtype=np.float64)
    pred_prices = prev_closes * (1.0 + pred_returns)

    metrics = _compute_metrics(actual_prices, pred_prices, prev_closes)

    test_predictions = []
    for d, act, pred in zip(test_rows_df["target_date"], actual_prices, pred_prices):
        test_predictions.append(
            {
                "date": pd.to_datetime(d).strftime("%Y-%m-%d"),
                "actual_close": round(float(act), 2),
                "predicted_close": round(float(pred), 2),
            }
        )

    # Multi-day recursive sequence forecast using the most recent seq_len trading days
    latest_scaled = scaler.transform(df[feature_cols].tail(seq_len).to_numpy(dtype=np.float32))
    seq_buf = latest_scaled.copy()
    last_close = float(df["close"].iloc[-1])
    last_date = pd.to_datetime(df["date"].iloc[-1])
    future_dates = _next_business_days(last_date, forecast_days)

    price = last_close
    future_forecasts = []
    idx_ret = feature_cols.index("return_1d") if "return_1d" in feature_cols else 0
    for step, fdate in enumerate(future_dates, start=1):
        pred_ret = float(model.predict(seq_buf.reshape(1, seq_len, -1), verbose=0)[0, 0])
        pred_ret = float(np.clip(pred_ret, -0.045, 0.045)) * (0.85 ** (step - 1))
        price = price * (1.0 + pred_ret)
        future_forecasts.append(
            {
                "date": fdate,
                "predicted_close": round(float(price), 2),
                "horizon_day": step,
            }
        )
        next_step = seq_buf[-1].copy()
        next_step[idx_ret] = (pred_ret - scaler.mean_[idx_ret]) / (scaler.scale_[idx_ret] or 1.0)
        seq_buf = np.vstack([seq_buf[1:], next_step])

    # Lightweight gradient-free sensitivity estimate for LSTM feature visibility
    baseline_pred = model.predict(X_test[-min(60, len(X_test)) :], verbose=0).flatten()
    rng = np.random.default_rng(42)
    sample_X = X_test[-min(60, len(X_test)) :].copy()
    imp_list = []
    for f_idx, fname in enumerate(feature_cols):
        perm = sample_X.copy()
        perm[:, :, f_idx] = rng.permutation(perm[:, :, f_idx], axis=0)
        p_pred = model.predict(perm, verbose=0).flatten()
        score = float(np.mean(np.abs(p_pred - baseline_pred)))
        imp_list.append((fname, score))
    total_score = sum(s for _, s in imp_list) or 1.0
    feature_imps = sorted(
        [{"feature": f, "importance": round(s / total_score, 5)} for f, s in imp_list],
        key=lambda x: x["importance"],
        reverse=True,
    )[:15]

    hyperparams = {
        "sequence_length": seq_len,
        "layers": "LSTM(48) -> Dropout(0.2) -> LSTM(24) -> Dropout(0.15) -> Dense(16) -> Dense(1)",
        "loss": "huber",
        "optimizer": "Adam(lr=0.0012)",
        "epochs_max": epochs,
        "batch_size": 32,
        "target": "next_day_return",
    }

    run_id = save_model_run(
        symbol=symbol,
        model_name="LSTM Neural Network",
        model_type="Deep Learning (RNN)",
        target_type="next_day_return",
        train_rows=len(train_rows_df),
        test_rows=len(test_rows_df),
        train_start=pd.to_datetime(train_rows_df["date"].iloc[0]).strftime("%Y-%m-%d"),
        train_end=pd.to_datetime(train_rows_df["date"].iloc[-1]).strftime("%Y-%m-%d"),
        test_start=pd.to_datetime(test_rows_df["target_date"].iloc[0]).strftime("%Y-%m-%d"),
        test_end=pd.to_datetime(test_rows_df["target_date"].iloc[-1]).strftime("%Y-%m-%d"),
        metrics=metrics,
        hyperparams=hyperparams,
        test_predictions=test_predictions,
        future_forecasts=future_forecasts,
        feature_importances=feature_imps,
        notes="Stacked LSTM reading 30-day multi-feature sequences to learn temporal market patterns.",
    )
    return {"run_id": run_id, "model_name": "LSTM Neural Network", "metrics": metrics}


def train_models_for_symbol(
    symbol: str,
    models: Optional[List[str]] = None,
    test_ratio: float = 0.2,
    forecast_days: int = DEFAULT_FORECAST_DAYS,
    lstm_epochs: int = 16,
) -> Tuple[List[Dict[str, Any]], Dict[str, str]]:
    selected = [m.lower() for m in (models or AVAILABLE_MODELS)]
    df, feature_cols = build_feature_frame(symbol)

    results: List[Dict[str, Any]] = []
    errors: Dict[str, str] = {}

    for key in selected:
        try:
            if key in {"ridge", "random_forest", "xgboost"}:
                res = _train_tabular(
                    symbol=symbol,
                    model_key=key,
                    df=df,
                    feature_cols=feature_cols,
                    test_ratio=test_ratio,
                    forecast_days=forecast_days,
                )
                results.append(res)
            elif key == "lstm":
                res = _train_lstm(
                    symbol=symbol,
                    df=df,
                    feature_cols=feature_cols,
                    test_ratio=test_ratio,
                    forecast_days=forecast_days,
                    epochs=lstm_epochs,
                )
                results.append(res)
            else:
                errors[key] = f"Unknown model key '{key}'."
        except Exception as exc:
            errors[key] = str(exc)

    return results, errors
