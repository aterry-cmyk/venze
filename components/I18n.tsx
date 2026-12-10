"use client";
import { createContext, useContext, useEffect, useMemo } from "react";
import { translator, type Lang, type T } from "@/lib/i18n";

const Ctx = createContext<{ lang: Lang; t: T }>({ lang: "es", t: translator("es") });

/** Gives client components the visitor's language; set once near the root. */
export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  const value = useMemo(() => ({ lang, t: translator(lang) }), [lang]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** const t = useT(); t("Organizar") */
export function useT() {
  return useContext(Ctx).t;
}
export function useLang() {
  return useContext(Ctx).lang;
}
