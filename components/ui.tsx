"use client";
// Client module so the few words here (back button, level tag) follow the player's language; every prop is plain data.
import Link from "@/components/motion/Go";
import { BACK } from "./motion/links";
import { Icon } from "./Icon";
import { TIERS, type TierId } from "@/lib/tiers";
import { TierMark } from "./Logo";
import { initials } from "@/lib/format";
import { useT } from "./I18n";
import { AvatarBust } from "./AvatarBust";
import { readAvatar } from "@/lib/avatar";

/** Display title: tall condensed caps, flat and sharp. */
export function BT({ children, size = 40, italic = false }: { children: string; size?: number; italic?: boolean }) {
  return <span className={`bt${italic ? " it" : ""}`} style={{ fontSize: size }}>{children}</span>;
}

export function V({ tier, h = 16 }: { tier: TierId; h?: number }) {
  return <TierMark tier={tier} h={h} />;
}

export function Lvl({ tier, level }: { tier: TierId; level: number }) {
  const t = useT();
  return (
    <span className={`lvl t-${tier}`}>
      <V tier={tier} h={12} />
      {tier === "major" ? "MAJOR" : `${TIERS[tier].name.toUpperCase()} · ${t("NIV")} ${level}`}
    </span>
  );
}

/** No photo: the app picks a look from the name, so every player has their own colours. */
function autoAvatar(name: string): React.CSSProperties {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const hue = [78, 95, 150, 170, 190, 205, 220, 60][h % 8];
  return { background: `radial-gradient(120% 120% at 20% 10%, hsl(${hue} 60% 55%), hsl(${(hue + 25) % 360} 55% 24%) 70%, #0A0C08)`, color: "#fff", textShadow: "0 1px 6px rgba(0,0,0,.45)" };
}

export function Avatar({ name, url, size = 40, ring = false, cfg }: { name: string; url?: string | null; size?: number; ring?: boolean; cfg?: unknown }) {
  const block = readAvatar(cfg);
  if (block) return <span className={`av block${ring ? " ring" : ""}`} style={{ width: size, height: size }}><AvatarBust cfg={block} size={size} title={name} /></span>;
  return (
    <span className={`av${ring ? " ring" : ""}${url ? "" : " auto"}`} style={{ width: size, height: size, fontSize: size * 0.34, overflow: "hidden", ...(url ? {} : autoAvatar(name)) }}>
      {url ? <img src={url} alt="" className="cover" /> : initials(name)}
    </span>
  );
}

export function Crest({ tag, size = 48, alt = false }: { tag: string; size?: number; alt?: boolean }) {
  return (
    <span className={`crest${alt ? " alt" : ""}`} style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {tag}
    </span>
  );
}

/** A screen's top bar. `plain` is a quiet title ("Organizar un partido") for screens that open on a banner. */
export function Top({ title, back, right, mega, plain, center }: { title: string; back?: string; right?: React.ReactNode; mega?: string | false; plain?: boolean; center?: boolean }) {
  const t = useT();
  return (
    <div className={`top${center ? " center" : ""}`}>
      {mega !== false && <span className="mega" aria-hidden>{mega ?? title}</span>}
      {back && (
        <Link href={back} transitionTypes={BACK} className="iconbtn glass dark" aria-label={t("Volver")}>
          <Icon name="back" />
        </Link>
      )}
      {plain ? <span className="toptitle">{title}</span> : <BT size={back ? 30 : 38}>{title}</BT>}
      <span className="sp" />
      {right}
    </div>
  );
}

export function Prog({ pct }: { pct: number }) {
  return (
    <div className="prog">
      <i style={{ width: `${Math.max(2, Math.min(100, pct))}%` }} />
    </div>
  );
}

/** An empty list: a prop, the message, and (optionally) the one thing to do next. */
export function Empty({ children, prop = "ball", action }: { children: React.ReactNode; prop?: "ball" | "cleat" | "trophy" | false; action?: React.ReactNode }) {
  return (
    <div className="empty card">
      {prop && <img src={`/brand/${prop}.png`} alt="" className="empty-prop" />}
      <div>{children}</div>
      {action && <div className="mt12">{action}</div>}
    </div>
  );
}

type Plate = "stadium" | "tunnel" | "bokeh";
type Prop = "ball" | "cleat" | "trophy";
/** A mode/competition tile: flat panel, giant outlined label behind, one accent stripe. */
export function Tile({
  href, title, sub, plate, h = 140, locked, lockLabel, badge, ghost, prop,
}: { href?: string; title: string; sub?: string; plate?: Plate; h?: number; locked?: boolean; lockLabel?: string; badge?: string; ghost?: string; prop?: Prop }) {
  const body = (
    <div className={`tile${locked ? " locked" : ""}${plate ? " photo" : ""}`} style={{ height: h }}>
      {plate && <><img className="ph" src={`/plates/plate-${plate}.jpg`} alt="" /><div className="phfade" /></>}
      <span className="ghost" aria-hidden>{ghost ?? title}</span>
      {prop && <img className="prop" src={`/brand/${prop}.png`} alt="" />}
      <span className="stripe" />
      {locked ? (
        <span className="lockt"><Icon name="lock" size={12} /> {lockLabel}</span>
      ) : badge ? <span className="lockt">{badge}</span> : <span className="arrow"><Icon name="back" size={18} className="flip" /></span>}
      <div className="tt">
        <div className="ttl">{title}</div>
        {sub && <div className="tsub">{sub}</div>}
      </div>
    </div>
  );
  return href && !locked ? <Link href={href}>{body}</Link> : body;
}

/** Page backdrop, like the example screen: deep black, silver glass shards catching the light at the
 *  top right, and the tier colour only peeking in at the right edge. */
export function Bg({ plate }: { plate?: string }) {
  return (
    <div className="bgfx" aria-hidden data-plate={plate}>
      <div className="glow" />
      <div className="aura"><i /><i /><i /></div>
      <div className="shards"><i /><i /><i /></div>
      <div className="edge" />
    </div>
  );
}
