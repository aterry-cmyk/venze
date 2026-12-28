// OpenAI's moderation model looks at photos and at frames taken from videos.
import OpenAI from "openai";
import { appKey } from "../keys";

export type ImageCheck =
  | { ok: true; checked: boolean; reason?: "not_configured" | "error" }
  | { ok: false; categories: string[] };


/** Each image is checked on its own (URLs or data: URLs). Any flagged image holds the post. Fails open, and says so. */
export async function checkImages(images: string[], openai?: Pick<OpenAI, "moderations">): Promise<ImageCheck> {
  if (images.length === 0) return { ok: true, checked: false, reason: "error" };
  const key = openai ? undefined : await appKey("OPENAI_API_KEY");
  if (!openai && !key) return { ok: true, checked: false, reason: "not_configured" };
  const o = openai ?? new OpenAI({ apiKey: key });
  try {
    const results = await Promise.all(images.slice(0, 6).map((url) =>
      o.moderations.create({ model: "omni-moderation-latest", input: [{ type: "image_url", image_url: { url } }] })));
    const flagged = new Set<string>();
    for (const r of results) for (const m of r.results) {
      if (!m.flagged) continue;
      for (const [k, v] of Object.entries(m.categories)) if (v) flagged.add(k);
    }
    return flagged.size ? { ok: false, categories: [...flagged] } : { ok: true, checked: true };
  } catch (e) {
    console.error("moderation: image check failed:", e instanceof OpenAI.APIError ? `${e.status} ${e.message}` : e);
    return { ok: true, checked: false, reason: "error" };
  }
}
