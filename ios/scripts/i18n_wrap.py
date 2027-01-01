#!/usr/bin/env python3
"""Finds the texts people see in the app's Swift files and wraps them in t(...), so they show in the player's language.
  python3 ios/scripts/i18n_wrap.py --list    print what would be wrapped (and what was skipped, with why)
  python3 ios/scripts/i18n_wrap.py --apply   wrap them
  python3 ios/scripts/i18n_wrap.py --keys    print every key the app looks up (for the translation check)
"""
import os, re, sys, json

ROOT = os.path.join(os.path.dirname(__file__), "..", "Venze")

def literals(src):
    """Yields (start, end, text-with-{}-holes) for every string literal, including ones nested in interpolations."""
    out = []
    i, n = 0, len(src)
    def read_string(i):
        # src[i] == '"' (not raw, not multi-line); returns (end index after closing quote, key)
        j = i + 1; key = ""
        while j < n:
            c = src[j]
            if c == "\\" and j + 1 < n and src[j + 1] == "(":
                # interpolation: scan to the matching paren, collecting nested literals
                depth = 1; k = j + 2
                while k < n and depth:
                    if src[k] == '"':
                        e, kk = read_string(k); out.append((k, e, kk)); k = e; continue
                    if src[k] == "(": depth += 1
                    elif src[k] == ")": depth -= 1
                    k += 1
                key += "{}"; j = k; continue
            if c == "\\": key += src[j:j + 2]; j += 2; continue
            if c == '"': return j + 1, key
            key += c; j += 1
        return n, key
    while i < n:
        c = src[i]
        if src.startswith("//", i):
            i = src.find("\n", i); i = n if i < 0 else i; continue
        if src.startswith("/*", i):
            i = src.find("*/", i); i = n if i < 0 else i + 2; continue
        if src.startswith('"""', i):
            e = src.find('"""', i + 3); i = n if e < 0 else e + 3; continue
        if c == "#" and i + 1 < n and src[i + 1] == '"':
            e = src.find('"#', i + 2); i = n if e < 0 else e + 2; continue
        if c == '"':
            e, key = read_string(i); out.append((i, e, key)); i = e; continue
        i += 1
    return out

SKIP_BEFORE = [
    r"systemImage:\s*$", r"systemName:\s*$", r"\.tag\($", r"named:\s*$", r"forResource:\s*$", r"withExtension:\s*$", r"web:\s*$",
    r"Color\(web:\s*$", r"shade\($", r"mat\($", r"custom\($", r"identifier:\s*$", r"print\($", r"verbatim:\s*$", r"\bt\($", r"\btr\($",
    r"URL\(string:\s*$", r"page\($", r"==\s*$", r"!=\s*$", r"case\s*$", r"forKey:\s*$", r"dateFormat\s*=\s*$", r"\bkey:\s*$",
    r"\bcase\s+\w+\s*=\s*$", r",\s*\w+\s*=\s*$", r"accessibilityIdentifier\($", r"Locale\(identifier:\s*$", r"queryItems.*name\s*==\s*$",
    r"contains\($", r"hasPrefix\($", r"split\(separator:\s*$", r"NSRegularExpression", r"setValue\(", r"encode\(", r"Image\($", r"format:\s*$", r"NSLog\($",
]
def reason(src, s, e, key):
    text = re.sub(r"\{\}", "", key)
    if not re.search(r"[A-Za-zÁÉÍÓÚÑáéíóúñ¿¡]", text): return "no words"
    before = src[max(0, s - 80):s]
    line_start = src.rfind("\n", 0, s) + 1
    line = src[line_start:s]
    for pat in SKIP_BEFORE:
        if re.search(pat, before): return "context " + pat
    if re.match(r"\s*case\s+\w+\s*=\s*$", line): return "enum raw value"
    line_end = src.find("\n", e); whole = src[line_start:line_end if line_end >= 0 else len(src)]
    if "// i18n: keep" in whole: return "kept (saved as data)"
    if re.fullmatch(r"[a-z]+/[\w.+-]+", key) or key.startswith("data:") or "document." in key or "function(" in key: return "code"
    if "://" in key or key.startswith("/") or key.startswith("#") or key.startswith("."): return "address or code"
    if re.fullmatch(r"[a-z0-9_.\-]+", key): return "identifier"
    if re.fullmatch(r"[A-Z0-9_]{1,3}", key): return "short code"
    if re.fullmatch(r"[A-Za-z]+(-[A-Za-z]+)+", key): return "identifier"
    if re.fullmatch(r"[A-Z][a-z]+[A-Z]\w*", key): return "identifier"
    if key in ("Venze",): return "brand"
    return None

def files():
    for d, _, fs in os.walk(ROOT):
        for f in sorted(fs):
            if f.endswith(".swift"): yield os.path.join(d, f)

def main(mode):
    keys = set(); report = []
    for p in files():
        src = open(p, encoding="utf-8").read()
        ins = []
        for s, e, key in literals(src):
            r = reason(src, s, e, key)
            rel = os.path.relpath(p, ROOT)
            if r is None:
                keys.add(key); ins.append((e, ")")); ins.append((s, "t("))
                report.append(f"WRAP {rel}: {key}")
            else:
                report.append(f"skip {rel}: {key!r} ({r})")
        if mode == "--apply" and ins:
            for pos, txt in sorted(ins, key=lambda x: -x[0]):
                src = src[:pos] + txt + src[pos:]
            open(p, "w", encoding="utf-8").write(src)
    if mode == "--keys":
        # after --apply: every key inside t(...)
        keys = set()
        for p in files():
            src = open(p, encoding="utf-8").read()
            for s, e, key in literals(src):
                if src[max(0, s - 2):s] == "t(": keys.add(key)
        print(json.dumps(sorted(keys), ensure_ascii=False, indent=0))
    else:
        print("\n".join(report))
if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "--list")
