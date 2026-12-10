"use client";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { useT } from "./I18n";

export type FormState = { error?: string; ok?: string } | undefined;
type Action = (prev: FormState, data: FormData) => Promise<FormState>;

/** A form bound to a server action; shows the rule message the server returns. */
/** `confirm` asks first (in the player's language) for actions that can't be undone. */
export function Form({ action, children, className = "stack", confirm: ask }: { action: Action; children: React.ReactNode; className?: string; confirm?: string }) {
  const [state, run] = useActionState(action, undefined);
  const t = useT(); // action messages are written in Spanish and shown in the player's language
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
    <button type="submit" className={`btn ${kind === "danger" ? "sec danger" : kind}${small ? " sm inline" : ""}`} disabled={pending}>
      {pending ? pendingText ?? "…" : children}
    </button>
  );
}
