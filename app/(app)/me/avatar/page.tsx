import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Top } from "@/components/ui";
import { Screen } from "@/components/motion/Screen";
import { AvatarBuilder } from "@/components/AvatarBuilder";
import { defaultAvatar, readAvatar } from "@/lib/avatar";
import { getT } from "@/lib/i18n/server";

/** Your block avatar: built in 3D, shown everywhere your name is. */
export default async function AvatarPage() {
  const me = await requireMe();
  const t = await getT();
  const supabase = await db();
  const club = me.profile.fav_club
    ? (await supabase.from("teams").select("name,color1,color2").eq("id", me.profile.fav_club).maybeSingle()).data
    : null;
  const start = readAvatar(me.profile.avatar_cfg) ?? defaultAvatar(club, me.id);
  return (
    <Screen>
      <Top title={t("Tu avatar")} back="/me" />
      <AvatarBuilder start={start} name={me.profile.display_name} club={club?.color1 && club.color2 && /^#[0-9A-Fa-f]{6}$/.test(club.color1) && /^#[0-9A-Fa-f]{6}$/.test(club.color2) ? { name: club.name, color1: club.color1, color2: club.color2 } : null} />
    </Screen>
  );
}
