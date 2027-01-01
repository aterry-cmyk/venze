// API keys: a key pasted in the console (Ajustes → Integraciones) wins; otherwise the Vercel variable.
// Server only. The console never shows a key back; the server reads them with INGEST_KEY.
import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "./supabase/env";
import type { Database } from "./database.types";

export const BOX_KEYS = ["ANTHROPIC_API_KEY", "OPENAI_API_KEY", "YOUTUBE_API_KEY", "GOOGLE_MAPS_API_KEY", "META_ACCESS_TOKEN", "META_IG_USER_ID", "META_IG_USERNAME", "APNS_KEY_ID", "APNS_KEY_P8"] as const;
/** The Instagram connection: saved together by "Conectar Instagram", never pasted one by one. */
export const META_KEYS = ["META_ACCESS_TOKEN", "META_IG_USER_ID", "META_IG_USERNAME"] as const;
export type BoxKey = (typeof BOX_KEYS)[number];
export const isBoxKey = (x: string): x is BoxKey => (BOX_KEYS as readonly string[]).includes(x);

/** The keys saved in the console, read once per request. */
const saved = cache(async (): Promise<Partial<Record<BoxKey, string>>> => {
  const ingest = process.env.INGEST_KEY;
  if (!ingest || !SUPABASE_URL) return {};
  const sb = createClient<Database>(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
  const { data, error } = await sb.rpc("app_keys", { p_key: ingest });
  if (error) { console.error("app_keys failed:", error.code); return {}; }
  return (data ?? {}) as Partial<Record<BoxKey, string>>;
});

export async function appKey(name: BoxKey): Promise<string | undefined> {
  return (await saved())[name] || process.env[name] || undefined;
}

/**
 * Asks the provider whether a key works, with a free call. "bad" means the provider refused it;
 * "unknown" means we couldn't tell (network, or a provider without a free check) and the key is kept.
 */
export async function checkKey(name: BoxKey, key: string, fetcher: typeof fetch = fetch): Promise<"ok" | "bad" | "unknown"> {
  const req: Record<BoxKey, [string, RequestInit] | null> = {
    ANTHROPIC_API_KEY: ["https://api.anthropic.com/v1/models?limit=1", { headers: { "x-api-key": key, "anthropic-version": "2023-06-01" } }],
    OPENAI_API_KEY: ["https://api.openai.com/v1/models", { headers: { authorization: `Bearer ${key}` } }],
    YOUTUBE_API_KEY: [`https://www.googleapis.com/youtube/v3/i18nRegions?part=snippet&hl=es&key=${encodeURIComponent(key)}`, {}],
    GOOGLE_MAPS_API_KEY: null,   // every Places request is billed: no free check
    META_ACCESS_TOKEN: null, META_IG_USER_ID: null, META_IG_USERNAME: null,   // checked as a set when connecting
    APNS_KEY_ID: null, APNS_KEY_P8: null,   // Apple only answers with a real device token
  };
  const r = req[name];
  if (!r) return "unknown";
  try {
    const res = await fetcher(r[0], { ...r[1], signal: AbortSignal.timeout(8000) });
    if (res.ok) return "ok";
    if (res.status === 400 || res.status === 401 || res.status === 403) return "bad";
    return "unknown";
  } catch {
    return "unknown";
  }
}
