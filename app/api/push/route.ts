import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { PushRequest, deliver, vapid } from "@/lib/push";
import { apnsConfig, deliverIos } from "@/lib/apns";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/env";
import type { Database } from "@/lib/database.types";

/** Called by the database (pg_net) for each notification or chat message: sends it to the player's devices. */
export async function POST(req: Request) {
  const key = process.env.PUSH_KEY, given = req.headers.get("x-push-key") ?? "";
  if (!key || given.length !== key.length || !timingSafeEqual(Buffer.from(given), Buffer.from(key))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const parsed = PushRequest.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad request" }, { status: 400 });
  const r = parsed.data;
  // browsers through the VAPID keys, iPhones through the Apple push key: each works once its keys are set
  const [keys, apple] = [vapid(), r.ios.length ? await apnsConfig() : null];
  if (!keys && !apple) return Response.json({ error: "push is not set up" }, { status: 503 });
  const web = keys && r.subs.length ? await deliver(r, keys) : { sent: 0, gone: [] as string[] };
  const ios = apple ? await deliverIos(r, apple) : { sent: 0, gone: [] as string[] };
  if (web.gone.length || ios.gone.length) {
    const db = createClient<Database>(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
    if (web.gone.length) {
      const { error } = await db.rpc("push_gone", { p_key: key, p_endpoints: web.gone });
      if (error) console.error("push_gone failed:", error.code);
    }
    if (ios.gone.length) {
      const { error } = await db.rpc("ios_gone", { p_key: key, p_tokens: ios.gone });
      if (error) console.error("ios_gone failed:", error.code);
    }
  }
  return Response.json({ sent: web.sent + ios.sent, gone: web.gone.length + ios.gone.length });
}
