import { ViewTransition } from "react";

/** Shown while a screen's data loads: the outline of a screen, shimmering in the tier colour. */
export default function Loading() {
  return (
    <ViewTransition exit="skeleton-out" default="none">
      <main className="page" aria-busy="true" aria-label="Loading">
        <div className="row g12 mb16"><div className="skel sk-title" /><span className="sp" /><div className="skel sk-dot" /></div>
        <div className="skel sk-hero" />
        <div className="grid2 mt12"><div className="skel sk-tile" /><div className="skel sk-tile" /></div>
        <div className="skel sk-row mt12" /><div className="skel sk-row mt8" /><div className="skel sk-row mt8" />
      </main>
    </ViewTransition>
  );
}
