import { cacheLife } from "next/cache";
import { SUPABASE_KEY, SUPABASE_URL } from "./supabase/env";

export type Providers = { google: boolean; apple: boolean; phone: boolean; email: boolean };

/** Which sign-in methods are switched on in Supabase Auth, so we only show buttons that work. */
export async function authProviders(): Promise<Providers> {
  "use cache";
  cacheLife("minutes");
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } });
    if (!res.ok) throw new Error(String(res.status));
    const ext = ((await res.json()) as { external?: Record<string, boolean> }).external ?? {};
    return { google: !!ext.google, apple: !!ext.apple, phone: !!ext.phone, email: ext.email !== false };
  } catch (e) {
    console.error("auth settings lookup failed:", e);
    return { google: false, apple: false, phone: false, email: true };
  }
}
