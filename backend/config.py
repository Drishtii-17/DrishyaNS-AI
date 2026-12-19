from pathlib import Path
from typing import List, TypedDict


class StockConfig(TypedDict):
    symbol: str
    name: str
    sector: str
    description: str
    is_index: int


class MacroConfig(TypedDict):
    symbol: str
    key: str
    name: str


BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
MODELS_DIR = DATA_DIR / "saved_models"
DB_PATH = DATA_DIR / "nifty50_ai.sqlite3"

DATA_DIR.mkdir(parents=True, exist_ok=True)
MODELS_DIR.mkdir(parents=True, exist_ok=True)

# Nifty 50 benchmark + leading constituent stocks across major sectors
TRACKED_STOCKS: List[StockConfig] = [
    {
        "symbol": "^NSEI",
        "name": "NIFTY 50 Index",
        "sector": "Benchmark Index",
        "description": "Flagship benchmark index of the National Stock Exchange of India comprising the 50 largest and most liquid Indian companies.",
        "is_index": 1,
    },
    {
        "symbol": "RELIANCE.NS",
        "name": "Reliance Industries",
        "sector": "Energy & Telecom",
        "description": "India's largest conglomerate spanning refining, petrochemicals, Jio digital services, and retail.",
        "is_index": 0,
    },
    {
        "symbol": "TCS.NS",
        "name": "Tata Consultancy Services",
        "sector": "Information Technology",
        "description": "Global IT services, consulting, and enterprise software leader under the Tata Group.",
        "is_index": 0,
    },
    {
        "symbol": "HDFCBANK.NS",
        "name": "HDFC Bank",
        "sector": "Banking & Finance",
        "description": "India's largest private-sector bank by market capitalization and assets.",
        "is_index": 0,
    },
    {
        "symbol": "INFY.NS",
        "name": "Infosys",
        "sector": "Information Technology",
        "description": "Leading Indian multinational delivering digital transformation and consulting services.",
        "is_index": 0,
    },
    {
        "symbol": "ICICIBANK.NS",
        "name": "ICICI Bank",
        "sector": "Banking & Finance",
        "description": "Major private-sector banking and financial services institution across retail and corporate segments.",
        "is_index": 0,
    },
    {
        "symbol": "BHARTIARTL.NS",
        "name": "Bharti Airtel",
        "sector": "Telecommunications",
        "description": "One of the world's largest mobile network operators serving India and Africa.",
        "is_index": 0,
    },
    {
        "symbol": "ITC.NS",
        "name": "ITC Limited",
        "sector": "FMCG & Conglomerate",
        "description": "Diversified Indian enterprise across FMCG, hotels, paperboards, agri-business, and IT.",
        "is_index": 0,
    },
    {
        "symbol": "SBIN.NS",
        "name": "State Bank of India",
        "sector": "Banking & Finance",
        "description": "India's largest public-sector bank with nationwide retail, corporate, and international reach.",
        "is_index": 0,
    },
    {
        "symbol": "LT.NS",
        "name": "Larsen & Toubro",
        "sector": "Infrastructure & Eng.",
        "description": "Premier Indian multinational focused on engineering, construction, technology, and heavy manufacturing.",
        "is_index": 0,
    },
    {
        "symbol": "MARUTI.NS",
        "name": "Maruti Suzuki India",
        "sector": "Automobiles",
        "description": "India's largest passenger vehicle manufacturer with nationwide sales, service, and EV expansion.",
        "is_index": 0,
    },
]

# Free Yahoo Finance macro indicators (no API key required)
MACRO_SYMBOLS: List[MacroConfig] = [
    {"symbol": "^INDIAVIX", "key": "india_vix", "name": "India VIX (Volatility)"},
    {"symbol": "INR=X", "key": "usd_inr", "name": "USD / INR Exchange Rate"},
    {"symbol": "^GSPC", "key": "sp500", "name": "S&P 500 Index"},
    {"symbol": "GC=F", "key": "gold", "name": "Gold Futures (USD)"},
    {"symbol": "CL=F", "key": "crude_oil", "name": "WTI Crude Oil (USD)"},
]

DEFAULT_HISTORY_PERIOD = "5y"
DEFAULT_FORECAST_DAYS = 5
SEQUENCE_LENGTH = 30
