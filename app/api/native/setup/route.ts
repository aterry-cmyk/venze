import { nativePlayer, signedOut, badRequest, body, text, texts } from "@/lib/native-auth";
import { finishSetup } from "@/lib/setup";

/** iPhone app: first setup (the same checks and saving as the website's onboarding). */
export async function POST(req: Request) {
  const me = await nativePlayer(req);
  if (!me) return signedOut();
  const b = await body(req);
  if (!b) return badRequest();
  const r = await finishSetup(me.supabase, me.user.id, {
    name: text(b, "name"), birth: text(b, "birth"), country: text(b, "country"), state: text(b, "state"), area: text(b, "area"),
    position: text(b, "position"), foot: text(b, "foot"), category: text(b, "category") || null, schoolTeam: text(b, "schoolTeam") || null,
    favClub: text(b, "favClub") || null, favNational: text(b, "favNational") || null, favPlayers: texts(b, "favPlayers").slice(0, 3),
    playAreas: texts(b, "playAreas").slice(0, 3), avatarPath: text(b, "avatarPath") || null, invitedBy: text(b, "invitedBy") || null,
  });
  return Response.json(r, { status: r.ok ? 200 : 400 });
}
