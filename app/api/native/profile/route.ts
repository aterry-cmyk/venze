import { nativePlayer, signedOut, badRequest, body, text } from "@/lib/native-auth";
import { actorFor, editProfileAs } from "@/lib/posting";

/** iPhone app: edit your profile (the name and bio are read by the moderator). */
export async function POST(req: Request) {
  const me = await nativePlayer(req);
  if (!me) return signedOut();
  const b = await body(req);
  if (!b) return badRequest();
  const r = await editProfileAs(await actorFor(me.supabase, me.user.id), {
    name: text(b, "name"), bio: text(b, "bio"), position: text(b, "position"), foot: text(b, "foot"),
    country: text(b, "country"), state: text(b, "state"), area: text(b, "area"), favClub: text(b, "favClub"), favNational: text(b, "favNational"),
  });
  return Response.json(r, { status: r.ok ? 200 : 400 });
}
