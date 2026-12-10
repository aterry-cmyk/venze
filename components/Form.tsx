"use client";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { useT } from "./I18n";

export type FormState = { error?: string; ok?: string } | undefined;
type Action = (prev: FormState, data: FormData) => Promise<FormState>;

/** A form bound to a server action; shows the rule message the server returns. */
export function Form({ action, children, className = "stack" }: { action: Action; children: React.ReactNode; className?: string }) {
  const [state, run] = useActionState(action, undefined);
  const t = useT(); // action messages are written in Spanish and shown in the player's language
  return (
    <form action={run} className={className}>
      {children}
      {state?.error && <p className="err" role="alert">{t(state.error)}</p>}
      {state?.ok && <p className="okmsg" role="status">{t(state.ok)}</p>}
    </form>
  );
}

export function Submit({ children, kind = "pri", small, pending: pendingText }: { children: React.ReactNode; kind?: "pri" | "sec"; small?: boolean; pending?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={`btn ${kind}${small ? " sm inline" : ""}`} disabled={pending}>
      {pending ? pendingText ?? "…" : children}
    </button>
  );
}
