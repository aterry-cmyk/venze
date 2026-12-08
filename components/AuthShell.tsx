import { Bg } from "./ui";
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="app t-fire">
      <Bg plate="stadium" />
      <main className="page bare" style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", justifyContent: "flex-end", paddingBottom: "calc(36px + env(safe-area-inset-bottom))" }}>
        <img src="/brand/tier-fire.png" alt="Venze" style={{ width: 64, height: 64, borderRadius: 15, marginBottom: 18 }} />
        {children}
      </main>
    </div>
  );
}
