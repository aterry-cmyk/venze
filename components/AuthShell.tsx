import Link from "next/link";
/** Sign-in / sign-up frame: night cage court, giant halftone wordmark, floating ball.
 *  `plain` is for long reading (privacy, terms): no photo behind the text. */
export function AuthShell({ children, plain }: { children: React.ReactNode; plain?: boolean }) {
  if (plain) return (
    <div className="app t-graphite">
      <main className="page bare doc">
        <Link href="/welcome" className="block"><img src="/brand/tier-fire.png" alt="Venze" className="auth-icon" /></Link>
        {children}
      </main>
    </div>
  );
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
