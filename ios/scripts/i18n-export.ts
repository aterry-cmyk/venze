// Writes the website's English and Portuguese dictionaries for the iPhone app, so both use the same texts.
// Run: npm run ios:i18n (tests/ios-i18n.test.ts fails if the app's copy is out of date).
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { EN } from "../../lib/i18n/en";
import { PT } from "../../lib/i18n/pt";
import { EXACT, NOTE_EXACT, NOTE_PATTERNS, PATTERNS } from "../../lib/db-messages";

/** Older English database messages and notices, turned into Spanish before translating (lib/db-messages.ts):
 *  each pattern as its regex source and a template with $1, $2… where the captured parts go. */
function patterns(list: [RegExp, (...m: string[]) => string][]) {
  return list.map(([re, fn]) => [re.source, fn(...Array.from({ length: 9 }, (_, i) => `\u0000${i + 1}`)).replace(/\u0000(\d)/g, "$$$1")]);
}

export const OUT = join(__dirname, "../VenzeKit/Sources/VenzeKit/Resources/i18n.json");
export function exported() {
  const sort = (d: Record<string, string>) => Object.fromEntries(Object.entries(d).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  const db = { exact: sort(EXACT), patterns: patterns(PATTERNS), noteExact: sort(NOTE_EXACT), notePatterns: patterns(NOTE_PATTERNS) };
  // keys with {placeholders} in the website's own order: when several match a message, the first one wins (lib/i18n)
  const order = (d: Record<string, string>) => Object.keys(d).filter((k) => /\{\w+\}/.test(k));
  return JSON.stringify({ en: sort(EN), pt: sort(PT), order: { en: order(EN), pt: order(PT) }, db }, null, 1) + "\n";
}
if (require.main === module) { writeFileSync(OUT, exported()); console.log("wrote", OUT); }
