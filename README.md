# DrishyaNS/AI — Nifty 50 Prediction & Model Lab

An end-to-end academic AI/ML project for exploring next-day Nifty 50 and selected Indian equity movements. DrishyaNS/AI brings together market-data ingestion, quantitative feature engineering, classical machine learning, an LSTM sequence model, local experiment storage, and an interactive React dashboard.

> **Academic-use disclaimer:** This project is intended for education, experimentation, and college demonstration. It is not investment research, a trading system, or financial advice. Model outputs are uncertain and must not be used as the sole basis for real-money decisions.

## Screenshots

### 01 — Dashboard UI

![DrishyaNS/AI dashboard interface](assets/01.png)

### 02 — Prediction chart

![DrishyaNS/AI prediction chart](assets/02.png)

### 03 — Model Lab / comparison board

![DrishyaNS/AI model comparison board](assets/03.png)

## Project highlights

- **Free data source:** historical market data fetched through `yfinance`; no paid market-data API keys are required.
- **11 tracked instruments:** the Nifty 50 index and 10 constituent stocks across major Indian sectors.
- **32 engineered features:** technical, return-based, volatility, macroeconomic, and calendar features.
- **Four predictive models:** Ridge Regression, Random Forest, XGBoost, and an LSTM neural network.
- **Leakage-aware evaluation:** chronological train/test split, train-only feature scaling, and lagged global-market signals.
- **Naive baseline:** model results are compared with a persistence forecast in which tomorrow's close equals today's close.
- **Local persistence:** SQLite stores market data, model runs, predictions, feature importances, and the watchlist.
- **Interactive dashboard:** inspect indicators, compare actual and predicted values, view forecasts, and retrain models.

## Why predict returns instead of raw prices?

Equity indices are non-stationary and tend to move across changing price levels over time. A model trained directly on raw prices can appear to perform well simply by following the existing price level; tree-based models also cannot naturally extrapolate beyond the price ranges represented in their training data.

DrishyaNS/AI therefore models the next-session percentage return:

\[
 r_{t+1} = \frac{Close_{t+1}}{Close_t} - 1
\]

The predicted close is reconstructed as:

\[
 \widehat{Close}_{t+1} = Close_t(1 + \widehat{r}_{t+1})
\]

This makes the target more suitable for return modelling, although it does **not** make financial returns perfectly stationary or reliably predictable.

## Leakage prevention and evaluation design

1. **Chronological split:** the oldest 80% of observations are used for training and the newest 20% for testing. Rows are not randomly shuffled.
2. **Train-only scaling:** `StandardScaler` is fitted on the training data only, then applied to the test data.
3. **Lagged global signals:** global and macro feeds such as the S&P 500, gold, and crude oil are lagged by one trading session and forward-filled only, reducing the risk of using information that would not yet have been available.
4. **Persistence baseline:** every model is compared with a naive forecast of no next-day price change.
5. **Out-of-sample records:** test predictions and evaluation metrics are stored with their corresponding model run.

These safeguards reduce common forms of look-ahead leakage. They do not eliminate all possible data-quality, survivorship, timing, or modelling risks.

## System architecture

```text
Yahoo Finance (yfinance)
        |
        v
Market-data ingestion and alignment
        |
        v
SQLite cache (OHLCV + macro data)
        |
        v
Feature engineering (32 features)
        |
        +-------------------------------+
        |               |               |
        v               v               v
   Ridge          Random Forest      XGBoost
        \               |              /
         \              |             /
          +---------- LSTM -----------+
                       |
                       v
              Evaluation + forecasts
                       |
                       v
                FastAPI REST API
                       |
                       v
          React + Vite + Tailwind UI
              (Recharts visualisations)
```

### Technology stack

| Layer | Technologies |
|---|---|
| Market data | Python, `yfinance` |
| Data processing | Pandas, NumPy, scikit-learn |
| Machine learning | Ridge Regression, Random Forest, XGBoost |
| Deep learning | TensorFlow / Keras LSTM |
| Backend | FastAPI, Uvicorn |
| Database | SQLite (WAL mode) |
| Frontend | React, Vite, Tailwind CSS, Recharts |
| Notebook | Jupyter Notebook |

The project is built with free and open-source tooling and does not require paid API keys for its stated data workflow. Availability and historical coverage of third-party data feeds may change.

## Models

### 1. Ridge Regression — linear model

A linear model trained on the 32 standardised features with L2 regularisation. It provides a fast, relatively interpretable baseline and helps control the effect of correlated indicators.

### 2. Random Forest — bagging ensemble

An ensemble of 220 decision trees trained on sampled data and features. Their predictions are averaged to model non-linear relationships in tabular market features.

### 3. XGBoost — gradient-boosted trees

Trees are added sequentially to correct errors made by earlier trees. Regularisation and subsampling help manage model complexity; feature-importance estimates can support further analysis.

### 4. LSTM — recurrent neural network

The LSTM receives a rolling 30-session sequence of multi-feature observations. Its memory and gating mechanisms are designed to learn temporal patterns. It is trained using Huber loss.

## Feature matrix

The feature engine creates 32 input features:

| Group | Features |
|---|---|
| Returns | `return_1d`, `return_2d`, `return_3d`, `return_5d`, `return_10d` |
| Price ranges | `hl_spread_pct`, `oc_spread_pct` |
| Moving-average relationships | `close_vs_sma5`, `close_vs_sma10`, `close_vs_sma20`, `close_vs_sma50`, `close_vs_ema12`, `close_vs_ema26` |
| Momentum | `rsi_14`, `macd`, `macd_signal`, `macd_hist` |
| Bollinger Bands | `bb_position`, `bb_width` |
| Volatility and range | `volatility_10`, `volatility_20`, `atr_pct_14` |
| Volume | `volume_ratio_20` |
| Indian and global macro | `india_vix_level`, `india_vix_chg`, `usd_inr_chg`, `sp500_chg`, `gold_chg`, `crude_oil_chg` |
| Calendar | `day_of_week`, `month_sin`, `month_cos` |

## Database

The local database is `nifty50_ai.sqlite3` (approximately 2.6 MB in the documented snapshot). It contains the following tables:

| Table | Purpose |
|---|---|
| `stocks` | Metadata for the Nifty 50 index and tracked constituent stocks. |
| `ohlcv_data` | Cached daily Open, High, Low, Close, and Volume data, keyed by symbol and date. |
| `macro_meta` / `macro_data` | Metadata and dated macroeconomic / global-market signals. |
| `model_runs` | Training configuration, split boundaries, and evaluation metrics for each run. |
| `predictions` | Actual and predicted out-of-sample values and forward forecasts linked to a model run. |
| `feature_importances` | Stored feature-importance values for supported model runs. |
| `watchlist` | User-bookmarked symbols persisted from the dashboard. |

Documented database snapshot: 13,595 OHLCV rows, 6,300 macro rows, and 20 model runs. These are snapshot counts and will change as data is refreshed and experiments are run.

## Model evaluation snapshot

The following figures are from the project's documented live SQLite snapshot, using an approximately 80/20 chronological split (about 948 training and 238 testing observations). The target is next-day percentage return, with predictions reconstructed to price levels for reporting.

### Nifty 50 index (`^NSEI`)

| Model | RMSE | MAE | MAPE | R² | Direction accuracy |
|---|---:|---:|---:|---:|---:|
| Naive baseline | **224.01** | **169.40** | **0.701%** | **0.956** | 50.0% |
| Ridge Regression | 227.79 | 171.29 | 0.710% | 0.951 | **53.2%** |
| Random Forest | 229.93 | 170.39 | 0.706% | 0.950 | 48.9% |
| XGBoost | 238.47 | 175.01 | 0.725% | 0.946 | 49.4% |
| LSTM | 261.00 | 203.20 | 0.837% | 0.936 | 47.7% |

### Reliance Industries (`RELIANCE.NS`)

| Model | RMSE | MAE | MAPE | R² | Direction accuracy |
|---|---:|---:|---:|---:|---:|
| Naive baseline | **20.43** | **14.55** | **1.088%** | **0.949** | 50.0% |
| Ridge Regression | 20.88 | 15.00 | 1.127% | 0.932 | 47.5% |
| Random Forest | 21.01 | 15.05 | 1.131% | 0.931 | 50.8% |
| XGBoost | 21.48 | 15.50 | 1.165% | 0.928 | 46.6% |
| LSTM | 21.59 | 15.10 | 1.132% | 0.928 | **52.9%** |

### TCS (`TCS.NS`)

| Model | RMSE | MAE | MAPE | R² | Direction accuracy |
|---|---:|---:|---:|---:|---:|
| Naive baseline | **49.35** | **35.74** | **1.449%** | **0.979** | 50.0% |
| Ridge Regression | 50.86 | 36.69 | 1.496% | 0.973 | 50.0% |
| Random Forest | 51.04 | 37.09 | 1.515% | 0.973 | 48.7% |
| XGBoost | 51.10 | 37.41 | 1.526% | 0.973 | 49.2% |
| LSTM | 51.39 | 37.59 | 1.540% | 0.972 | **52.9%** |

### HDFC Bank (`HDFCBANK.NS`)

| Model | RMSE | MAE | MAPE | R² | Direction accuracy |
|---|---:|---:|---:|---:|---:|
| Naive baseline | **12.11** | **9.08** | **1.143%** | **0.980** | 50.0% |
| Random Forest | 12.47 | 9.59 | 1.209% | 0.974 | 42.9% |
| XGBoost | 12.56 | 9.62 | 1.213% | 0.974 | 46.6% |
| Ridge Regression | 12.64 | 9.69 | 1.218% | 0.974 | 47.1% |
| LSTM | 13.77 | 10.54 | 1.318% | 0.969 | 49.6% |

**How to interpret this snapshot:** the persistence baseline has the lowest price-level error for the four instruments shown. Ridge has the highest reported Nifty 50 directional accuracy at 53.2%; the LSTM reports 52.9% for Reliance and TCS. These are modest results, not evidence of a dependable trading edge. The high R² values largely reflect the persistence of price levels and should not be interpreted as equivalent to high directional accuracy.

### Metric guide

- **RMSE:** root mean squared error; penalises larger misses more heavily. Lower is better.
- **MAE:** mean absolute error in index points or currency units. Lower is better.
- **MAPE:** mean absolute percentage error. Lower is better, but it can be problematic when actual values approach zero.
- **R²:** proportion of price-level variance explained relative to a mean predictor. It should be read alongside the naive baseline and directional accuracy.
- **Directional accuracy:** percentage of test sessions where the predicted up/down direction matches the actual direction. A result near 50% indicates little directional separation from chance in a simple binary comparison.

## Running locally

### Requirements

- Python 3.10+ recommended
- Node.js and npm
- Git

Install the Python dependencies from the repository's dependency file if one is provided. If the project does not include a dependency file, install the packages used by the backend and modelling code (`fastapi`, `uvicorn`, `yfinance`, `pandas`, `numpy`, `scikit-learn`, `xgboost`, and `tensorflow`) in a virtual environment.

### Option A — Windows quick start

Double-click `start.bat`, or run the PowerShell script:

```powershell
.\start.ps1
```

### Option B — start the backend and frontend manually

**Terminal 1 — FastAPI backend** (from the repository root):

```bash
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```

**Terminal 2 — React frontend:**

```bash
cd frontend
npm install
npm run dev
```

Open the application at:

- Web dashboard: <http://127.0.0.1:5173>
- FastAPI interactive docs: <http://127.0.0.1:8000/docs>

Optional data refresh and database seeding:

```bash
python backend/seed.py
```

Jupyter walkthrough:

```text
notebooks/nifty50_walkthrough.ipynb
```

## Using the web app

- **Home:** view the project overview, Nifty 50 snapshot, and macro signals.
- **Dashboard:** select from the 11 tracked instruments; toggle SMA 20/50, Bollinger Bands, RSI, and MACD; inspect actual-versus-predicted values and the five-day forecast; add symbols to the SQLite watchlist; sync data or train/retrain models.
- **Model Lab:** adjust the test split, forecast horizon, and LSTM epochs; compare the four models with the naive baseline; inspect residual errors and saved experiment history.
- **About:** review the methodology, leakage controls, feature list, model descriptions, and database structure.

## Repository layout

```text
.
├── assets/
│   ├── 01.png                 # Dashboard UI screenshot
│   ├── 02.png                 # Prediction chart screenshot
│   └── 03.png                 # Model Lab / comparison board screenshot
├── backend/                   # FastAPI API, data pipeline and model code
├── frontend/                  # React + Vite application
├── notebooks/
│   └── nifty50_walkthrough.ipynb
├── start.bat                  # Windows quick-start launcher
├── start.ps1                  # PowerShell quick-start launcher
└── README.md
```

The tree above is a high-level guide; exact files may vary by repository version.

## Limitations and responsible use

Financial markets react to events that historical price and macro features cannot fully represent, including central-bank decisions, earnings announcements, geopolitical developments, sudden policy changes, liquidity shifts, and investor sentiment. Public data feeds can also contain delays, missing values, revisions, or changes in coverage.

- Historical backtest performance does not guarantee future performance.
- A high price-level R² does not establish that a model can predict market direction.
- The naive persistence baseline is essential context; in the supplied snapshot it outperforms the learned models on price error for the listed instruments.
- Results depend on the selected date range, data availability, feature construction, and training configuration.
- No transaction costs, slippage, taxes, or execution constraints are represented by the metrics shown here.
- Forecasts are experimental outputs, not buy/sell recommendations.

## Acknowledgements

Built as a college AI/ML capstone using open-source software and publicly accessible market data through Yahoo Finance's `yfinance` interface.

---

**DrishyaNS/AI** — an educational exploration of time-series forecasting, quantitative feature engineering, model evaluation, and responsible communication of uncertainty.
