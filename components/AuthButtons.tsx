import Link from "next/link";
import { Form } from "@/components/Form";
import { oauth } from "@/app/actions/auth";
import { socialOrPhone, type Providers } from "@/lib/auth-providers";
import { getT } from "@/lib/i18n/server";

const AppleLogo = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden><path fill="currentColor" d="M16.37 12.6c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.64.8-3.33.8-.69 0-1.74-.78-2.87-.76-1.47.02-2.83.86-3.59 2.18-1.54 2.66-.39 6.6 1.1 8.76.73 1.06 1.6 2.24 2.73 2.2 1.1-.05 1.51-.71 2.84-.71 1.32 0 1.7.71 2.86.69 1.18-.02 1.93-1.07 2.65-2.13.84-1.22 1.18-2.41 1.2-2.47-.03-.01-2.27-.87-2.29-3.45zM14.2 6.13c.6-.74 1.01-1.75.9-2.77-.87.04-1.93.58-2.55 1.31-.56.64-1.05 1.68-.92 2.67.97.08 1.96-.49 2.57-1.21z"/></svg>
);
const GoogleLogo = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
    <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.09 3.57-5.16 3.57-8.81z"/>
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.92l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24z"/>
    <path fill="#FBBC05" d="M5.29 14.28A7.2 7.2 0 0 1 4.91 12c0-.79.14-1.56.38-2.28v-3.1H1.29a12 12 0 0 0 0 10.76l4-3.1z"/>
    <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.43-3.43A11.98 11.98 0 0 0 12 0 12 12 0 0 0 1.29 6.62l4 3.1C6.23 6.88 8.88 4.77 12 4.77z"/>
  </svg>
);
const FacebookLogo = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden><path fill="#1877F2" d="M24 12a12 12 0 1 0-13.88 11.85v-8.38H7.08V12h3.04V9.36c0-3 1.79-4.67 4.53-4.67 1.31 0 2.69.24 2.69.24v2.95h-1.52c-1.49 0-1.96.93-1.96 1.88V12h3.33l-.53 3.47h-2.8v8.38A12 12 0 0 0 24 12z"/><path fill="#fff" d="M16.67 15.47 17.2 12h-3.33V9.76c0-.95.47-1.88 1.96-1.88h1.52V4.93s-1.38-.24-2.69-.24c-2.74 0-4.53 1.66-4.53 4.67V12H7.08v3.47h3.05v8.38a12.1 12.1 0 0 0 3.75 0v-8.38z"/></svg>
);
const PhoneIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/></svg>
);
const MailIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg>
);

/** "Continue with …" for every sign-in method that's switched on. Each one signs in or creates the account. */
export async function AuthButtons({ providers, next, email }: { providers: Providers; next?: string; email?: { href: string; label?: string } }) {
  const t = await getT();
  const keep = next ? <input type="hidden" name="next" value={next} /> : null;
  return (
    <div className="stack auth-buttons">
      {providers.apple && (
        <Form action={oauth} className="stack">{keep}<input type="hidden" name="provider" value="apple" />
          <button type="submit" className="abtn apple"><AppleLogo /> {t("Continuar con Apple")}</button></Form>
      )}
      {providers.google && (
        <Form action={oauth} className="stack">{keep}<input type="hidden" name="provider" value="google" />
          <button type="submit" className="abtn google"><GoogleLogo /> {t("Continuar con Google")}</button></Form>
      )}
      {providers.facebook && (
        <Form action={oauth} className="stack">{keep}<input type="hidden" name="provider" value="facebook" />
          <button type="submit" className="abtn facebook"><FacebookLogo /> {t("Continuar con Facebook")}</button></Form>
      )}
      {providers.phone && <Link href={`/login/phone${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="abtn"><PhoneIcon /> {t("Continuar con celular")}</Link>}
      {email && providers.email && (socialOrPhone(providers)
        ? <Link href={email.href} className="abtn"><MailIcon /> {t(email.label ?? "Continuar con correo")}</Link>
        : <Link href={email.href} className="abtn primary">{t(email.label ?? "Empezar")}</Link>)}
    </div>
  );
}
