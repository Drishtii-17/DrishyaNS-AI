import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Any, Dict, Iterable, List, Optional

from backend.config import DB_PATH, MACRO_SYMBOLS, TRACKED_STOCKS


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


@contextmanager
def get_conn():
    conn = sqlite3.connect(DB_PATH, timeout=30.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA journal_mode = WAL;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    with get_conn() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS stocks (
                symbol TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                sector TEXT NOT NULL,
                description TEXT NOT NULL,
                is_index INTEGER NOT NULL DEFAULT 0,
                last_synced_at TEXT
            );

            CREATE TABLE IF NOT EXISTS ohlcv_data (
                symbol TEXT NOT NULL,
                date TEXT NOT NULL,
                open REAL,
                high REAL,
                low REAL,
                close REAL,
                volume REAL,
                PRIMARY KEY (symbol, date),
                FOREIGN KEY (symbol) REFERENCES stocks(symbol) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS macro_meta (
                macro_key TEXT PRIMARY KEY,
                symbol TEXT NOT NULL,
                name TEXT NOT NULL,
                last_synced_at TEXT
            );

            CREATE TABLE IF NOT EXISTS macro_data (
                macro_key TEXT NOT NULL,
                date TEXT NOT NULL,
                close REAL,
                PRIMARY KEY (macro_key, date),
                FOREIGN KEY (macro_key) REFERENCES macro_meta(macro_key) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS model_runs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                symbol TEXT NOT NULL,
                model_name TEXT NOT NULL,
                model_type TEXT NOT NULL,
                target_type TEXT NOT NULL,
                trained_at TEXT NOT NULL,
                train_rows INTEGER NOT NULL,
                test_rows INTEGER NOT NULL,
                train_start TEXT,
                train_end TEXT,
                test_start TEXT,
                test_end TEXT,
                rmse REAL,
                mae REAL,
                mape REAL,
                r2 REAL,
                directional_accuracy REAL,
                hyperparams_json TEXT,
                notes TEXT,
                FOREIGN KEY (symbol) REFERENCES stocks(symbol) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS predictions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                run_id INTEGER NOT NULL,
                date TEXT NOT NULL,
                actual_close REAL,
                predicted_close REAL NOT NULL,
                is_forecast INTEGER NOT NULL DEFAULT 0,
                horizon_day INTEGER,
                FOREIGN KEY (run_id) REFERENCES model_runs(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS feature_importances (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                run_id INTEGER NOT NULL,
                feature_name TEXT NOT NULL,
                importance REAL NOT NULL,
                FOREIGN KEY (run_id) REFERENCES model_runs(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS watchlist (
                symbol TEXT PRIMARY KEY,
                added_at TEXT NOT NULL,
                note TEXT DEFAULT '',
                FOREIGN KEY (symbol) REFERENCES stocks(symbol) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_ohlcv_symbol_date ON ohlcv_data(symbol, date);
            CREATE INDEX IF NOT EXISTS idx_macro_key_date ON macro_data(macro_key, date);
            CREATE INDEX IF NOT EXISTS idx_runs_symbol ON model_runs(symbol, trained_at DESC);
            CREATE INDEX IF NOT EXISTS idx_preds_run ON predictions(run_id, is_forecast, date);
            """
        )

        # Upsert tracked stock metadata
        conn.executemany(
            """
            INSERT INTO stocks (symbol, name, sector, description, is_index)
            VALUES (:symbol, :name, :sector, :description, :is_index)
            ON CONFLICT(symbol) DO UPDATE SET
                name = excluded.name,
                sector = excluded.sector,
                description = excluded.description,
                is_index = excluded.is_index
            """,
            TRACKED_STOCKS,
        )

        conn.executemany(
            """
            INSERT INTO macro_meta (macro_key, symbol, name)
            VALUES (:key, :symbol, :name)
            ON CONFLICT(macro_key) DO UPDATE SET
                symbol = excluded.symbol,
                name = excluded.name
            """,
            MACRO_SYMBOLS,
        )

        # Seed default watchlist entries once if empty
        existing_watch = conn.execute("SELECT COUNT(*) FROM watchlist").fetchone()[0]
        if existing_watch == 0:
            now = utc_now_iso()
            conn.executemany(
                "INSERT OR IGNORE INTO watchlist (symbol, added_at, note) VALUES (?, ?, ?)",
                [
                    ("^NSEI", now, "Primary benchmark index"),
                    ("RELIANCE.NS", now, "Index heavyweight"),
                    ("TCS.NS", now, "IT bellwether"),
                ],
            )


def upsert_ohlcv(symbol: str, rows: Iterable[Dict[str, Any]]) -> int:
    rows_list = list(rows)
    if not rows_list:
        return 0
    now = utc_now_iso()
    with get_conn() as conn:
        conn.executemany(
            """
            INSERT INTO ohlcv_data (symbol, date, open, high, low, close, volume)
            VALUES (:symbol, :date, :open, :high, :low, :close, :volume)
            ON CONFLICT(symbol, date) DO UPDATE SET
                open = excluded.open,
                high = excluded.high,
                low = excluded.low,
                close = excluded.close,
                volume = excluded.volume
            """,
            rows_list,
        )
        conn.execute(
            "UPDATE stocks SET last_synced_at = ? WHERE symbol = ?",
            (now, symbol),
        )
    return len(rows_list)


def upsert_macro(macro_key: str, rows: Iterable[Dict[str, Any]]) -> int:
    rows_list = list(rows)
    if not rows_list:
        return 0
    now = utc_now_iso()
    with get_conn() as conn:
        conn.executemany(
            """
            INSERT INTO macro_data (macro_key, date, close)
            VALUES (:macro_key, :date, :close)
            ON CONFLICT(macro_key, date) DO UPDATE SET
                close = excluded.close
            """,
            rows_list,
        )
        conn.execute(
            "UPDATE macro_meta SET last_synced_at = ? WHERE macro_key = ?",
            (now, macro_key),
        )
    return len(rows_list)


def get_stocks_with_summary() -> List[Dict[str, Any]]:
    with get_conn() as conn:
        stocks = conn.execute(
            """
            SELECT s.*,
                   CASE WHEN w.symbol IS NOT NULL THEN 1 ELSE 0 END AS in_watchlist,
                   (SELECT COUNT(*) FROM ohlcv_data o WHERE o.symbol = s.symbol) AS row_count,
                   (SELECT COUNT(*) FROM model_runs r WHERE r.symbol = s.symbol) AS model_count
            FROM stocks s
            LEFT JOIN watchlist w ON w.symbol = s.symbol
            ORDER BY s.is_index DESC, s.symbol ASC
            """
        ).fetchall()

        results = []
        for row in stocks:
            item = dict(row)
            latest = conn.execute(
                """
                SELECT date, open, high, low, close, volume
                FROM ohlcv_data
                WHERE symbol = ?
                ORDER BY date DESC
                LIMIT 2
                """,
                (item["symbol"],),
            ).fetchall()
            if latest:
                last_row = latest[0]
                item["latest_date"] = last_row["date"]
                item["latest_close"] = round(float(last_row["close"]), 2) if last_row["close"] is not None else None
                item["latest_volume"] = float(last_row["volume"]) if last_row["volume"] is not None else None
                if len(latest) > 1 and latest[1]["close"]:
                    prev_close = float(latest[1]["close"])
                    delta = float(last_row["close"]) - prev_close
                    item["day_change"] = round(delta, 2)
                    item["day_change_pct"] = round((delta / prev_close) * 100.0, 2)
                else:
                    item["day_change"] = 0.0
                    item["day_change_pct"] = 0.0
            else:
                item["latest_date"] = None
                item["latest_close"] = None
                item["latest_volume"] = None
                item["day_change"] = None
                item["day_change_pct"] = None
            results.append(item)
        return results


def get_ohlcv(symbol: str, limit: Optional[int] = None) -> List[Dict[str, Any]]:
    with get_conn() as conn:
        if limit:
            rows = conn.execute(
                """
                SELECT date, open, high, low, close, volume
                FROM (
                    SELECT date, open, high, low, close, volume
                    FROM ohlcv_data
                    WHERE symbol = ?
                    ORDER BY date DESC
                    LIMIT ?
                )
                ORDER BY date ASC
                """,
                (symbol, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT date, open, high, low, close, volume
                FROM ohlcv_data
                WHERE symbol = ?
                ORDER BY date ASC
                """,
                (symbol,),
            ).fetchall()
        return [dict(r) for r in rows]


def get_macro_series() -> Dict[str, List[Dict[str, Any]]]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT macro_key, date, close FROM macro_data ORDER BY macro_key, date ASC"
        ).fetchall()
    out: Dict[str, List[Dict[str, Any]]] = {}
    for r in rows:
        out.setdefault(r["macro_key"], []).append({"date": r["date"], "close": r["close"]})
    return out


def get_macro_snapshot() -> List[Dict[str, Any]]:
    with get_conn() as conn:
        metas = conn.execute("SELECT * FROM macro_meta ORDER BY macro_key").fetchall()
        result = []
        for meta in metas:
            latest = conn.execute(
                """
                SELECT date, close FROM macro_data
                WHERE macro_key = ?
                ORDER BY date DESC
                LIMIT 2
                """,
                (meta["macro_key"],),
            ).fetchall()
            item = dict(meta)
            if latest:
                item["latest_date"] = latest[0]["date"]
                item["latest_value"] = round(float(latest[0]["close"]), 2)
                if len(latest) > 1 and latest[1]["close"]:
                    prev = float(latest[1]["close"])
                    delta = float(latest[0]["close"]) - prev
                    item["change_pct"] = round((delta / prev) * 100.0, 2)
                else:
                    item["change_pct"] = 0.0
            else:
                item["latest_date"] = None
                item["latest_value"] = None
                item["change_pct"] = None
            result.append(item)
        return result


def save_model_run(
    symbol: str,
    model_name: str,
    model_type: str,
    target_type: str,
    train_rows: int,
    test_rows: int,
    train_start: str,
    train_end: str,
    test_start: str,
    test_end: str,
    metrics: Dict[str, Optional[float]],
    hyperparams: Dict[str, Any],
    test_predictions: List[Dict[str, Any]],
    future_forecasts: List[Dict[str, Any]],
    feature_importances: List[Dict[str, Any]],
    notes: str = "",
) -> int:
    with get_conn() as conn:
        cur = conn.execute(
            """
            INSERT INTO model_runs (
                symbol, model_name, model_type, target_type, trained_at,
                train_rows, test_rows, train_start, train_end, test_start, test_end,
                rmse, mae, mape, r2, directional_accuracy, hyperparams_json, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                symbol,
                model_name,
                model_type,
                target_type,
                utc_now_iso(),
                train_rows,
                test_rows,
                train_start,
                train_end,
                test_start,
                test_end,
                metrics.get("rmse"),
                metrics.get("mae"),
                metrics.get("mape"),
                metrics.get("r2"),
                metrics.get("directional_accuracy"),
                json.dumps(hyperparams),
                notes,
            ),
        )
        run_id = int(cur.lastrowid)

        pred_rows = []
        for p in test_predictions:
            pred_rows.append(
                (
                    run_id,
                    p["date"],
                    p.get("actual_close"),
                    p["predicted_close"],
                    0,
                    None,
                )
            )
        for f in future_forecasts:
            pred_rows.append(
                (
                    run_id,
                    f["date"],
                    None,
                    f["predicted_close"],
                    1,
                    f.get("horizon_day"),
                )
            )
        if pred_rows:
            conn.executemany(
                """
                INSERT INTO predictions (run_id, date, actual_close, predicted_close, is_forecast, horizon_day)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                pred_rows,
            )

        if feature_importances:
            conn.executemany(
                """
                INSERT INTO feature_importances (run_id, feature_name, importance)
                VALUES (?, ?, ?)
                """,
                [(run_id, fi["feature"], fi["importance"]) for fi in feature_importances],
            )
        return run_id


def _row_to_run(row: sqlite3.Row) -> Dict[str, Any]:
    d = dict(row)
    d["hyperparams"] = json.loads(d.pop("hyperparams_json") or "{}")
    return d


def get_latest_runs_for_symbol(symbol: str) -> List[Dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute(
            """
            SELECT r.*
            FROM model_runs r
            INNER JOIN (
                SELECT model_name, MAX(id) AS max_id
                FROM model_runs
                WHERE symbol = ?
                GROUP BY model_name
            ) latest ON r.id = latest.max_id
            ORDER BY r.rmse ASC
            """,
            (symbol,),
        ).fetchall()
        runs = []
        for row in rows:
            run = _row_to_run(row)
            preds = conn.execute(
                """
                SELECT date, actual_close, predicted_close, is_forecast, horizon_day
                FROM predictions
                WHERE run_id = ?
                ORDER BY is_forecast ASC, date ASC
                """,
                (run["id"],),
            ).fetchall()
            run["test_predictions"] = [dict(p) for p in preds if p["is_forecast"] == 0]
            run["forecasts"] = [dict(p) for p in preds if p["is_forecast"] == 1]

            imps = conn.execute(
                """
                SELECT feature_name AS feature, importance
                FROM feature_importances
                WHERE run_id = ?
                ORDER BY importance DESC
                LIMIT 15
                """,
                (run["id"],),
            ).fetchall()
            run["feature_importances"] = [dict(i) for i in imps]
            runs.append(run)
        return runs


def get_all_runs(limit: int = 50, symbol: Optional[str] = None) -> List[Dict[str, Any]]:
    with get_conn() as conn:
        if symbol:
            rows = conn.execute(
                """
                SELECT r.*, s.name AS stock_name
                FROM model_runs r
                JOIN stocks s ON s.symbol = r.symbol
                WHERE r.symbol = ?
                ORDER BY r.id DESC
                LIMIT ?
                """,
                (symbol, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT r.*, s.name AS stock_name
                FROM model_runs r
                JOIN stocks s ON s.symbol = r.symbol
                ORDER BY r.id DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
        return [_row_to_run(r) for r in rows]


def get_watchlist() -> List[Dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute(
            """
            SELECT w.symbol, w.added_at, w.note, s.name, s.sector, s.is_index
            FROM watchlist w
            JOIN stocks s ON s.symbol = w.symbol
            ORDER BY s.is_index DESC, w.added_at DESC
            """
        ).fetchall()
        return [dict(r) for r in rows]


def toggle_watchlist(symbol: str, note: str = "") -> Dict[str, Any]:
    with get_conn() as conn:
        exists = conn.execute(
            "SELECT 1 FROM watchlist WHERE symbol = ?", (symbol,)
        ).fetchone()
        if exists:
            conn.execute("DELETE FROM watchlist WHERE symbol = ?", (symbol,))
            return {"symbol": symbol, "in_watchlist": False}
        else:
            conn.execute(
                "INSERT INTO watchlist (symbol, added_at, note) VALUES (?, ?, ?)",
                (symbol, utc_now_iso(), note),
            )
            return {"symbol": symbol, "in_watchlist": True}


def get_db_stats() -> Dict[str, Any]:
    with get_conn() as conn:
        return {
            "db_path": str(DB_PATH.name),
            "db_size_kb": round(DB_PATH.stat().st_size / 1024, 1) if DB_PATH.exists() else 0,
            "stocks": conn.execute("SELECT COUNT(*) FROM stocks").fetchone()[0],
            "ohlcv_rows": conn.execute("SELECT COUNT(*) FROM ohlcv_data").fetchone()[0],
            "macro_rows": conn.execute("SELECT COUNT(*) FROM macro_data").fetchone()[0],
            "model_runs": conn.execute("SELECT COUNT(*) FROM model_runs").fetchone()[0],
            "prediction_rows": conn.execute("SELECT COUNT(*) FROM predictions").fetchone()[0],
            "watchlist_count": conn.execute("SELECT COUNT(*) FROM watchlist").fetchone()[0],
        }
