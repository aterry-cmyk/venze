"use client";
import { useActionState } from "react";
import { sendPhoneCode, verifyPhoneCode, type PhoneState } from "@/app/actions/auth";
import { Submit } from "@/components/Form";

/** Number → texted code → in. One screen, two steps. */
export function PhoneSignIn({ next }: { next?: string }) {
  const [sent, send] = useActionState(sendPhoneCode, undefined as PhoneState);
  const [checked, verify] = useActionState(verifyPhoneCode, undefined as PhoneState);
  const phone = checked?.sent ?? sent?.sent;
  if (!phone) {
    return (
      <form action={send} className="stack mt16">
        <div className="field"><label htmlFor="phone">Celular</label>
          <input className="input" id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+51 999 888 777" required />
          <span className="t12 mut2">Con código de país. Te enviamos un código de 6 dígitos por SMS.</span></div>
        {sent?.error && <p className="err" role="alert">{sent.error}</p>}
        <Submit pending="Enviando…">Envíame el código</Submit>
      </form>
    );
  }
  return (
    <form action={verify} className="stack mt16">
      <input type="hidden" name="phone" value={phone} />
      {next && <input type="hidden" name="next" value={next} />}
      <p className="t14 mut">Enviamos un código a <b className="tx">{phone}</b>.</p>
      <div className="field"><label htmlFor="code">Código</label>
        <input className="input otp" id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="••••••" autoFocus required /></div>
      {checked?.error && <p className="err" role="alert">{checked.error}</p>}
      <Submit pending="Verificando…">Entrar</Submit>
      <a href={`/login/phone${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="center t14 mut">Usar otro número</a>
    </form>
  );
}
