import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.data_service import sync_all_data
from backend.db import get_db_stats, init_db
from backend.models import train_models_for_symbol

DEFAULT_TRAIN_SYMBOLS = ["^NSEI", "RELIANCE.NS", "TCS.NS", "HDFCBANK.NS"]


def main():
    print("Initializing SQLite database...")
    init_db()

    print("Syncing historical market & macro data from Yahoo Finance (no API key required)...")
    sync_result = sync_all_data(period="5y")
    print("Stock rows synced:", sync_result["stocks"])
    print("Macro rows synced:", sync_result["macro"])
    if sync_result["errors"]:
        print("Sync warnings:", sync_result["errors"])

    for sym in DEFAULT_TRAIN_SYMBOLS:
        print(f"\nTraining Ridge, Random Forest, XGBoost, and LSTM for {sym}...")
        models = ["ridge", "random_forest", "xgboost", "lstm"]
        trained, errors = train_models_for_symbol(
            symbol=sym,
            models=models,
            test_ratio=0.2,
            forecast_days=5,
            lstm_epochs=14,
        )
        for item in trained:
            m = item["metrics"]
            print(
                f"  -> {item['model_name']}: RMSE={m['rmse']} | MAE={m['mae']} | MAPE={m['mape']}% | DirAcc={m['directional_accuracy']}%"
            )
        if errors:
            print(f"  Errors for {sym}: {errors}")

    print("\nDatabase summary:", get_db_stats())


if __name__ == "__main__":
    main()
