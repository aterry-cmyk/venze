import Link from "@/components/motion/Go";
import { BT, V } from "./ui";
import { Ring } from "./Ring";
import { TIERS, progress, tierFor } from "@/lib/tiers";
import type { Row } from "@/lib/database.types";
import type { FeedPost } from "@/lib/feed";
import { compact } from "@/lib/format";

/** Player card: ring, tier, record and clips. Shared by Me and other players' pages. */
export function PlayerCard({ stats, posts }: { stats: Row<"player_stats">; posts: FeedPost[] }) {
  const tier = tierFor(stats.level, stats.platinum);
  const pr = progress(stats.points, stats.platinum);
  return (
    <>
      <div className="stack" style={{ alignItems: "center" }}>
        <Link href="/path"><Ring pct={pr.pct}>
          <V tier={tier} h={30} />
          <div className="num" style={{ fontSize: 64, lineHeight: 1 }}>{stats.platinum ? "∞" : stats.level}</div>
          <div className="t12 mut b" style={{ letterSpacing: 2 }}>{stats.platinum ? "PLATINUM" : "LEVEL"}</div>
        </Ring></Link>
        <div className="row g8"><span className="h gradtext" style={{ fontSize: 26 }}>{TIERS[tier].name} tier</span><span className="t13 mut">{TIERS[tier].range}</span></div>
      </div>
      {!stats.platinum && (
        <div className="card pad mt12">
          <div className="row t14"><span className="b">{stats.level >= 100 ? "To Platinum" : "Next level"}</span><span className="sp" /><span className="h" style={{ fontSize: 18 }}>{pr.into} / {pr.need} PTS</span></div>
          <div className="prog mt8"><i style={{ width: `${Math.max(2, pr.pct)}%` }} /></div>
          <div className="t12 mut mt8">{compact(stats.points)} points total · Fair play {stats.fair_play}</div>
        </div>
      )}
      <div className="grid3 mt12" style={{ gridTemplateColumns: "repeat(4,1fr)" }}>
        {[["Games", stats.games], ["Wins", stats.wins], ["Goals", stats.goals_done], ["Draws", stats.draws]].map(([l, v]) => (
          <div key={l} className="card center" style={{ padding: "12px 4px" }}><div className="num" style={{ fontSize: 26 }}>{v}</div><div className="t12 mut">{l}</div></div>
        ))}
      </div>
      <div className="sec">Clips</div>
      {posts.length === 0 ? <p className="t13 mut">No clips yet.</p> : (
        <div className="grid3" style={{ gap: 6 }}>
          {posts.map((p) => (
            <Link key={p.id} href={`/p/${p.id}`} className="card" style={{ aspectRatio: "3/4", overflow: "hidden", position: "relative", borderRadius: 14 }}>
              {p.kind === "video" ? <video src={`${p.url}#t=0.5`} muted playsInline preload="metadata" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> :
                <img src={p.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
              <span className="t12 b" style={{ position: "absolute", left: 6, bottom: 6, textShadow: "0 1px 4px #000" }}>♥ {compact(p.likes)}</span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
export { BT };
