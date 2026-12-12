// The server's signature on content the AI approved. The database checks the same HMAC
// (supabase/migrations/0019_moderation.sql: mod_signed), so payloads must be built identically here and there.
import { createHmac } from "node:crypto";

export const payload = {
  message: (body: string) => `msg|${body}`,
  comment: (body: string) => `comment|${body}`,
  post: (caption: string | null, media: string | null, hidden: boolean) => `post|${caption ?? ""}|${media ?? ""}|${hidden}`,
  log: (kind: string, action: string, category: string, excerpt: string, note: string | null) => `log|${kind}|${action}|${category}|${excerpt}|${note ?? ""}`,
  hold: (post: string, reason: string) => `hold|${post}|${reason}`,
};

/** hmac-sha256(userId | payload) with MOD_SECRET, hex. Null when the server has no key (the database then refuses once enforcement is on). */
export function sign(userId: string, p: string, key = process.env.MOD_SECRET): string | null {
  if (!key) return null;
  return createHmac("sha256", key).update(`${userId}|${p}`, "utf8").digest("hex");
}
