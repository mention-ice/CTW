# Day-ahead electricity prices

The five markets of the open benchmark of Lago, Marcjasz, De Schutter and Weron (2021). The files are **not** stored in this
repository: run

    python3 download.py

to fetch them from Zenodo ([doi:10.5281/zenodo.4624805](https://doi.org/10.5281/zenodo.4624805)) into this folder.

| File | Market | Period | Columns after the date |
|---|---|---|---|
| `NP.csv` | Nord Pool | 2013-01-01 to 2018-12-24 | price, grid load forecast, wind power forecast |
| `PJM.csv` | PJM, COMED zone | 2013-01-01 to 2018-12-24 | price, system load forecast, COMED zonal load forecast |
| `FR.csv` | EPEX France | 2011-01-09 to 2016-12-31 | price, generation forecast and load forecast in France |
| `BE.csv` | EPEX Belgium | 2011-01-09 to 2016-12-31 | price, generation forecast and load forecast in France |
| `DE.csv` | EPEX Germany | 2012-01-09 to 2017-12-31 | price, Amprion zone load forecast, solar plus wind forecast |

Each file has 52 416 hourly rows (2 184 days). The headers are not uniform: some have spaces after the commas, and the first
column of `DE.csv` has no name. With pandas:

```python
import pandas as pd
df = pd.read_csv("BE.csv", index_col=0, parse_dates=True)
df.columns = ["price", "exo1", "exo2"]
```

**Timing.** The 24 prices of day *d* are set by an auction on day *d* − 1, when the prices of day *d* − 1 and the two forecasts
*for day d* are known. **Protocol of the benchmark.** The test period is the last 728 days of each file.

Cite: J. Lago, G. Marcjasz, B. De Schutter and R. Weron, "Forecasting day-ahead electricity prices: a review of
state-of-the-art algorithms, best practices and an open-access benchmark", *Applied Energy* 293, 116983, 2021.
