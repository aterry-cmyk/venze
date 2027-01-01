// Records the website translator's answers for a few texts; the app's I18nTests must give the same. Run: npx -y tsx ios/scripts/i18n-golden.ts
import { translator } from "../../lib/i18n";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
const cases = ["Canchas", "3/8 equipos", "x/8 equipos", "Este partido es para nivel 5 a 20.", "¡Nivel 3!", "Mis equipos", "Necesitas tener 13 años o más para usar Venze.",
  "Correo o contraseña incorrectos.", "Texto que no existe", "", "Campeonatos", "Ranking", "Deslinde aceptado. Ya estás en el equipo del evento.", "Nivel 12", "Hola, 5", "Tú · 3", "1 partido por jugar"];
const out: Record<string, { en: string; pt: string }> = {};
for (const c of cases) out[c] = { en: translator("en")(c), pt: translator("pt")(c) };
writeFileSync(join(__dirname, "../VenzeKit/Tests/VenzeKitTests/i18n-golden.json"), JSON.stringify(out, null, 1) + "\n");
