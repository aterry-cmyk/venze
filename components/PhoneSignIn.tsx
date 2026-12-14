"use client";
import { useActionState } from "react";
import { confirmVerifyCode, sendPhoneCode, sendVerifyCode, verifyPhoneCode, type PhoneState } from "@/app/actions/auth";
import { Submit } from "@/components/Form";
import { useT } from "@/components/I18n";

/** Number → texted code → in. One screen, two steps. `verify` adds a phone to an account that's already signed in. */
export function PhoneSignIn({ next, verify: adding }: { next?: string; verify?: boolean }) {
  const [sent, send] = useActionState(adding ? sendVerifyCode : sendPhoneCode, undefined as PhoneState);
  const [checked, verify] = useActionState(adding ? confirmVerifyCode : verifyPhoneCode, undefined as PhoneState);
  const t = useT();
  const phone = checked?.sent ?? sent?.sent;
  if (!phone) {
    return (
      <form action={send} className="stack mt16">
        <div className="field"><label htmlFor="phone">{t("Celular")}</label>
          <input className="input" id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+51 999 888 777" required />
          <span className="t12 mut2">{t("Con el código de tu país (+51, +1, +57, +55 o +503). Te enviamos un código de 6 dígitos por SMS.")}</span></div>
        {sent?.error && <p className="err" role="alert">{t(sent.error)}</p>}
        <Submit pending={t("Enviando…")}>{t("Envíame el código")}</Submit>
      </form>
    );
  }
  return (
    <form action={verify} className="stack mt16">
      <input type="hidden" name="phone" value={phone} />
      {next && <input type="hidden" name="next" value={next} />}
      <p className="t14 mut">{t("Enviamos un código a")} <b className="tx">{phone}</b>.</p>
      <div className="field"><label htmlFor="code">{t("Código")}</label>
        <input className="input otp" id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="••••••" autoFocus required /></div>
      {checked?.error && <p className="err" role="alert">{t(checked.error)}</p>}
      <Submit pending={t("Verificando…")}>{adding ? t("Verificar") : t("Entrar")}</Submit>
      <a href={`${adding ? "/verify-phone" : "/login/phone"}${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="center t14 mut">{t("Usar otro número")}</a>
    </form>
  );
}
