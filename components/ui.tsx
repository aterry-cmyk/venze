import Link from "@/components/motion/Go";
import { BACK } from "./motion/links";
import { Icon } from "./Icon";
import { TIERS, type TierId } from "@/lib/tiers";
import { initials } from "@/lib/format";

/** Broadcast chrome title (the NFL-style extruded silver type). */
export function BT({ children, size = 38, italic = true }: { children: string; size?: number; italic?: boolean }) {
  return (
    <span className={`bt${italic ? " it" : ""}`} data-t={children} style={{ fontSize: size }}>
      {children}
    </span>
  );
}

export function V({ tier, h = 16 }: { tier: TierId; h?: number }) {
  return <img src={`/brand/v-${TIERS[tier].file}.png`} alt="" style={{ height: h, width: "auto" }} />;
}

export function Lvl({ tier, level }: { tier: TierId; level: number }) {
  return (
    <span className={`lvl t-${tier}`}>
      <V tier={tier} h={12} />
      {tier === "platinum" ? "PLATINUM" : `${TIERS[tier].name.toUpperCase()} · LVL ${level}`}
    </span>
  );
}

export function Avatar({ name, url, size = 40, ring = false }: { name: string; url?: string | null; size?: number; ring?: boolean }) {
  return (
    <span className={`av${ring ? " ring" : ""}`} style={{ width: size, height: size, fontSize: size * 0.34, overflow: "hidden" }}>
      {url ? <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : initials(name)}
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

export function Top({ title, back, right }: { title: string; back?: string; right?: React.ReactNode }) {
  return (
    <div className="top">
      {back && (
        <Link href={back} transitionTypes={BACK} className="iconbtn glass dark" aria-label="Back">
          <Icon name="back" />
        </Link>
      )}
      <BT size={back ? 30 : 38}>{title}</BT>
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

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="empty card">{children}</div>;
}

type Plate = "stadium" | "tunnel" | "bokeh";
/** A FIFA-style tile: stadium plate tinted with the tier colour, chrome title, light sweep. */
export function Tile({
  href, title, sub, plate = "stadium", h = 140, locked, lockLabel, badge,
}: { href?: string; title: string; sub?: string; plate?: Plate; h?: number; locked?: boolean; lockLabel?: string; badge?: string }) {
  const body = (
    <div className={`tile${locked ? " locked" : ""}`} style={{ height: h }}>
      <img className="plate-img" src={`/plates/plate-${plate}.jpg`} alt="" />
      {!locked && <div className="ttint" />}
      <div className="tg" />
      <div className="sweep" />
      <div className="bar" />
      {locked && (
        <span className="lockt">
          <Icon name="lock" size={12} /> {lockLabel}
        </span>
      )}
      {badge && !locked && <span className="lockt" style={{ background: "rgba(var(--rgb),.9)", color: "var(--on)" }}>{badge}</span>}
      <div className="tt">
        <div className="ttl">{title}</div>
        {sub && <div className="t12 mut" style={{ marginTop: 4, fontWeight: 600 }}>{sub}</div>}
      </div>
    </div>
  );
  return href && !locked ? <Link href={href}>{body}</Link> : body;
}

export function Bg({ plate = "bokeh" }: { plate?: string }) {
  return (
    <div className="bgfx" aria-hidden>
      <div className="plate" style={{ backgroundImage: `url(/plates/plate-${plate}.jpg)` }} />
      <div className="tint" />
      <div className="shade" />
      <div className="streaks" />
    </div>
  );
}
