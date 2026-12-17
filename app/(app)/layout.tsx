import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { TabBar } from "@/components/TabBar";
import { Bg } from "@/components/ui";
import { LevelUpMoment } from "@/components/motion/Moments";
import { markSeen } from "@/app/actions/seen";
import { TIERS } from "@/lib/tiers";
import { DemoGuide } from "@/components/DemoGuide";
import { ServiceWorker } from "@/components/AppSetup";

/** Every signed-in screen: the player's tier colours the whole app, and a level-up celebrates itself. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe();
  const supabase = await db();
  const [{ data: up, error }, unread] = await Promise.all([
    supabase.from("notifications").select("id,title,body")
      .eq("user_id", me.id).eq("kind", "level_up").is("read_at", null).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    me.crew ? supabase.rpc("team_chat_unread") : Promise.resolve({ data: 0 }),
  ]);
  if (error) console.error("level-up lookup failed:", error.code, error.message);
  return (
    <div className={`app t-${me.tier}${me.profile.demo ? " is-demo" : ""}`}>
      <Bg />
      <ServiceWorker />
      {me.profile.demo && <DemoGuide />}
      {children}
      <TabBar dots={{ "/crew": (unread.data ?? 0) > 0 }} />
      {up && (
        <LevelUpMoment id={up.id} level={me.stats.level} tier={me.tier} tierName={TIERS[me.tier].name}
          newTier={(up.body ?? "").includes("tier")} onSeen={markSeen} />
      )}
    </div>
  );
}
