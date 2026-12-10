import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Top } from "@/components/ui";
import { NewPost } from "@/components/NewPost";
import { Screen } from "@/components/motion/Screen";
import { must } from "@/lib/must";
import { modeName } from "@/lib/tiers";
import { regionTime } from "@/lib/region";
import { getLang } from "@/lib/i18n/server";
import { translator } from "@/lib/i18n";

export default async function NewPostPage({ searchParams }: { searchParams: Promise<{ goal?: string }> }) {
  const me = await requireMe();
  const supabase = await db();
  const lang = await getLang(), t = translator(lang);
  const [courts, played] = await Promise.all([
    supabase.from("courts").select("id,name").order("name").limit(300),
    supabase.from("game_players").select("game_id,games!inner(id,mode,starts_at,court_id,courts(name))").eq("user_id", me.id)
      .not("checked_in_at", "is", null).order("joined_at", { ascending: false }).limit(15),
  ]);
  must(courts, "courts");
  const games = (played.data ?? []).filter((p) => p.games).map((p) => ({
    id: p.games!.id, court_id: p.games!.court_id, label: `${t(modeName(p.games!.mode))} · ${p.games!.courts?.name ?? t("cancha")} · ${regionTime(p.games!.starts_at, undefined, lang)}`,
  }));
  return (
    <Screen>
      <Top title={t("SUBIR VIDEO")} back="/feed" />
      <NewPost userId={me.id} minor={me.profile.is_minor} courts={courts.data ?? []} games={games} goal={(await searchParams).goal === "1"} />
    </Screen>
  );
}
