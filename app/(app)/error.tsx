"use client";
import { useEffect } from "react";
import Link from "next/link";
import { BT } from "@/components/ui";
import { useT } from "@/components/I18n";

/** Something failed to load: say so plainly and offer a retry, never an empty screen pretending there's no data. */
export default function ScreenError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="page center errscreen">
      <BT size={40}>{t("FUERA DE JUEGO")}</BT>
      <p className="t15 mut mt12">{t("Esta pantalla no cargó. Revisa tu conexión e intenta de nuevo.")}</p>
      {error.digest && <p className="t12 mut2 mt8">Reference {error.digest}</p>}
      <div className="stack mt24">
        <button className="btn pri" onClick={reset}>{t("Intentar de nuevo")}</button>
        <Link href="/feed" className="btn sec">{t("Volver al inicio")}</Link>
      </div>
    </main>
  );
}
