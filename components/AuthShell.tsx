/** Sign-in / sign-up frame: night cage court, giant halftone wordmark, floating ball. */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="app t-graphite auth">
      <div className="auth-court" aria-hidden />
      <span className="auth-mega" aria-hidden>VENZE</span>
      <img className="auth-ball" src="/brand/ball.png" alt="" />
      <main className="page bare auth-main">
        <img src="/brand/tier-fire.png" alt="Venze" className="auth-icon" />
        {children}
      </main>
    </div>
  );
}
