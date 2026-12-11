import { Logo, Wordmark } from "@/components/Logo";
import Link from "next/link";
import { LangSwitch } from "@/components/LangSwitch";
import { getT } from "@/lib/i18n/server";
import { BackButton } from "@/components/BackButton";
/** Sign-in / sign-up frame: night cage court, giant halftone wordmark, floating ball.
 *  `plain` is for long reading (privacy, terms): no photo behind the text.
 *  Both show the language switch at the top right, so visitors can change it before signing in. */
export async function AuthShell({ children, plain }: { children: React.ReactNode; plain?: boolean }) {
  if (plain) return (
    <div className="app t-graphite">
      <div className="auth-lang"><LangSwitch /></div>
      <main className="page bare doc">
        <div className="row g12 mb16"><BackButton fallback="/welcome" /><Link href="/welcome" className="block"><Logo size={40} /></Link></div>
        {children}
      </main>
    </div>
  );
  const t = await getT();
  return (
    <div className="app t-graphite auth">
      <div className="auth-court" aria-hidden />
      <div className="bgfx auth-bg"><div className="aura"><i /><i /><i /></div><div className="streaks"><i /><i /><i /></div><div className="bokeh">{Array.from({ length: 14 }, (_, k) => <i key={k} />)}</div></div>
      <span className="auth-mega" aria-hidden>VENZE</span>
      <img className="auth-ball" src="/brand/ball.png" alt="" />
      <div className="auth-lang"><LangSwitch /></div>
      <main className="page bare auth-main">
        <Logo size={64} className="auth-logo" />
        <Wordmark size={54} />
        <div className="auth-tag">{t("Juega. Graba. Compite.")}</div>
        <div className="mt24">{children}</div>
      </main>
    </div>
  );
}
