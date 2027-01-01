// Records the website translator's answers for a few texts; the app's I18nTests must give the same. Run: npx -y tsx ios/scripts/i18n-golden.ts
import { translator } from "../../lib/i18n";
import { noteToSpanish, toSpanish } from "../../lib/db-messages";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
const cases = ["Canchas", "3/8 equipos", "x/8 equipos", "Este partido es para nivel 5 a 20.", "¡Nivel 3!", "Mis equipos", "Necesitas tener 13 años o más para usar Venze.",
  "Correo o contraseña incorrectos.", "Texto que no existe", "", "Campeonatos", "Ranking", "Deslinde aceptado. Ya estás en el equipo del evento.", "Nivel 12", "Hola, 5", "Tú · 3", "1 partido por jugar"];
const out: Record<string, { en: string; pt: string }> = {};
for (const c of cases) out[c] = { en: translator("en")(c), pt: translator("pt")(c) };
// notices as the push and the notices page show them, and database errors as the app's messages show them
const notes = ["El Bacan wants to join QA Night Shift", "Nuevo jugador en QA Night Shift", "QA Bravo liked your clip", "Level 1!", "Result confirmed: 2–1", "Points are in.", "QA Bravo entró con tu enlace."];
const note: Record<string, { en: string; pt: string; es: string }> = {};
for (const c of notes) note[c] = { es: translator("es")(noteToSpanish(c) ?? c), en: translator("en")(noteToSpanish(c) ?? c), pt: translator("pt")(noteToSpanish(c) ?? c) };
const errs = ["Bruno is already on another roster.", "Necesitas tener 13 años o más para usar Venze."];
const db: Record<string, string> = {};
for (const c of errs) db[c] = toSpanish(c);
writeFileSync(join(__dirname, "../VenzeKit/Tests/VenzeKitTests/i18n-golden.json"), JSON.stringify({ ...out, __notes: note, __db: db }, null, 1) + "\n");
