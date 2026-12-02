# PM2.5 in Beijing

`PRSA_data_2010.1.1-2014.12.31.csv`: hourly PM2.5 concentration at the US Embassy in Beijing with hourly weather
observations, 1 January 2010 to 31 December 2014. 43 824 rows; 2 067 hours have no PM2.5 value (`NA`).

| Column | Meaning |
|---|---|
| `No`, `year`, `month`, `day`, `hour` | row number and time |
| `pm2.5` | PM2.5 concentration, µg/m³ (the target) |
| `DEWP`, `TEMP`, `PRES` | dew point (°C), temperature (°C), pressure (hPa) |
| `cbwd` | combined wind direction: NE, NW, SE, cv (calm and variable) |
| `Iws`, `Is`, `Ir` | cumulated wind speed (m/s), cumulated hours of snow, cumulated hours of rain |

**Alignment.** All columns of a row are observed at the same hour. To forecast hour *t*, use the weather up to hour *t* − 1:
shift the weather columns down by one row before using them as signals.

**Source and licence.** UCI Machine Learning Repository, "Beijing PM2.5", donated by Song Xi Chen (2015),
[doi:10.24432/C5JS49](https://doi.org/10.24432/C5JS49), licensed under CC BY 4.0 (attribution required). Please also cite
X. Liang, T. Zou, B. Guo, S. Li, H. Zhang, S. Zhang, H. Huang and S. X. Chen, "Assessing Beijing's PM2.5 pollution:
severity, weather impact, APEC and winter heating", *Proceedings of the Royal Society A* 471, 20150257, 2015.
