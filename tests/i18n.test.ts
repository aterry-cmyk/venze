import { describe, expect, it } from "vitest";
import { langFromHeader, translator } from "@/lib/i18n";

describe("i18n", () => {
  it("translates exact text and fills placeholders", () => {
    const t = translator("en");
    expect(t("Partidos")).toBe("Games");
    expect(t("No hay partidos en {d} todavía", { d: "Miraflores" })).toBe("No games in Miraflores yet");
  });
  it("matches text that already has its values filled in", () => {
    expect(translator("en")("No hay partidos en Surco todavía")).toBe("No games in Surco yet");
    expect(translator("pt")("ganó {x}", { x: "A" })).toBe("A venceu");
  });
  it("never half-translates text from a short pattern", () => {
    expect(translator("en")("Mis equipos")).toBe("Mis equipos");
    expect(translator("en")("¡Nivel 3!")).toBe("Level 3!");
  });
  it("falls back to Spanish, and Spanish is untouched", () => {
    expect(translator("en")("Texto que nadie tradujo")).toBe("Texto que nadie tradujo");
    expect(translator("es")("Partidos")).toBe("Partidos");
    expect(translator("es")("Hola {n}", { n: "Ana" })).toBe("Hola Ana");
  });
  it("picks a language from the browser", () => {
    expect(langFromHeader("pt-BR,pt;q=0.9")).toBe("pt");
    expect(langFromHeader("en-US")).toBe("en");
    expect(langFromHeader("fr-FR")).toBe("es");
    expect(langFromHeader(null)).toBe("es");
  });
});

import { noteToSpanish } from "@/lib/db-messages";
describe("notifications written in English by the database", () => {
  it("come out in every language", () => {
    expect(noteToSpanish("QA Bravo liked your clip")).toBe("A QA Bravo le gustó tu clip");
    expect(translator("en")(noteToSpanish("QA Bravo liked your clip") ?? "")).toBe("QA Bravo liked your clip");
    expect(translator("pt")(noteToSpanish("Ana follows you") ?? "")).toBe("Ana começou a seguir você");
    expect(translator("en")(noteToSpanish("Ana commented") ?? "")).toBe("Ana commented on your clip");
  });
});
