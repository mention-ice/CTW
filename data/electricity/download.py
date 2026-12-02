"""Download the five day-ahead electricity markets of the open benchmark of Lago et al. (2021).

Run:  python3 download.py          (standard library only; writes NP.csv, PJM.csv, FR.csv, BE.csv, DE.csv here)

Source: Zenodo, doi:10.5281/zenodo.4624805. Cite: J. Lago, G. Marcjasz, B. De Schutter and R. Weron,
"Forecasting day-ahead electricity prices: a review of state-of-the-art algorithms, best practices and an
open-access benchmark", Applied Energy 293, 116983, 2021.
"""
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
URL = "https://zenodo.org/records/4624805/files/{}.csv?download=1"
MARKETS = ["NP", "PJM", "FR", "BE", "DE"]


def main():
    for m in MARKETS:
        out = HERE / (m + ".csv")
        if out.exists() and out.stat().st_size > 0:
            print(f"{out.name}: already here, skipped")
            continue
        print(f"{out.name}: downloading ...", end=" ", flush=True)
        try:
            with urllib.request.urlopen(URL.format(m), timeout=120) as r:
                data = r.read()
        except OSError as e:
            print(f"failed ({e})")
            sys.exit(1)
        out.write_bytes(data)
        lines = data.decode("utf-8", "replace").splitlines()
        print(f"{len(data) / 1e6:.1f} MB, {len(lines) - 1} hourly rows, header: {lines[0]}")


if __name__ == "__main__":
    main()
