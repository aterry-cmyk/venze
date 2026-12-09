"use client";
import Link from "@/components/motion/Go";
import { usePathname } from "next/navigation";
import { Icon } from "./Icon";
import { TAB } from "./motion/links";

const TABS = [
  { href: "/feed", icon: "feed", label: "Feed" },
  { href: "/nearby", icon: "map", label: "Cerca" },
  { href: "/games/new", icon: "plus", label: "Organizar", main: true },
  { href: "/crew", icon: "crew", label: "Equipo" },
  { href: "/me", icon: "me", label: "Perfil" },
];

export function TabBar() {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label="Menú">
      {TABS.map((t) =>
        t.main ? (
          <Link key={t.href} href={t.href} transitionTypes={TAB} className="tabplay" aria-label={t.label}>
            <Icon name={t.icon} />
          </Link>
        ) : (
          <Link key={t.href} href={t.href} transitionTypes={TAB} className={`tab${path.startsWith(t.href) ? " on" : ""}`}>
            <Icon name={t.icon} />
            {t.label}
          </Link>
        ),
      )}
    </nav>
  );
}
