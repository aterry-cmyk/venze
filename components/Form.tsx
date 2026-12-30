"use client";
import { useActionState, useEffect } from "react";
import { openInBrowser } from "./NativeBridge";
import { useFormStatus } from "react-dom";
import { useT } from "./I18n";

/** `open`: a sign-in page the iPhone app shows in the phone's browser (see lib/native.ts). */
export type FormState = { error?: string; ok?: string; open?: string } | undefined;
type Action = (prev: FormState, data: FormData) => Promise<FormState>;

/** A form bound to a server action; shows the rule message the server returns. */
/** `confirm` asks first (in the player's language) for actions that can't be undone. */
export function Form({ action, children, className = "stack", confirm: ask }: { action: Action; children: React.ReactNode; className?: string; confirm?: string }) {
  const [state, run] = useActionState(action, undefined);
  const t = useT(); // action messages are written in Spanish and shown in the player's language
  useEffect(() => { if (state?.open) openInBrowser(state.open); }, [state]);
  return (
    <form action={run} className={className} onSubmit={ask ? (e) => { if (!window.confirm(t(ask))) e.preventDefault(); } : undefined}>
      {children}
      {state?.error && <p className="err" role="alert">{t(state.error)}</p>}
      {state?.ok && <p className="okmsg" role="status">{t(state.ok)}</p>}
    </form>
  );
}

export function Submit({ children, kind = "pri", small, pending: pendingText }: { children: React.ReactNode; kind?: "pri" | "sec" | "danger"; small?: boolean; pending?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={`btn ${kind === "danger" ? "sec danger" : kind}${small ? " sm inline" : ""}`} disabled={pending} aria-busy={pending || undefined}>
      <BusyLabel busy={pending} text={pendingText}>{children}</BusyLabel>
    </button>
  );
}

/** A button label that hands over to a small spinner (and the pending words) while busy. Both sit in one cell, so the
 *  button keeps its width; put aria-busy on the button so it keeps its colour. */
export function BusyLabel({ busy, text, children }: { busy: boolean; text?: string; children: React.ReactNode }) {
  return (
    <span className="btn-l">
      <span aria-hidden={busy || undefined}>{children}</span>
      <span className="btn-busy" aria-hidden={!busy || undefined}><i className="spin" />{text}</span>
    </span>
  );
}
