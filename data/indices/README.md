# Stock indices

Daily prices of the S&P 500 (`^GSPC`), the VIX (`^VIX`), the DAX (`^GDAXI`), the Nikkei 225 (`^N225`) and the Hang Seng
(`^HSI`). Yahoo Finance does not allow redistribution, so the data are **not** in this repository. Download them for your
own work:

    pip install yfinance pandas
    python3 download.py            # or: python3 download.py 2010-01-01

This writes one CSV per index and `indices-close.csv`, the five closing prices on the S&P 500's trading days. Do not commit
the downloaded files.

**Targets.** The direction of an index is close to unpredictable; the magnitude of its moves (volatility) is not. Good first
targets: the next day's absolute log return, or a realized-volatility measure, with the VIX as a signal.

**Time zones.** Tokyo and Hong Kong close before New York opens; Frankfurt closes during New York's morning. A forecast for
New York's day *t* may use the Asian closes of day *t*, but only Frankfurt's close of day *t* − 1 if it is made at New York's
open.
