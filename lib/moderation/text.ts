// Claude reads text before other players see it.
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { CATEGORIES, TEXT_POLICY, type Category } from "./rules";
import { appKey } from "../keys";

export const MODERATION_MODEL = "claude-haiku-5-5";

const Verdict = z.object({
  allow: z.boolean(),
  category: z.enum(["ok", ...CATEGORIES]),
  note: z.string(),
});

export type TextKind = "message" | "comment" | "caption" | "profile" | "team";
export type TextCheck =
  | { ok: true; checked: boolean; reason?: "not_configured" | "error" }
  | { ok: false; category: Category; note: string };

const KIND: Record<TextKind, string> = {
  message: "a chat message", comment: "a comment on a video", caption: "the caption of a video or photo",
  profile: "a player's name or bio", team: "a team's name",
};


/** One check. Without an Anthropic key (console or Vercel), or if the call fails, the text goes through unchecked (and says so). */
export async function checkText(text: string, opts: { kind: TextKind; minors: boolean }, anthropic?: Pick<Anthropic, "messages">): Promise<TextCheck> {
  const body = text.trim();
  if (!body) return { ok: true, checked: true };
  const key = anthropic ? undefined : await appKey("ANTHROPIC_API_KEY");
  if (!anthropic && !key) return { ok: true, checked: false, reason: "not_configured" };
  try {
    const res = await (anthropic ?? new Anthropic({ apiKey: key })).messages.parse({
      model: MODERATION_MODEL,
      max_tokens: 2000,
      output_config: { effort: "low", format: zodOutputFormat(Verdict) },
      system: TEXT_POLICY,
      messages: [{
        role: "user",
        content: `This is ${KIND[opts.kind]}. Audience includes players under 16: ${opts.minors ? "yes" : "no"}.\n<content>\n${body.replaceAll("</content>", "")}\n</content>`,
      }],
    });
    // the model itself declined to read it: treat as blocked, staff see the note
    if (res.stop_reason === "refusal") return { ok: false, category: "other", note: "model refused to evaluate" };
    const v = res.parsed_output;
    if (!v) { console.error("moderation: no verdict", res.stop_reason); return { ok: true, checked: false, reason: "error" }; }
    if (v.allow || v.category === "ok") return { ok: true, checked: true };
    return { ok: false, category: v.category, note: v.note.slice(0, 300) };
  } catch (e) {
    console.error("moderation: text check failed:", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
    return { ok: true, checked: false, reason: "error" };
  }
}
