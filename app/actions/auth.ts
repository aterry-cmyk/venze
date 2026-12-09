"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { db } from "@/lib/supabase/server";
import type { FormState } from "@/components/Form";
import { passwordProblem } from "@/lib/password";
import { safeNext } from "@/lib/safe-next";
import { normalizePhone } from "@/lib/phone";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
async function origin() {
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}
export async function signIn(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { error } = await supabase.auth.signInWithPassword({ email: str(f, "email"), password: String(f.get("password") ?? "") });
  if (error) return { error: error.message.includes("confirm") ? "Confirm your email first. Check your inbox." : "Wrong email or password." };
  redirect(safeNext(str(f, "next")));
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
    email: str(f, "email"), options: { shouldCreateUser: false, emailRedirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(safeNext(str(f, "next")))}` },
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
  redirect("/how?first=1");
}

/** Google or Apple: Supabase sends the player to the provider and back to /auth/callback. */
export async function oauth(_: FormState, f: FormData): Promise<FormState> {
  const provider = str(f, "provider");
  if (provider !== "google" && provider !== "apple") return { error: "Pick a way to sign in." };
  const supabase = await db();
  const next = safeNext(str(f, "next"));
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider, options: { redirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) return { error: `${provider === "google" ? "Google" : "Apple"} sign-in isn't available right now. Try another way.` };
  redirect(data.url);
}

export type PhoneState = { error?: string; sent?: string } | undefined;

/** Text a 6-digit code. Creates the account on first use; onboarding follows. */
export async function sendPhoneCode(_: PhoneState, f: FormData): Promise<PhoneState> {
  const phone = normalizePhone(str(f, "phone"));
  if (!phone) return { error: "Enter your number with the country code, like +1 305 555 0123." };
  const supabase = await db();
  const { error } = await supabase.auth.signInWithOtp({ phone });
  if (error) return { error: error.status === 429 ? "Too many codes. Wait a minute and try again." : "We couldn't text that number. Check it and try again." };
  return { sent: phone };
}

export async function verifyPhoneCode(_: PhoneState, f: FormData): Promise<PhoneState> {
  const phone = normalizePhone(str(f, "phone"));
  const token = str(f, "code").replace(/\D/g, "");
  if (!phone) return { error: "Start again with your number." };
  if (token.length !== 6) return { sent: phone, error: "Enter the 6-digit code." };
  const supabase = await db();
  const { error } = await supabase.auth.verifyOtp({ phone, token, type: "sms" });
  if (error) return { sent: phone, error: "That code is wrong or expired. Check it or send a new one." };
  redirect(safeNext(str(f, "next")));
}
