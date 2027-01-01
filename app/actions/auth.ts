"use server";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { REF_COOKIE } from "@/lib/invite";
import { db } from "@/lib/supabase/server";
import type { FormState } from "@/components/Form";
import { passwordProblem } from "@/lib/password";
import { safeNext } from "@/lib/safe-next";
import { normalizePhone } from "@/lib/phone";
import { placeFrom } from "@/lib/areas/check";
import { signInOnly } from "@/lib/sign-in-only";
import { finishSetup } from "@/lib/setup";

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
  if (signInOnly()) return { error: "Esta versión es solo para entrar con una cuenta." };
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
  if (signInOnly()) return { error: "Esta versión es solo para entrar con una cuenta." };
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

export async function oauth(_: FormState, f: FormData): Promise<FormState> {
  const provider = str(f, "provider");
  if (provider !== "google" && provider !== "apple" && provider !== "facebook") return { error: "Elige cómo entrar." };
  const supabase = await db();
  const next = safeNext(str(f, "next"));
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider, options: { redirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) return { error: "Ese inicio de sesión no está disponible ahora. Prueba otra forma." };
  redirect(data.url);
}

export type PhoneState = { error?: string; sent?: string } | undefined;

/** Text a 6-digit code. Creates the account on first use; onboarding follows. */
export async function sendPhoneCode(_: PhoneState, f: FormData): Promise<PhoneState> {
  const phone = normalizePhone(str(f, "phone"));
  if (!phone) return { error: "Escribe tu número con el código de tu país: +51 Perú, +1 EE. UU., +57 Colombia, +55 Brasil, +503 El Salvador." };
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

/** Players who joined with Apple, Google, Facebook or email add and confirm their phone once. */
export async function sendVerifyCode(_: PhoneState, f: FormData): Promise<PhoneState> {
  const phone = normalizePhone(str(f, "phone"));
  if (!phone) return { error: "Escribe tu número con el código de tu país: +51 Perú, +1 EE. UU., +57 Colombia, +55 Brasil, +503 El Salvador." };
  const supabase = await db();
  const { error } = await supabase.auth.updateUser({ phone });
  if (error) {
    if (error.status === 429) return { error: "Demasiados códigos. Espera un minuto e intenta de nuevo." };
    if (/already|registered|exists/i.test(error.message)) return { error: "Ese número ya está en otra cuenta de Venze." };
    return { error: "No pudimos enviar el SMS a ese número. Revísalo e intenta de nuevo." };
  }
  return { sent: phone };
}

export async function confirmVerifyCode(_: PhoneState, f: FormData): Promise<PhoneState> {
  const phone = normalizePhone(str(f, "phone"));
  const token = str(f, "code").replace(/\D/g, "");
  if (!phone) return { error: "Empieza de nuevo con tu número." };
  if (token.length !== 6) return { sent: phone, error: "Escribe el código de 6 dígitos." };
  const supabase = await db();
  const { error } = await supabase.auth.verifyOtp({ phone, token, type: "phone_change" });
  if (error) return { sent: phone, error: "Ese código es incorrecto o venció. Revísalo o pide otro." };
  redirect(safeNext(str(f, "next"), "/onboarding"));
}

/** The new onboarding: every answer at once, then the tutorial. The checks and saving live in lib/setup.ts, shared
 *  with the iPhone app's endpoint. */
export async function onboardFlow(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/welcome");
  const place = placeFrom(f);
  if (!place.ok) return { error: place.error };
  const list = (k: string) => f.getAll(k).map((v) => String(v).trim()).filter(Boolean);
  const jar = await cookies();
  const r = await finishSetup(supabase, auth.user.id, {
    name: str(f, "name"), birth: str(f, "birth"), country: place.country, state: place.state, area: place.area,
    position: str(f, "position"), foot: str(f, "foot"), category: str(f, "category") || null, schoolTeam: str(f, "school_team") || null,
    favClub: str(f, "fav_club") || null, favNational: str(f, "fav_national") || null, favPlayers: list("fav_players"), playAreas: list("play_areas"),
    avatarPath: str(f, "avatar") || null, invitedBy: jar.get(REF_COOKIE)?.value ?? null,
  });
  if (!r.ok) return { error: r.error };
  jar.delete(REF_COOKIE);
  redirect("/feed?welcome=1");
}
