"use client";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { LANGS } from "@/lib/i18n";
import { setLang } from "@/app/actions/lang";
import { useLang, useT } from "./I18n";

/** ES · EN · PT */
export function LangSwitch({ full }: { full?: boolean }) {
  const lang = useLang(), t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  // the tapped language lights up at once, while the app reloads its words
  const [shown, setShown] = useOptimistic(lang);
  return (
    <div className={`langsw${pending ? " busy" : ""}`} role="group" aria-label={t("Idioma")}>
      {LANGS.map((l) => (
        <button key={l.id} type="button" className={l.id === shown ? "on" : ""} aria-pressed={l.id === shown}
          onClick={() => start(async () => { setShown(l.id); await setLang(l.id); router.refresh(); })}>{full ? l.label : l.short}</button>
      ))}
    </div>
  );
}
