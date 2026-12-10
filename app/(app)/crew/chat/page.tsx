import { redirect } from "next/navigation";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Top } from "@/components/ui";
import { Chat } from "@/components/Chat";
import { Screen } from "@/components/motion/Screen";
import { getT } from "@/lib/i18n/server";

export default async function CrewChat() {
  const me = await requireMe();
  if (!me.crew) redirect("/crew");
  const supabase = await db();
  const t = await getT();
  const [msgs, members] = await Promise.all([
    supabase.from("messages").select("id,user_id,body,created_at").eq("crew_id", me.crew.id).order("id", { ascending: false }).limit(80),
    supabase.from("crew_members").select("user_id,profiles(display_name)").eq("crew_id", me.crew.id),
  ]);
  const names = Object.fromEntries((members.data ?? []).map((m) => [m.user_id, m.profiles?.display_name ?? t("Jugador")]));
  return (
    <Screen className="page chatpad">
      <Top title={me.crew.name.toUpperCase()} back="/crew" />
      <Chat crewId={me.crew.id} me={me.id} initial={(msgs.data ?? []).reverse()} names={names} />
    </Screen>
  );
}
