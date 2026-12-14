# Area data

- **Peru**: districts and coordinates from INEI's UBIGEO codes, via
  [jmcastagnetto/ubigeo-peru-aumentado](https://github.com/jmcastagnetto/ubigeo-peru-aumentado) (MIT).
  Lima Metropolitana and Callao use the district names in `lib/districts.ts`. 19 newer districts without
  coordinates use their province's centre.
- **United States, Colombia, Brazil**: states and cities from the
  [countries-states-cities database](https://github.com/dr5hn/countries-states-cities-database)
  (Open Database License, ODbL 1.0). © dr5hn and contributors.

Rebuild: `python3 scripts/build-areas.py <ubigeo_distrito.csv> <state.json> <city.json>`.
