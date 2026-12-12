"use client";
import { useActionState } from "react";
import { tryModerator, type TryState } from "@/app/actions/moderated";
import { BusyLabel } from "./Form";
import { useT } from "./I18n";

/** Staff: type a message and see whether the AI moderator would let it through, and why. */
export function TryModerator() {
  const t = useT();
  const [state, action, busy] = useActionState<TryState, FormData>(tryModerator, undefined);
  return (
    <form action={action} className="card pad stack mt8">
      <div className="b t15">{t("Probar el moderador")}</div>
      <textarea className="input" name="text" maxLength={500} rows={2} placeholder={t("Escribe un mensaje como lo haría un jugador")} />
      <label className="row g8 t14"><input type="checkbox" name="minors" value="1" className="check" /> {t("En una conversación con menores de 16")}</label>
      <button className="btn sec" disabled={busy} aria-busy={busy || undefined}><BusyLabel busy={busy} text={t("Revisando…")}>{t("Probar")}</BusyLabel></button>
      {state?.error && <p className="err">{t(state.error)}</p>}
      {state?.verdict && (
        <p className="t14"><b className={state.verdict === "Pasa" ? "acc" : ""}>{t(state.verdict)}</b>{state.detail ? ` · ${t(state.detail)}` : ""}</p>
      )}
    </form>
  );
}
