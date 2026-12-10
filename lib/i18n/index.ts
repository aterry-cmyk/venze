// Venze in three languages. Spanish is the source: every UI string is written in Spanish and
// looked up by that exact text in the English and Portuguese dictionaries. A string with no
// translation shows in Spanish, so nothing ever renders blank.
import { EN } from "./en";
import { PT } from "./pt";

export type Lang = "es" | "en" | "pt";
export const LANGS: { id: Lang; label: string; short: string }[] = [
  { id: "es", label: "Español", short: "ES" },
  { id: "en", label: "English", short: "EN" },
  { id: "pt", label: "Português", short: "PT" },
];
export const LANG_COOKIE = "venze_lang";
/** Number and date formats per language (money keeps the region's currency). */
export const LOCALE: Record<Lang, string> = { es: "es-PE", en: "en-US", pt: "pt-BR" };

const DICT: Record<Exclude<Lang, "es">, Record<string, string>> = { en: EN, pt: PT };

export function isLang(x: unknown): x is Lang {
  return x === "es" || x === "en" || x === "pt";
}

/** The best of our languages for an Accept-Language header. */
export function langFromHeader(h: string | null | undefined): Lang {
  for (const part of (h ?? "").split(",")) {
    const code = part.trim().slice(0, 2).toLowerCase();
    if (isLang(code)) return code;
  }
  return "es";
}

export type T = (s: string, vars?: Record<string, string | number>) => string;

// Keys with {placeholders} also match text that already has the values filled in, e.g. a message
// the database wrote ("Este partido es para nivel 5 a 20.") matches "Este partido es para nivel {a} a {b}.".
type Pattern = { re: RegExp; names: string[]; out: string };
const PATTERNS = new Map<Lang, Pattern[]>();
function patterns(lang: Exclude<Lang, "es">) {
  let p = PATTERNS.get(lang);
  if (!p) {
    // keys with little fixed text only match numbers: "¡Nivel 3!" yes, but "{n} equipos" must not turn "Mis equipos" into "Mis teams"
    p = Object.entries(DICT[lang]).filter(([k]) => /\{\w+\}/.test(k)).map(([k, out]) => {
      const short = k.replace(/\{\w+\}/g, "").trim().length < 10;
      const names: string[] = [];
      const src = k.split(/(\{\w+\})/).map((part) => {
        const m = /^\{(\w+)\}$/.exec(part);
        if (m) { names.push(m[1]); return short ? "(\\d+(?:[.,]\\d+)?)" : "(.+?)"; }
        return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      }).join("");
      return { re: new RegExp(`^${src}$`), names, out };
    });
    PATTERNS.set(lang, p);
  }
  return p;
}

function fill(text: string, vars: Record<string, string | number>) {
  let out = text;
  for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v));
  return out;
}

/** t("Hola, {name}", { name }) → the text in this language, with {placeholders} filled in. */
export function translator(lang: Lang): T {
  const d = lang === "es" ? null : DICT[lang];
  return (s, vars) => {
    if (!s) return s;
    let out = d?.[s];
    if (out == null && d && !vars) {
      for (const p of patterns(lang as Exclude<Lang, "es">)) {
        const m = p.re.exec(s);
        if (m) { out = fill(p.out, Object.fromEntries(p.names.map((n, i) => [n, m[i + 1]]))); break; }
      }
    }
    return vars ? fill(out ?? s, vars) : (out ?? s);
  };
}
