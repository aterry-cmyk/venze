import { notFound, redirect } from "next/navigation";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { loadFeed } from "@/lib/feed";
import { signed } from "@/lib/media";
import { PlayerCard } from "@/components/Profile";
import { Avatar, Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { block, follow, report } from "@/app/actions/social";
import { Screen } from "@/components/motion/Screen";
import { FanBadges } from "@/components/FanBadges";
import { must } from "@/lib/must";
import { recentForm } from "@/lib/progress";
import { getT } from "@/lib/i18n/server";
import { Trophies } from "@/components/Trophies";
import { loadCabinet } from "@/lib/trophies";

const POS_NAME: Record<string, string> = { GK: "Arquero", DF: "Defensa", MF: "Medio", FW: "Delantero" };

export default async function Player({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const me = await requireMe();
  if (handle === me.profile.handle) redirect("/me");
  const supabase = await db();
  const t = await getT();
  const { data: p } = must(await supabase.from("profiles").select("*, player_stats(*), crew_members(crews(id,name))").eq("handle", handle).maybeSingle(), "profiles");
  if (!p || !p.player_stats) notFound();
  const [posts, f, fc, form, cab] = await Promise.all([
    loadFeed(supabase, me.id, { userIds: [p.id], limit: 30 }),
    supabase.from("follows").select("follower").eq("follower", me.id).eq("followee", p.id).maybeSingle(),
    supabase.from("follows").select("follower", { count: "exact", head: true }).eq("followee", p.id),
    recentForm(supabase, p.id), loadCabinet(supabase, p.id),
  ]);
  const crew = p.crew_members?.crews;
  const photo = p.avatar_path ? (await signed(supabase, [p.avatar_path])).get(p.avatar_path) : null;
  return (
    <Screen>
      <Top title={t("JUGADOR")} back="/feed" />
      <div className="row g12" style={{ marginBottom: 16 }}>
        <Avatar name={p.display_name} cfg={p.avatar_cfg} size={54} ring />
        <div className="grow">
          <div className="b t16 ell">{p.display_name}</div>
          <div className="t12 mut">@{p.handle}{p.position ? ` · ${t(POS_NAME[p.position] ?? p.position)}` : ""}{p.area ? ` · ${p.area}` : ""}{crew ? ` · ${crew.name}` : ""} · {(fc.count ?? 0) === 1 ? t("1 seguidor") : t("{n} seguidores", { n: fc.count ?? 0 })}</div>
          {p.bio && <div className="t13 mt8">{p.bio}</div>}
        </div>
        {!p.is_minor && (
          <Form action={follow} className=""><input type="hidden" name="user" value={p.id} /><input type="hidden" name="handle" value={handle} /><input type="hidden" name="on" value={f.data ? "0" : "1"} />
            <Submit small kind={f.data ? "sec" : "pri"}>{f.data ? t("Siguiendo") : t("Seguir")}</Submit></Form>
        )}
      </div>
      <FanBadges ids={[p.fav_club, p.fav_national]} />
      <div className="mt12" />
      <PlayerCard stats={p.player_stats} posts={posts} profile={p} photo={photo} crew={crew?.name} form={form} />
      <div className="sec">{t("Vitrina")}</div>
      <Trophies cab={cab} stats={p.player_stats} uid={p.id.slice(0, 8)} />
      <details className="card pad mt24"><summary className="t14 b">{t("Bloquear o reportar")}</summary>
        <div className="stack mt12">
          <Form action={block}><input type="hidden" name="user" value={p.id} /><Submit kind="sec">{t("Bloquear a @{handle}", { handle: p.handle })}</Submit></Form>
          <Form action={report}><input type="hidden" name="user" value={p.id} />
            <select className="input" name="reason" defaultValue="Acoso">{["Acoso", "Votos o resultados falsos", "Se hace pasar por otro", "Contenido inapropiado"].map((r) => <option key={r} value={r}>{t(r)}</option>)}</select>
            <Submit kind="sec">{t("Reportar")}</Submit></Form>
        </div>
      </details>
    </Screen>
  );
}
