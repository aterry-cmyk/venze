import Link from "@/components/motion/Go";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Avatar, Top } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { SegNav } from "@/components/SegNav";
import { Screen } from "@/components/motion/Screen";
import { signed } from "@/lib/media";
import { compact } from "@/lib/format";
import { getT } from "@/lib/i18n/server";

type Row = { key: string; name: string; sub?: string; score: number; photo?: string | null; cfg?: unknown; href?: string; me?: boolean };

/** Ranking: players by points, teams by their players' points, districts by their players' points.
 *  Minors and youth teams never appear: their profiles aren't visible to other players. */
export default async function Ranking({ searchParams }: { searchParams: Promise<{ tab?: string; when?: string }> }) {
  const { tab: raw, when: rawWhen } = await searchParams;
  const tab = raw === "teams" || raw === "districts" ? raw : "players";
  const me = await requireMe();
  const supabase = await db();
  const t = await getT();
  const cc = me.profile.country; // rankings are per country
  // the current season (free, two months); "all" = every point ever
  const { data: sid } = await supabase.rpc("current_season");
  const { data: season } = sid != null ? await supabase.from("seasons").select("id,name,ends_on").eq("id", sid).maybeSingle() : { data: null };
  const all = rawWhen === "all" || !season;
  const seasonPts = async (ids: string[]) => {
    const m = new Map<string, number>();
    for (let i = 0; i < ids.length; i += 300) {
      const q = all ? await supabase.from("player_stats").select("user_id,points").in("user_id", ids.slice(i, i + 300))
        : await supabase.from("season_points").select("user_id,points").eq("season_id", season!.id).in("user_id", ids.slice(i, i + 300));
      for (const r of q.data ?? []) m.set(r.user_id, r.points);
    }
    return m;
  };
  let rows: Row[] = [];
  let mine: { rank: number | null; score: number; label: string } = { rank: null, score: 0, label: "" };

  if (tab === "players") {
    const { data, error } = all
      ? await supabase.from("player_stats").select("user_id,points,profiles!inner(display_name,handle,avatar_path,avatar_cfg,country)").eq("profiles.country", cc).order("points", { ascending: false }).limit(50)
      : await supabase.from("season_points").select("user_id,points,profiles!inner(display_name,handle,avatar_path,avatar_cfg,country)").eq("profiles.country", cc).eq("season_id", season!.id).gt("points", 0).order("points", { ascending: false }).limit(50);
    if (error) console.error("ranking players failed:", error.code, error.message);
    const photos = await signed(supabase, (data ?? []).map((r) => r.profiles?.avatar_path));
    rows = (data ?? []).map((r) => ({ key: r.user_id, name: r.profiles?.display_name ?? "", sub: `@${r.profiles?.handle ?? ""}`, score: r.points,
      photo: r.profiles?.avatar_path ? photos.get(r.profiles.avatar_path) : null, cfg: r.profiles?.avatar_cfg, href: r.user_id === me.id ? "/me" : `/u/${r.profiles?.handle}`, me: r.user_id === me.id }));
    const myPts = all ? me.stats.points : ((await seasonPts([me.id])).get(me.id) ?? 0);
    const ahead = all ? await supabase.from("player_stats").select("user_id,profiles!inner(country)", { count: "exact", head: true }).eq("profiles.country", cc).gt("points", myPts)
      : await supabase.from("season_points").select("user_id,profiles!inner(country)", { count: "exact", head: true }).eq("profiles.country", cc).eq("season_id", season!.id).gt("points", myPts);
    mine = { rank: myPts > 0 || all ? (ahead.count ?? 0) + 1 : null, score: myPts, label: me.profile.display_name };
  } else if (tab === "teams") {
    const { data, error } = await supabase.from("crews").select("id,name,tag,crew_members(user_id)").eq("country", cc).is("event_id", null).eq("youth", false).limit(500);
    if (error) console.error("ranking teams failed:", error.code, error.message);
    const ids = [...new Set((data ?? []).flatMap((c) => c.crew_members.map((m) => m.user_id)))];
    const pts = await seasonPts(ids);
    rows = (data ?? []).map((c) => ({ key: c.id, name: c.name, sub: t("{n} jugadores", { n: c.crew_members.length }), score: c.crew_members.reduce((a, m) => a + (pts.get(m.user_id) ?? 0), 0),
      href: `/crews/${c.id}`, me: c.id === me.crew?.id })).sort((a, b) => b.score - a.score);
    const at = rows.findIndex((r) => r.me);
    if (me.crew) mine = { rank: at >= 0 ? at + 1 : null, score: at >= 0 ? rows[at].score : 0, label: me.crew.name };
    rows = rows.slice(0, 50);
  } else {
    const { data, error } = all ? await supabase.from("player_stats").select("points,profiles!inner(area,state,country)").eq("profiles.country", cc).gt("points", 0).limit(5000)
      : await supabase.from("season_points").select("points,profiles!inner(area,state,country)").eq("profiles.country", cc).eq("season_id", season!.id).gt("points", 0).limit(5000);
    if (error) console.error("ranking districts failed:", error.code, error.message);
    const sum = new Map<string, { score: number; n: number }>();
    // an area is a place in a state: two cities with the same name in different states are different areas
    const myKey = `${me.profile.state}|${me.profile.area}`;
    for (const r of data ?? []) {
      const p = r.profiles;
      if (!p?.area || !p.state) continue;
      const k = `${p.state}|${p.area}`;
      const x = sum.get(k) ?? { score: 0, n: 0 };
      sum.set(k, { score: x.score + r.points, n: x.n + 1 });
    }
    rows = [...sum.entries()].map(([k, x]) => {
      const [s, a] = k.split("|");
      return { key: k, name: cc === "PE" ? a : `${a}, ${s}`, sub: t("{n} jugadores", { n: x.n }), score: x.score, me: k === myKey };
    }).sort((a, b) => b.score - a.score);
    const at = rows.findIndex((r) => r.me);
    if (me.profile.area && me.profile.state) mine = { rank: at >= 0 ? at + 1 : null, score: at >= 0 ? rows[at].score : 0, label: me.profile.area };
    rows = rows.slice(0, 50);
  }

  const podium = [rows[1], rows[0], rows[2]].filter(Boolean) as Row[];
  const place = (r: Row) => rows.indexOf(r) + 1;
  const Who = ({ r, children, className }: { r: Row; children: React.ReactNode; className?: string }) =>
    r.href ? <Link href={r.href} className={className}>{children}</Link> : <div className={className}>{children}</div>;

  return (
    <Screen>
      <Top title={t("Ranking")} mega={false} />
      <SegNav className="three rk-tabs" label={t("Ranking de")} items={[
        { href: `/ranking${rawWhen === "all" ? "?when=all" : ""}`, label: t("Jugadores"), on: tab === "players" },
        { href: `/ranking?tab=teams${rawWhen === "all" ? "&when=all" : ""}`, label: t("Clubes"), on: tab === "teams" },
        { href: `/ranking?tab=districts${rawWhen === "all" ? "&when=all" : ""}`, label: cc === "PE" ? t("Distritos") : t("Ciudades"), on: tab === "districts" },
      ]} />
      {season && (
        <div className="rk-when">
          <div className="chips">
            <Link href={`/ranking?${tab !== "players" ? `tab=${tab}&` : ""}when=season`} className={`chip${!all ? " on" : ""}`}>{t(season.name)}</Link>
            <Link href={`/ranking?${tab !== "players" ? `tab=${tab}&` : ""}when=all`} className={`chip${all ? " on" : ""}`}>{t("Histórico")}</Link>
          </div>
          {!all && <span className="t12 mut">{t("Termina el {d}", { d: season.ends_on.slice(8, 10) + "/" + season.ends_on.slice(5, 7) })}</span>}
        </div>
      )}

      {rows.length === 0 ? <p className="t14 mut mt16">{all ? t("Aún no hay nadie en el ranking. Juega un partido y suma tus primeros puntos.") : t("La temporada recién empieza. Juega un partido y sé el primero del ranking.")}</p> : (
        <>
          <div className="podium">
            {podium.map((r) => {
              const n = place(r);
              return (
                <Who key={r.key} r={r} className={`pod p${n}`}>
                  <span className="pod-crown">{n !== 2 && <Icon name="crown" size={n === 1 ? 30 : 22} />}</span>
                  <span className="pod-av"><Avatar name={r.name} url={r.photo} cfg={r.cfg} size={n === 1 ? 92 : 70} />{n === 2 && <b>{n}</b>}</span>
                  <span className="pod-nm ell">{r.name}</span>
                  <span className="pod-sc">{compact(r.score)}</span>
                </Who>
              );
            })}
          </div>
          {rows.length > 3 && (
            <div className="card rk-list rise">
              {rows.slice(3).map((r, i) => (
                <Who key={r.key} r={r} className={`rk-row${r.me ? " me" : ""}`}>
                  <span className="rk-n">{i + 4}</span>
                  <Avatar name={r.name} url={r.photo} cfg={r.cfg} size={38} />
                  <span className="grow ell"><span className="b t15 ell block">{r.name}</span>{r.sub && <span className="t12 mut ell block">{r.sub}</span>}</span>
                  <span className="rk-sc">{compact(r.score)}</span>
                </Who>
              ))}
            </div>
          )}
        </>
      )}

      {mine.label && (
        <div className="rk-mine">
          <Avatar name={mine.label} size={44} />
          <div className="grow ell"><div className="t13 mut">{tab === "players" ? t("Tu puesto") : tab === "teams" ? t("Tu equipo") : t("Tu distrito")}</div>
            <div className="rk-mine-n">{mine.rank ? `#${mine.rank}` : "—"}</div></div>
          <div className="rk-mine-sc">{compact(mine.score)} <small>{t("pts")}</small></div>
        </div>
      )}
    </Screen>
  );
}
