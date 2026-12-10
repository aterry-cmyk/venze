"use client";
import Link from "@/components/motion/Go";
import { usePathname } from "next/navigation";
import { Icon } from "./Icon";
import { TAB } from "./motion/links";

const TABS = [
  { href: "/play", icon: "home", label: "Inicio" },
  { href: "/nearby", icon: "games", label: "Partidos", also: ["/games/", "/courts", "/championships"] },
  { href: "/games/new", icon: "plus", label: "Organizar", main: true },
  { href: "/feed", icon: "feed", label: "Clips", also: ["/p/", "/post"] },
  { href: "/me", icon: "me", label: "Perfil", also: ["/crew", "/u/", "/path", "/goals"] },
];

export function TabBar() {
  const path = usePathname();
  const on = (t: (typeof TABS)[number]) => path.startsWith(t.href) || (t.also ?? []).some((p) => path.startsWith(p) && !path.startsWith("/games/new"));
  return (
    <nav className="tabs" aria-label="Menú">
      {TABS.map((t) =>
        t.main ? (
          <Link key={t.href} href={t.href} transitionTypes={TAB} className="tabplay" aria-label={t.label}>
            <Icon name={t.icon} />
          </Link>
        ) : (
          <Link key={t.href} href={t.href} transitionTypes={TAB} className={`tab${on(t) ? " on" : ""}`}>
            <Icon name={t.icon} />
            {t.label}
          </Link>
        ),
      )}
    </nav>
  );
}
