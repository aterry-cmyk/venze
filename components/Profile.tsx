import Link from "@/components/motion/Go";
import { FoilCard } from "./FoilCard";
import { CountUp } from "./motion/CountUp";
import { TIERS, progress, tierFor } from "@/lib/tiers";
import type { Row } from "@/lib/database.types";
import type { FeedPost } from "@/lib/feed";
import { compact } from "@/lib/format";
import { reliability, streak, type Result } from "@/lib/progress";
import { getLang } from "@/lib/i18n/server";
import { LOCALE, translator } from "@/lib/i18n";

/** The player's page body: collectible card, yard-line level ruler, stats and clips as prints. */
export async function PlayerCard({ stats, posts, profile, photo, crew, form, noLevel, noClips }: {
  stats: Row<"player_stats">; posts: FeedPost[]; profile: Pick<Row<"profiles">, "display_name" | "handle" | "position">; photo?: string | null; crew?: string | null;
  form?: { results: Result[]; goals: number };
  /** the level bar is already shown above (your own profile) */
  noLevel?: boolean;
  /** the clips are shown in their own tab (your own profile) */
  noClips?: boolean;
}) {
  const rel = reliability(stats.games, stats.no_shows);
  const st = streak(form?.results ?? []);
  const tier = tierFor(stats.level, stats.platinum);
  const pr = progress(stats.points, stats.platinum);
  const lang = await getLang(), t = translator(lang);
  const marks = [0, 0.25, 0.5, 0.75, 1].map((k) => Math.round(pr.need * k));
  return (
    <>
      <FoilCard name={profile.display_name} handle={profile.handle} level={stats.level} tierName={TIERS[tier].name} tierFile={TIERS[tier].file}
        photo={photo} position={profile.position} crew={crew} wins={stats.wins} games={stats.games} points={stats.points} platinum={stats.platinum} />

      {!stats.platinum && !noLevel && (
        <Link href="/path" className="card pad mt24 block">
          <div className="row"><span className="mono">{stats.level >= 100 ? t("HACIA PLATINUM") : t("NIVEL {a} → {b}", { a: pr.level, b: pr.level + 1 })}</span><span className="sp" />
            <span className="num fs24"><CountUp to={pr.into} /><span className="mut"> / {pr.need}</span></span></div>
          <div className="ruler">
            <div className="ticks" /><div className="fill" style={{ width: `${Math.max(1, pr.pct)}%` }} />
            <div className="nums">{marks.map((m, i) => <span key={i}>{m}</span>)}</div>
          </div>
          <div className="mono mt8">{t("{n} PTS EN TOTAL", { n: stats.points.toLocaleString(LOCALE[lang]) })}</div>
        </Link>
      )}

      <div className="sec">{t("Progreso")}</div>
      <div className="grid3 stat4">
        {[[t("Partidos"), stats.games], [t("Ganados"), stats.wins], [t("MVP"), stats.mvps], [t("Goles en video"), form?.goals ?? 0]].map(([l, v]) => (
          <div key={l} className="statbox"><div className="num"><CountUp to={Number(v)} /></div><span className="mono">{l}</span></div>
        ))}
      </div>
      <div className="grid2 mt12">
        <div className="card pad"><div className="mono">{t("Confiabilidad")}</div><div className="num fs30 mt8">{rel == null ? "—" : `${rel}%`}</div>
          <div className="t12 mut">{rel == null ? t("Juega tu primer partido") : stats.no_shows ? t("Faltó a {n}", { n: stats.no_shows }) : t("Nunca faltó")}</div></div>
        <div className="card pad"><div className="mono">{t("Racha")}</div><div className="num fs30 mt8">{st ? st.n : "—"}</div>
          <div className="t12 mut">{st ? (st.kind === "W" ? t("ganados seguidos") : st.kind === "D" ? t("empates seguidos") : t("perdidos seguidos")) : t("Sin resultados aún")}</div>
          {form && form.results.length > 0 && <div className="form-dots mt8">{form.results.slice(0, 8).map((r, i) => <i key={i} className={r} title={r === "W" ? t("Ganó") : r === "D" ? t("Empate") : t("Perdió")} />)}</div>}</div>
      </div>

      {!noClips && <div className="sec">{t("Videos")}</div>}
      {noClips ? null : posts.length === 0 ? <p className="t13 mut">{t("Aún no hay videos.")}</p> : (
        <div className="prints">
          {posts.map((p) => (
            <Link key={p.id} href={`/p/${p.id}`} className="print">
              <span className="shot">{p.kind === "video" ? <video src={`${p.url}#t=0.5`} muted playsInline preload="metadata" /> : <img src={p.url} alt="" />}</span>
              <span className="cap">{p.goal ? `⚽ ${t("GOL")} · ` : ""}♥ {compact(p.likes)}{p.court ? ` · ${p.court}` : ""}</span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
