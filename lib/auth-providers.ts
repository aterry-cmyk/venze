import { cacheLife } from "next/cache";
import { SUPABASE_KEY, SUPABASE_URL } from "./supabase/env";

export type Providers = { google: boolean; apple: boolean; facebook: boolean; phone: boolean; email: boolean };

/** Which sign-in methods are switched on in Supabase Auth, so we only show buttons that work. */
export async function authProviders(): Promise<Providers> {
  "use cache";
  cacheLife("minutes");
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } });
    if (!res.ok) throw new Error(String(res.status));
    const ext = ((await res.json()) as { external?: Record<string, boolean> }).external ?? {};
    return { google: !!ext.google, apple: !!ext.apple, facebook: !!ext.facebook, phone: !!ext.phone, email: ext.email !== false };
  } catch (e) {
    console.error("auth settings lookup failed:", e);
    return { google: false, apple: false, facebook: false, phone: false, email: true };
  }
}

/** Sign-up is through Apple, Google, Facebook or a phone; email is only offered while none of those is switched on. */
export function socialOrPhone(p: Providers) {
  return p.apple || p.google || p.facebook || p.phone;
}
