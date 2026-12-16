"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "../I18n";

const LINKS: [string, string, string][] = [
  ["/admin", "Resumen", "M3 12l9-8 9 8M5 10v10h14V10"],
  ["/admin/players", "Jugadores", "M9 4.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2 .8 3 2.8 3 6"],
  ["/admin/games", "Partidos", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7l4 3-1.5 5h-5L8 10z"],
  ["/admin/moderation", "Moderación", "M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"],
  ["/admin/crews", "Equipos", "M4 4h16v6c0 4.4-3.6 8-8 10-4.4-2-8-5.6-8-10zM9 10h6"],
  ["/admin/courts", "Canchas", "M3 5h18v14H3zM12 5v14M3 12h3M18 12h3"],
  ["/admin/teams", "Clubes", "M12 3l7 3v5c0 4.4-3 8-7 10-4-2-7-5.6-7-10V6z"],
  ["/admin/events", "Eventos", "M8 4h8v4a4 4 0 0 1-8 0zM6 5H4a3 3 0 0 0 4 3M18 5h2a3 3 0 0 1-4 3M12 12v4M8 20h8"],
  ["/admin/feed", "Videos del feed", "M4 3h16v18H4zM10 9l5 3-5 3z"],
  ["/admin/rewards", "Premios y scouting", "M4 9h16v12H4zM2 5h20v4H2zM12 5v16"],
  ["/admin/broadcast", "Avisos", "M3 10v4h4l6 5V5L7 10zM16 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"],
  ["/admin/settings", "Ajustes", "M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM4 12h2M18 12h2M12 4v2M12 18v2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4"],
];

/** The console's side menu; on a phone it becomes a row you can scroll. */
export function ConsoleNav({ name, handle }: { name: string; handle: string }) {
  const t = useT();
  const path = usePathname();
  return (
    <aside className="cnav">
      <div className="cbrand"><span className="cbrand-v">VENZE</span><span className="cbrand-t">{t("Consola")}</span></div>
      <nav aria-label={t("Consola")} className="clinks">
        {LINKS.map(([href, label, d]) => {
          const on = href === "/admin" ? path === href : path.startsWith(href);
          return (
            <Link key={href} href={href} className={`clink${on ? " on" : ""}`} aria-current={on ? "page" : undefined}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
              <span>{t(label)}</span>
            </Link>
          );
        })}
      </nav>
      <div className="cme">
        <div className="t13 b ell">{name}</div>
        <div className="t12 mut ell">@{handle}</div>
        <Link href="/feed" className="t12 cback">{t("Volver a la app")}</Link>
      </div>
    </aside>
  );
}
