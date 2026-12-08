"use client";
import Link from "@/components/motion/Go";
import { usePathname } from "next/navigation";
import { Icon } from "./Icon";
import { TAB } from "./motion/links";

const TABS = [
  { href: "/feed", icon: "feed", label: "Feed" },
  { href: "/nearby", icon: "map", label: "Nearby" },
  { href: "/play", icon: "plus", label: "Play", main: true },
  { href: "/crew", icon: "crew", label: "Crew" },
  { href: "/me", icon: "me", label: "Me" },
];

export function TabBar() {
  const path = usePathname();
  return (
    <nav className="tabs glass dark" aria-label="Main">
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
