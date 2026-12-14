# Area data

- **Peru**: districts and coordinates from INEI's UBIGEO codes, via
  [jmcastagnetto/ubigeo-peru-aumentado](https://github.com/jmcastagnetto/ubigeo-peru-aumentado) (MIT).
  Lima Metropolitana and Callao use the district names in `lib/districts.ts`. 19 newer districts without
  coordinates use their province's centre.
- **United States, Colombia, Brazil**: states and cities from the
  [countries-states-cities database](https://github.com/dr5hn/countries-states-cities-database)
  (Open Database License, ODbL 1.0). © dr5hn and contributors.

Rebuild: `python3 scripts/build-areas.py <ubigeo_distrito.csv> <state.json> <city.json>`.

- **El Salvador**: the 14 departamentos and 262 distritos of the 2024 reform, named as in the Ministerio de
  Hacienda catalogue packaged in [distritos-sv](https://www.npmjs.com/package/distritos-sv) (MIT), with its
  abbreviations written out. Positions from [GeoNames](https://www.geonames.org/) cities500 (CC BY 4.0) and the
  countries-states-cities database (ODbL). 161 districts that neither source has use their municipality's
  centre (or the department's) and are marked approximate (a 4th value of 1), so GPS detection skips them.
  Rebuild: `python3 scripts/build-areas-sv.py <distritos-sv dist/index.mjs> <state city.json> <cities500.txt>`.
