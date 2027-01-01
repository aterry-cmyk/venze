// Writes the website's English and Portuguese dictionaries for the iPhone app, so both use the same texts.
// Run: npm run ios:i18n (tests/ios-i18n.test.ts fails if the app's copy is out of date).
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { EN } from "../../lib/i18n/en";
import { PT } from "../../lib/i18n/pt";

export const OUT = join(__dirname, "../VenzeKit/Sources/VenzeKit/Resources/i18n.json");
export function exported() {
  const sort = (d: Record<string, string>) => Object.fromEntries(Object.entries(d).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  return JSON.stringify({ en: sort(EN), pt: sort(PT) }, null, 1) + "\n";
}
if (require.main === module) { writeFileSync(OUT, exported()); console.log("wrote", OUT); }
