"use client";
import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { redeem } from "@/app/actions/game";
import { useT } from "@/components/I18n";
import { BusyLabel } from "@/components/Form";

export function RedeemButton({ disabled }: { disabled: boolean }) {
  const router = useRouter();
  const t = useT();
  const [state, run, pending] = useActionState(async () => { const r = await redeem(); router.refresh(); return r; }, undefined);
  return (
    <div style={{ textAlign: "right" }}>
      <form action={run}><button className="btn pri sm inline" disabled={disabled || pending} aria-busy={pending || undefined}><BusyLabel busy={pending}>{t("Canjear")}</BusyLabel></button></form>
      {state?.ok && <div className="okmsg t12 mt8">{t(state.ok)}</div>}
      {state?.error && <div className="err t12 mt8">{t(state.error)}</div>}
    </div>
  );
}
