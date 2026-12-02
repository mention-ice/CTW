"""Download daily prices of five stock indices with yfinance.

Run:  pip install yfinance pandas
      python3 download.py [start-date]       (default start: 2000-01-01)

Writes here one CSV per index (Date, Open, High, Low, Close, Adj Close, Volume) and indices-close.csv: the closing prices
of all five on the trading days of the S&P 500, empty where a market was closed. The data come from Yahoo Finance, whose
terms do not allow redistribution: keep the files for your own work, and do not commit them.

Time zones matter: Tokyo and Hong Kong close before New York opens, Frankfurt during New York's morning.
"""
import sys
from pathlib import Path

import pandas as pd
import yfinance as yf

HERE = Path(__file__).resolve().parent
TICKERS = {"^GSPC": "sp500", "^VIX": "vix", "^GDAXI": "dax", "^N225": "nikkei225", "^HSI": "hangseng"}


def main():
    start = sys.argv[1] if len(sys.argv) > 1 else "2000-01-01"
    closes = {}
    for ticker, name in TICKERS.items():
        df = yf.download(ticker, start=start, auto_adjust=False, progress=False)
        if df is None or df.empty:
            print(f"{ticker}: nothing downloaded")
            continue
        if isinstance(df.columns, pd.MultiIndex):
            df.columns = df.columns.get_level_values(0)
        df.index.name = "Date"
        df.to_csv(HERE / f"{name}.csv")
        closes[name] = df["Close"]
        print(f"{ticker}: {len(df)} days, {df.index[0].date()} to {df.index[-1].date()} -> {name}.csv")
    if "sp500" in closes:
        aligned = pd.DataFrame(closes).reindex(closes["sp500"].index)
        aligned.to_csv(HERE / "indices-close.csv")
        print(f"indices-close.csv: {len(aligned)} S&P 500 trading days")


if __name__ == "__main__":
    main()
