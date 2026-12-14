"""Builds lib/areas/data/{PE,US,CO,BR}.json: every state/department and its cities with coordinates.
Sources (see lib/areas/SOURCES.md): Peru from INEI ubigeo (jmcastagnetto/ubigeo-peru-aumentado, MIT);
US, Colombia, Brazil from the countries-states-cities database (ODbL).
Usage: python3 scripts/build-areas.py <ubigeo_distrito.csv> <csc state.json> <csc city.json>"""
import csv, json, sys, unicodedata, re, os

UB, STATES, CITIES = sys.argv[1:4]
OUT = os.path.join(os.path.dirname(__file__), "..", "lib", "areas", "data")
plain = lambda s: unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().upper().strip()
SMALL = {"de", "del", "la", "las", "los", "y", "el", "en", "san"}

def title(s):
    words = s.lower().split()
    out = []
    for i, w in enumerate(words):
        out.append(w if (i > 0 and w in SMALL and w != "san") else w[:1].upper() + w[1:])
    return " ".join(out).replace("( ", "(")

# Lima Metropolitana and Callao: the names the app already uses (lib/districts.ts)
src = open(os.path.join(os.path.dirname(__file__), "..", "lib", "districts.ts")).read()
LIMA = [(m[0], float(m[1]), float(m[2]), bool(m[3])) for m in re.findall(r'\{ name: "([^"]+)", lat: (-?[\d.]+), lng: (-?[\d.]+)(, callao: true)? \}', src)]
assert len(LIMA) == 50, len(LIMA)

PE_DEPTS = {"AMAZONAS": "Amazonas", "ANCASH": "Áncash", "APURIMAC": "Apurímac", "AREQUIPA": "Arequipa", "AYACUCHO": "Ayacucho",
  "CAJAMARCA": "Cajamarca", "CUSCO": "Cusco", "HUANCAVELICA": "Huancavelica", "HUANUCO": "Huánuco", "ICA": "Ica", "JUNIN": "Junín",
  "LA LIBERTAD": "La Libertad", "LAMBAYEQUE": "Lambayeque", "LIMA": "Lima (provincias)", "LORETO": "Loreto", "MADRE DE DIOS": "Madre de Dios",
  "MOQUEGUA": "Moquegua", "PASCO": "Pasco", "PIURA": "Piura", "PUNO": "Puno", "SAN MARTIN": "San Martín", "TACNA": "Tacna", "TUMBES": "Tumbes", "UCAYALI": "Ucayali"}

def peru():
    rows = list(csv.DictReader(open(UB, encoding="utf-8")))
    # 19 newer districts have no coordinates: they take their province's centre
    prov = {}
    for r in rows:
        if r["latitude"] != "NA": prov.setdefault((r["departamento"], r["provincia"]), []).append((float(r["latitude"]), float(r["longitude"])))
    for r in rows:
        if r["latitude"] == "NA":
            ps = prov[(r["departamento"], r["provincia"])]
            r["latitude"], r["longitude"] = str(sum(a for a, _ in ps) / len(ps)), str(sum(b for _, b in ps) / len(ps))
    states = [
        {"code": "LMA", "name": "Lima Metropolitana", "tz": "America/Lima", "cities": [[n, la, ln] for n, la, ln, c in LIMA if not c]},
        {"code": "CAL", "name": "Callao", "tz": "America/Lima", "cities": [[n, la, ln] for n, la, ln, c in LIMA if c]},
    ]
    for dep, nice in sorted(PE_DEPTS.items(), key=lambda x: plain(x[1])):
        rs = [r for r in rows if r["departamento"] == dep and not (dep == "LIMA" and r["provincia"] == "LIMA")]
        names = {}
        for r in rs:
            cap = r["capital"].strip()
            n = cap if cap and plain(cap) == plain(r["distrito"]) else title(r["distrito"])
            names.setdefault(n, []).append(r)
        cities = []
        for n, group in names.items():
            for r in group:
                label = n if len(group) == 1 else f"{n} ({title(r['provincia'])})"
                cities.append([label, round(float(r["latitude"]), 4), round(float(r["longitude"]), 4)])
        code = {"LIMA": "LIM"}.get(dep, plain(nice)[:3])
        states.append({"code": code, "name": nice, "tz": "America/Lima", "cities": sorted(cities, key=lambda c: plain(c[0]))})
    return states

US_TZ = {"AL": "America/Chicago", "AK": "America/Anchorage", "AZ": "America/Phoenix", "AR": "America/Chicago", "CA": "America/Los_Angeles",
  "CO": "America/Denver", "CT": "America/New_York", "DE": "America/New_York", "DC": "America/New_York", "FL": "America/New_York",
  "GA": "America/New_York", "HI": "Pacific/Honolulu", "ID": "America/Boise", "IL": "America/Chicago", "IN": "America/Indiana/Indianapolis",
  "IA": "America/Chicago", "KS": "America/Chicago", "KY": "America/New_York", "LA": "America/Chicago", "ME": "America/New_York",
  "MD": "America/New_York", "MA": "America/New_York", "MI": "America/Detroit", "MN": "America/Chicago", "MS": "America/Chicago",
  "MO": "America/Chicago", "MT": "America/Denver", "NE": "America/Chicago", "NV": "America/Los_Angeles", "NH": "America/New_York",
  "NJ": "America/New_York", "NM": "America/Denver", "NY": "America/New_York", "NC": "America/New_York", "ND": "America/Chicago",
  "OH": "America/New_York", "OK": "America/Chicago", "OR": "America/Los_Angeles", "PA": "America/New_York", "RI": "America/New_York",
  "SC": "America/New_York", "SD": "America/Chicago", "TN": "America/Chicago", "TX": "America/Chicago", "UT": "America/Denver",
  "VT": "America/New_York", "VA": "America/New_York", "WA": "America/Los_Angeles", "WV": "America/New_York", "WI": "America/Chicago", "WY": "America/Denver"}
BR_TZ = {"AC": "America/Rio_Branco", "AM": "America/Manaus", "RO": "America/Porto_Velho", "RR": "America/Boa_Vista", "MT": "America/Cuiaba", "MS": "America/Campo_Grande"}

def csc(country, keep, tz, rename=None):
    st = [s for s in json.load(open(STATES)) if s["countryCode"] == country and s["isoCode"] in keep]
    cities = [c for c in json.load(open(CITIES)) if c[1] == country]
    out = []
    for s in sorted(st, key=lambda s: plain((rename or {}).get(s["isoCode"], s["name"]))):
        seen, cs = set(), []
        for c in cities:
            if c[2] != s["isoCode"] or plain(c[0]) in seen: continue
            seen.add(plain(c[0])); cs.append([c[0], round(float(c[3]), 4), round(float(c[4]), 4)])
        out.append({"code": s["isoCode"], "name": (rename or {}).get(s["isoCode"], s["name"]), "tz": tz(s["isoCode"]), "cities": sorted(cs, key=lambda c: plain(c[0]))})
    return out

countries = {
    "PE": peru(),
    "US": csc("US", set(US_TZ), lambda c: US_TZ[c]),
    "CO": csc("CO", {s["isoCode"] for s in json.load(open(STATES)) if s["countryCode"] == "CO"}, lambda c: "America/Bogota", {"SAP": "San Andrés y Providencia"}),
    "BR": csc("BR", {s["isoCode"] for s in json.load(open(STATES)) if s["countryCode"] == "BR"}, lambda c: BR_TZ.get(c, "America/Sao_Paulo")),
}
os.makedirs(OUT, exist_ok=True)
for cc, states in countries.items():
    for s in states:
        assert s["cities"], (cc, s["code"])
        names = [c[0] for c in s["cities"]]
        assert len(names) == len(set(names)), (cc, s["code"])
    json.dump({"code": cc, "states": states}, open(os.path.join(OUT, f"{cc}.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    print(cc, len(states), "states,", sum(len(s["cities"]) for s in states), "cities")
