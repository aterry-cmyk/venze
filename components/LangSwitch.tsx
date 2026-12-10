"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { LANGS } from "@/lib/i18n";
import { setLang } from "@/app/actions/lang";
import { useLang, useT } from "./I18n";

/** ES · EN · PT */
export function LangSwitch({ full }: { full?: boolean }) {
  const lang = useLang(), t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className={`langsw${pending ? " busy" : ""}`} role="group" aria-label={t("Idioma")}>
      {LANGS.map((l) => (
        <button key={l.id} type="button" className={l.id === lang ? "on" : ""} aria-pressed={l.id === lang}
          onClick={() => start(async () => { await setLang(l.id); router.refresh(); })}>{full ? l.label : l.short}</button>
      ))}
    </div>
  );
}
