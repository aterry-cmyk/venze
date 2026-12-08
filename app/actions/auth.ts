"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { db } from "@/lib/supabase/server";
import type { FormState } from "@/components/Form";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
async function origin() {
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}
export function passwordProblem(p: string) {
  if (p.length < 8) return "Use at least 8 characters.";
  if (!/[a-zA-Z]/.test(p) || !/[0-9]/.test(p)) return "Use letters and at least one number.";
  return null;
}

export async function signIn(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { error } = await supabase.auth.signInWithPassword({ email: str(f, "email"), password: String(f.get("password") ?? "") });
  if (error) return { error: error.message.includes("confirm") ? "Confirm your email first. Check your inbox." : "Wrong email or password." };
  redirect("/play");
}

export async function signUp(_: FormState, f: FormData): Promise<FormState> {
  const email = str(f, "email");
  const password = String(f.get("password") ?? "");
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Enter your email." };
  const p = passwordProblem(password);
  if (p) return { error: p };
  const supabase = await db();
  const { data, error } = await supabase.auth.signUp({
    email, password, options: { emailRedirectTo: `${await origin()}/auth/callback?next=/onboarding` },
  });
  if (error) return { error: error.status === 429 ? "Too many sign-ups right now. Try again in a few minutes." : "We couldn't create your account. Try again." };
  if (data.session) redirect("/onboarding");
  return { ok: "Check your email to confirm your account." };
}

export async function sendLink(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  await supabase.auth.signInWithOtp({
    email: str(f, "email"), options: { shouldCreateUser: false, emailRedirectTo: `${await origin()}/auth/callback?next=/play` },
  });
  return { ok: "If that email has an account, a sign-in link is on its way." };
}

export async function sendReset(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  await supabase.auth.resetPasswordForEmail(str(f, "email"), { redirectTo: `${await origin()}/auth/callback?next=/reset` });
  return { ok: "If that email has an account, a reset link is on its way." };
}

export async function setPassword(_: FormState, f: FormData): Promise<FormState> {
  const password = String(f.get("password") ?? "");
  const p = passwordProblem(password);
  if (p) return { error: p };
  const supabase = await db();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "That link has expired. Ask for a new one." };
  redirect("/play");
}

export async function onboard(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { error } = await supabase.rpc("complete_onboarding", {
    p_handle: str(f, "handle"), p_display_name: str(f, "name"), p_position: str(f, "position"),
    p_foot: str(f, "foot"), p_area: str(f, "area"), p_birth_date: str(f, "birth"),
  });
  if (error) return { error: error.code === "P0001" ? error.message : "That didn't save. Try again." };
  redirect("/play");
}
