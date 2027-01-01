#!/usr/bin/env python3
"""Lists the app's texts that have no English or Portuguese translation in the website's dictionaries.
python3 ios/scripts/i18n_missing.py  → JSON list of Spanish keys (with {} where a value goes)."""
import json, os, re, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from i18n_wrap import literals  # noqa: E402
d = json.load(open(os.path.join(HERE, "../VenzeKit/Sources/VenzeKit/Resources/i18n.json")))
shape = lambda k: re.sub(r"\{\w+\}", "{}", k)
have = {lang: set(d[lang]) | {shape(k) for k in d[lang]} for lang in ("en", "pt")}
keys = set()
def collect(root, kit):
    for dp, _, fs in os.walk(root):
        for f in fs:
            if not f.endswith(".swift"): continue
            src = open(os.path.join(dp, f), encoding="utf-8").read()
            for s, e, key in literals(src):
                before = src[max(0, s - 14):s]
                if not kit:
                    if re.search(r"(?<![\w.])tr?\($", before): keys.add(key)
                    continue
                # shared code: texts that are shown (messages, names, lists)
                if re.search(r"(select|rpc|from|eq|order|in|neq|gt|gte|lt|ilike|storage|Bundle\.module\.url)\($", before.rstrip()) : continue
                if "," in key and " " not in key: continue
                if re.search(r"[a-záéíóúñ]", key) and re.match(r"[A-ZÁÉÍÓÚÑ¿¡+0-9]", key) and (" " in key or re.search(r"[áéíóúñ]", key) or key[0].isupper()):
                    if re.fullmatch(r"[A-Z][a-z]+[A-Z]\w*", key) or "://" in key or key.startswith("/"): continue
                    keys.add(key)
collect(os.path.join(HERE, "../Venze"), False)
collect(os.path.join(HERE, "../VenzeKit/Sources/VenzeKit"), True)
# not texts: codes, time zones, date templates, HTTP headers, and language names (always shown in their own language)
NOT_TEXT = re.compile(r"^(#[0-9A-Fa-f]{6}|America/\w+|E{3,4} d M{3,4}|Authorization|Content-Type|Bearer \{\}|English|Español|Português|Reportado desde la app)$")
keys = {k for k in keys if not NOT_TEXT.match(k) and re.search(r"[A-Za-záéíóúñÁÉÍÓÚÑ]", k.replace("{}", "")) and not k.startswith(("VenzeDebug", "VenzeApp/", "Not a date"))}
missing = sorted(k for k in keys if k not in have["en"] or k not in have["pt"])
print(json.dumps(missing, ensure_ascii=False, indent=0))
print(len(keys), "texts,", len(missing), "missing", file=sys.stderr)
if "--check" in sys.argv and missing:
    print("These app texts have no English or Portuguese translation. Add them to lib/i18n/{en,pt}/app.ts and run npm run ios:i18n.", file=sys.stderr)
    sys.exit(1)
