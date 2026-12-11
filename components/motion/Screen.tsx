import { ViewTransition } from "react";

/**
 * Wraps a screen so it animates in and out with the navigation's direction:
 * tabs slide toward the tab you picked, going deeper comes in from the right, going back from the left.
 * Links set the direction with transitionTypes (see components/motion/links.ts).
 */
export function Screen({ children, className = "page rise" }: { children: React.ReactNode; className?: string }) {
  const by = { "nav-forward": "nav-forward", "nav-back": "nav-back", "tab-next": "tab-next", "tab-prev": "tab-prev", tab: "tab", default: "none" };
  return (
    <ViewTransition enter={by} exit={by} default="none">
      <main className={className}>{children}</main>
    </ViewTransition>
  );
}
