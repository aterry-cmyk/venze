import Link from "@/components/motion/Go";
import { FoilCard } from "./FoilCard";
import { CountUp } from "./motion/CountUp";
import { TIERS, progress, tierFor } from "@/lib/tiers";
import type { Row } from "@/lib/database.types";
import type { FeedPost } from "@/lib/feed";
import { compact } from "@/lib/format";

/** The player's page body: collectible card, yard-line level ruler, stats and clips as prints. */
export function PlayerCard({ stats, posts, profile, photo, crew }: {
  stats: Row<"player_stats">; posts: FeedPost[]; profile: Pick<Row<"profiles">, "display_name" | "handle" | "position">; photo?: string | null; crew?: string | null;
}) {
  const tier = tierFor(stats.level, stats.platinum);
  const pr = progress(stats.points, stats.platinum);
  const marks = [0, 0.25, 0.5, 0.75, 1].map((k) => Math.round(pr.need * k));
  return (
    <>
      <FoilCard name={profile.display_name} handle={profile.handle} level={stats.level} tierName={TIERS[tier].name} tierFile={TIERS[tier].file}
        photo={photo} position={profile.position} crew={crew} wins={stats.wins} games={stats.games} points={stats.points} platinum={stats.platinum} />

      {!stats.platinum && (
        <Link href="/path" className="card pad mt24 block">
          <div className="row"><span className="mono">{stats.level >= 100 ? "TO PLATINUM" : `LVL ${pr.level} → ${pr.level + 1}`}</span><span className="sp" />
            <span className="num fs24"><CountUp to={pr.into} /><span className="mut"> / {pr.need}</span></span></div>
          <div className="ruler">
            <div className="ticks" /><div className="fill" style={{ width: `${Math.max(1, pr.pct)}%` }} />
            <div className="nums">{marks.map((m, i) => <span key={i}>{m}</span>)}</div>
          </div>
          <div className="mono mt8">{stats.points.toLocaleString()} PTS TOTAL · FAIR PLAY {stats.fair_play}</div>
        </Link>
      )}

      <div className="grid3 mt12 stat4">
        {[["Games", stats.games], ["Wins", stats.wins], ["Goals", stats.goals_done], ["Draws", stats.draws]].map(([l, v]) => (
          <div key={l} className="statbox"><div className="num"><CountUp to={Number(v)} /></div><span className="mono">{l}</span></div>
        ))}
      </div>

      <div className="sec">Clips</div>
      {posts.length === 0 ? <p className="t13 mut">No clips yet.</p> : (
        <div className="prints">
          {posts.map((p) => (
            <Link key={p.id} href={`/p/${p.id}`} className="print">
              <span className="shot">{p.kind === "video" ? <video src={`${p.url}#t=0.5`} muted playsInline preload="metadata" /> : <img src={p.url} alt="" />}</span>
              <span className="cap">♥ {compact(p.likes)}{p.court ? ` · ${p.court}` : ""}</span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
