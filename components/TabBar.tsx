"use client";
import Link from "@/components/motion/Go";
import { usePathname } from "next/navigation";
import { Icon } from "./Icon";
import { TAB } from "./motion/links";
import { useT } from "./I18n";

const TABS = [
  { href: "/feed", icon: "feed", label: "Feed", also: ["/p/", "/post"] },
  { href: "/play", icon: "games", label: "Partidos", also: ["/nearby", "/games/", "/courts", "/championships", "/e/", "/notifications"] },
  { href: "/games/new", icon: "plus", label: "Organizar", main: true },
  { href: "/crew", icon: "crew", label: "Equipo", also: ["/zones"] },
  { href: "/me", icon: "me", label: "Perfil", also: ["/u/", "/path", "/goals", "/review"] },
];

export function TabBar() {
  const path = usePathname();
  const t = useT();
  const on = (x: (typeof TABS)[number]) => !path.startsWith("/games/new") && (path.startsWith(x.href) || (x.also ?? []).some((p) => path.startsWith(p)));
  return (
    <nav className="tabs" aria-label={t("Menú")}>
      {TABS.map((x) =>
        x.main ? (
          <Link key={x.href} href={x.href} transitionTypes={TAB} className="tabplay" aria-label={t(x.label)}>
            <Icon name={x.icon} />
          </Link>
        ) : (
          <Link key={x.href} href={x.href} transitionTypes={TAB} className={`tab${on(x) ? " on" : ""}`}>
            <Icon name={x.icon} />
            {t(x.label)}
          </Link>
        ),
      )}
    </nav>
  );
}
