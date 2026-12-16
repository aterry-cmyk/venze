import Link from "next/link";

/** A console page's title row: title, one line about it, and the page's own buttons on the right. */
export function CHead({ title, sub, back, children }: { title: string; sub?: string; back?: { href: string; label: string }; children?: React.ReactNode }) {
  return (
    <header className="chead">
      <div className="grow">
        {back && <Link href={back.href} className="t13 cback">← {back.label}</Link>}
        <h1 className="ctitle">{title}</h1>
        {sub && <p className="t14 mut csub">{sub}</p>}
      </div>
      {children && <div className="row g8 chead-r">{children}</div>}
    </header>
  );
}

/** One number with its label; `tone` marks numbers that need someone to act. */
export function Kpi({ label, value, note, href, tone }: { label: string; value: number | string; note?: string; href?: string; tone?: "warn" }) {
  const body = (
    <>
      <span className="kpi-l">{label}</span>
      <span className="kpi-v">{typeof value === "number" ? value.toLocaleString("en-US") : value}</span>
      {note && <span className="kpi-n">{note}</span>}
    </>
  );
  const cls = `kpi${tone === "warn" ? " warn" : ""}`;
  return href ? <Link href={href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
}

/** A titled block of the console. */
export function CBox({ title, right, children, id }: { title?: string; right?: React.ReactNode; children: React.ReactNode; id?: string }) {
  return (
    <section className="cbox" id={id}>
      {(title || right) && <div className="cbox-h">{title && <h2 className="cbox-t">{title}</h2>}{right}</div>}
      {children}
    </section>
  );
}

/** "hace 3 d", "en 2 h": how far a moment is from now, in the reader's language. */
export function ago(iso: string | null | undefined, t: (s: string, v?: Record<string, string | number>) => string = (s, v) => s.replace("{x}", String(v?.x ?? "")), now = Date.now()) {
  if (!iso) return "—";
  const m = Math.round((new Date(iso).getTime() - now) / 60000), a = Math.abs(m);
  const x = a < 60 ? `${a} min` : a < 60 * 48 ? `${Math.round(a / 60)} h` : `${Math.round(a / 1440)} d`;
  return m < 0 ? t("hace {x}", { x }) : t("en {x}", { x });
}

/** A moment some days back, as an ISO string (kept out of render for the purity lint). */
export const daysAgoIso = (days: number) => new Date(Date.now() - days * 864e5).toISOString();

/** A game's status in plain words. */
export const GAME_STATUS: Record<string, string> = {
  scheduled: "Programado", awaiting: "Esperando resultado", confirmed: "Confirmado", disputed: "Con reclamo", cancelled: "Cancelado", expired: "Vencido",
};
