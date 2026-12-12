"use client";
import Link from "@/components/motion/Go";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";
import { Icon } from "./Icon";
import { TAB, TAB_NEXT, TAB_PREV } from "./motion/links";
import { useT } from "./I18n";

const TABS = [
  { href: "/feed", icon: "feed", label: "Feed", also: ["/p/", "/post"] },
  { href: "/play", icon: "games", label: "Partidos", also: ["/nearby", "/games/", "/courts", "/championships", "/e/", "/notifications"] },
  { href: "/games/new", icon: "plus", label: "Organizar", main: true },
  { href: "/crew", icon: "crew", label: "Equipo", also: ["/zones"] },
  { href: "/me", icon: "me", label: "Perfil", also: ["/u/", "/path", "/goals", "/review"] },
];

/** dots: a tab with something new in it (the team chat) gets a small dot. */
export function TabBar({ dots = {} }: { dots?: Record<string, boolean> }) {
  const path = usePathname();
  const t = useT();
  const on = (x: (typeof TABS)[number]) => !path.startsWith("/games/new") && (path.startsWith(x.href) || (x.also ?? []).some((p) => path.startsWith(p)));
  // where we are in the bar, so the next screen comes in from the side of the tab you pick
  const here = path.startsWith("/games/new") ? TABS.findIndex((x) => x.main) : TABS.findIndex(on);
  const dir = (k: number) => (here < 0 || k === here ? TAB : k > here ? TAB_NEXT : TAB_PREV);
  const nav = useRef<HTMLElement>(null);
  const glider = useRef<HTMLSpanElement>(null);
  // the highlight glides to the active tab (measured, so it follows any layout)
  useLayoutEffect(() => {
    const g = glider.current, active = nav.current?.querySelector<HTMLElement>(".tab.on");
    if (!g) return;
    if (!active) { g.style.opacity = "0"; return; }
    const first = g.dataset.ready !== "1";
    if (first) g.style.transition = "none";
    g.style.opacity = "1";
    g.style.transform = `translateX(${active.offsetLeft + active.offsetWidth / 2 - g.offsetWidth / 2}px)`;
    if (first) { void g.offsetWidth; g.style.transition = ""; g.dataset.ready = "1"; }
  }, [path]);
  return (
    <nav className="tabs" aria-label={t("Menú")} ref={nav}>
      <span className="glider" ref={glider} aria-hidden />
      {TABS.map((x, k) =>
        x.main ? (
          <Link key={x.href} href={x.href} transitionTypes={dir(k)} className="tabplay" aria-label={t(x.label)}>
            <Icon name={x.icon} />
          </Link>
        ) : (
          <Link key={x.href} href={x.href} transitionTypes={dir(k)} className={`tab${on(x) ? " on" : ""}`}>
            <span className="tab-ic"><Icon name={x.icon} />{dots[x.href] && <i className="tab-dot" aria-label={t("Mensajes nuevos")} />}</span>
            {t(x.label)}
          </Link>
        ),
      )}
    </nav>
  );
}
