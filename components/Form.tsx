"use client";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

export type FormState = { error?: string; ok?: string } | undefined;
type Action = (prev: FormState, data: FormData) => Promise<FormState>;

/** A form bound to a server action; shows the rule message the server returns. */
export function Form({ action, children, className = "stack" }: { action: Action; children: React.ReactNode; className?: string }) {
  const [state, run] = useActionState(action, undefined);
  return (
    <form action={run} className={className}>
      {children}
      {state?.error && <p className="err" role="alert">{state.error}</p>}
      {state?.ok && <p className="okmsg" role="status">{state.ok}</p>}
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
