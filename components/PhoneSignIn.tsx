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
        <div className="field"><label htmlFor="phone">Mobile number</label>
          <input className="input" id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+1 305 555 0123" required />
          <span className="t12 mut2">Include your country code. We text you a 6-digit code; standard rates may apply.</span></div>
        {sent?.error && <p className="err" role="alert">{sent.error}</p>}
        <Submit pending="Sending…">Text me a code</Submit>
      </form>
    );
  }
  return (
    <form action={verify} className="stack mt16">
      <input type="hidden" name="phone" value={phone} />
      {next && <input type="hidden" name="next" value={next} />}
      <p className="t14 mut">We texted a code to <b className="tx">{phone}</b>.</p>
      <div className="field"><label htmlFor="code">Code</label>
        <input className="input otp" id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="••••••" autoFocus required /></div>
      {checked?.error && <p className="err" role="alert">{checked.error}</p>}
      <Submit pending="Checking…">Sign in</Submit>
      <a href={`/login/phone${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="center t14 mut">Use a different number</a>
    </form>
  );
}
