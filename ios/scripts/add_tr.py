#!/usr/bin/env python3
"""Adds app texts to lib/i18n/{en,pt}/app.ts and re-exports the dictionaries.
usage: add_tr.py "Spanish with {}" "English with {a}" "Português com {a}" [more triples…]"""
import json, re, subprocess, sys, os
root = os.path.join(os.path.dirname(__file__), "../..")
args = sys.argv[1:]
assert len(args) % 3 == 0, "give Spanish, English and Portuguese for each text"
def named(es):
    i = [0]
    def rep(m):
        c = chr(97 + i[0]); i[0] += 1; return "{" + c + "}"
    return re.sub(r"\{\}", rep, es)
for lang, idx in (("en", 1), ("pt", 2)):
    p = os.path.join(root, f"lib/i18n/{lang}/app.ts"); s = open(p).read()
    for k in range(0, len(args), 3):
        key = named(args[k]); val = args[k + idx]
        line = f"  {json.dumps(key, ensure_ascii=False)}: {json.dumps(val, ensure_ascii=False)},\n"
        if json.dumps(key, ensure_ascii=False) + ":" in s: continue
        s = s.replace("export const APP: Record<string, string> = {\n", "export const APP: Record<string, string> = {\n" + line, 1)
    open(p, "w").write(s)
subprocess.run(["npm", "run", "-s", "ios:i18n"], cwd=root, check=True, stdout=subprocess.DEVNULL)
