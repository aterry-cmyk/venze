import { nativePlayer, signedOut, badRequest, body, text } from "@/lib/native-auth";
import { actorFor, commentAs } from "@/lib/posting";

/** iPhone app: a comment on a post (read by the moderator first). */
export async function POST(req: Request) {
  const me = await nativePlayer(req);
  if (!me) return signedOut();
  const b = await body(req);
  if (!b || !text(b, "postId")) return badRequest();
  const r = await commentAs(await actorFor(me.supabase, me.user.id), { postId: text(b, "postId"), body: text(b, "body") });
  return Response.json(r, { status: r.ok ? 200 : 400 });
}
