"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { db } from "@/lib/supabase/server";
import type { FormState } from "@/components/Form";
import { passwordProblem } from "@/lib/password";
import { safeNext } from "@/lib/safe-next";
import { friendly } from "@/lib/errors";
import { normalizePhone } from "@/lib/phone";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
async function origin() {
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}
export async function signIn(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { error } = await supabase.auth.signInWithPassword({ email: str(f, "email"), password: String(f.get("password") ?? "") });
  if (error) return { error: error.message.includes("confirm") ? "Primero confirma tu correo. Revisa tu bandeja." : "Correo o contraseña incorrectos." };
  redirect(safeNext(str(f, "next")));
}

export async function signUp(_: FormState, f: FormData): Promise<FormState> {
  const email = str(f, "email");
  const password = String(f.get("password") ?? "");
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Ingresa tu correo." };
  const p = passwordProblem(password);
  if (p) return { error: p };
  const supabase = await db();
  const next = safeNext(str(f, "next"), "");
  const onboarding = next ? `/onboarding?next=${encodeURIComponent(next)}` : "/onboarding";
  const { data, error } = await supabase.auth.signUp({
    email, password, options: { emailRedirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(onboarding)}` },
  });
  if (error) return { error: error.status === 429 ? "Demasiados registros ahora. Intenta en unos minutos." : "No pudimos crear tu cuenta. Inténtalo de nuevo." };
  if (data.session) redirect(onboarding);
  return { ok: "Revisa tu correo para confirmar tu cuenta." };
}

export async function sendLink(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  await supabase.auth.signInWithOtp({
    email: str(f, "email"), options: { shouldCreateUser: false, emailRedirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(safeNext(str(f, "next")))}` },
  });
  return { ok: "Si ese correo tiene cuenta, te llegará un enlace para entrar." };
}

export async function sendReset(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  await supabase.auth.resetPasswordForEmail(str(f, "email"), { redirectTo: `${await origin()}/auth/callback?next=/reset` });
  return { ok: "Si ese correo tiene cuenta, te llegará un enlace para cambiar la contraseña." };
}

export async function setPassword(_: FormState, f: FormData): Promise<FormState> {
  const password = String(f.get("password") ?? "");
  const p = passwordProblem(password);
  if (p) return { error: p };
  const supabase = await db();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "Ese enlace venció. Pide uno nuevo." };
  redirect("/feed");
}

export async function onboard(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { error } = await supabase.rpc("complete_onboarding", {
    p_handle: str(f, "handle"), p_display_name: str(f, "name"), p_position: str(f, "position"),
    p_foot: str(f, "foot"), p_area: str(f, "area"), p_birth_date: str(f, "birth"),
  });
  if (error) return { error: friendly(error, "No se guardó. Inténtalo de nuevo.") };
  if (str(f, "fav_club") || str(f, "fav_national")) {
    const { error: e2 } = await supabase.rpc("set_fav_teams", { p_club: str(f, "fav_club") || null, p_national: str(f, "fav_national") || null });
    if (e2) console.error("favourite teams not saved:", e2.code, e2.message);
  }
  const next = safeNext(str(f, "next"), "");
  redirect(next || "/how?first=1");
}

/** Google or Apple: Supabase sends the player to the provider and back to /auth/callback. */
export async function oauth(_: FormState, f: FormData): Promise<FormState> {
  const provider = str(f, "provider");
  if (provider !== "google" && provider !== "apple") return { error: "Elige cómo entrar." };
  const supabase = await db();
  const next = safeNext(str(f, "next"));
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider, options: { redirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) return { error: `El inicio con ${provider === "google" ? "Google" : "Apple"} no está disponible ahora. Prueba otra forma.` };
  redirect(data.url);
}

export type PhoneState = { error?: string; sent?: string } | undefined;

/** Text a 6-digit code. Creates the account on first use; onboarding follows. */
export async function sendPhoneCode(_: PhoneState, f: FormData): Promise<PhoneState> {
  const phone = normalizePhone(str(f, "phone"));
  if (!phone) return { error: "Escribe tu número con código de país, por ejemplo +51 999 888 777." };
  const supabase = await db();
  const { error } = await supabase.auth.signInWithOtp({ phone });
  if (error) return { error: error.status === 429 ? "Demasiados códigos. Espera un minuto e intenta de nuevo." : "No pudimos enviar el SMS a ese número. Revísalo e intenta de nuevo." };
  return { sent: phone };
}

export async function verifyPhoneCode(_: PhoneState, f: FormData): Promise<PhoneState> {
  const phone = normalizePhone(str(f, "phone"));
  const token = str(f, "code").replace(/\D/g, "");
  if (!phone) return { error: "Empieza de nuevo con tu número." };
  if (token.length !== 6) return { sent: phone, error: "Escribe el código de 6 dígitos." };
  const supabase = await db();
  const { error } = await supabase.auth.verifyOtp({ phone, token, type: "sms" });
  if (error) return { sent: phone, error: "Ese código es incorrecto o venció. Revísalo o pide otro." };
  redirect(safeNext(str(f, "next")));
}
