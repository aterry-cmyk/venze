import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { BT } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { sendLink, signIn } from "@/app/actions/auth";
import { safeNext } from "@/lib/safe-next";
import { AuthButtons } from "@/components/AuthButtons";
import { authProviders } from "@/lib/auth-providers";

export default async function Login({ searchParams }: { searchParams: Promise<{ expired?: string; link?: string; next?: string; failed?: string }> }) {
  const [q, providers] = await Promise.all([searchParams, authProviders()]);
  const others = providers.google || providers.apple || providers.phone;
  const next = safeNext(q.next, "");
  const keep = next ? <input type="hidden" name="next" value={next} /> : null;
  return (
    <AuthShell>
      <BT size={44}>SIGN IN</BT>
      {q.expired && <p className="err mt12">That link has expired or was already used.</p>}
      {next.startsWith("/e/") && <p className="mut t14 mt8">Sign in to check in at the event.</p>}
      {q.failed && <p className="err mt12">Sign-in didn&apos;t finish. Try again, or use another way.</p>}
      {others && <><div className="mt16"><AuthButtons providers={providers} next={next || undefined} /></div><div className="auth-or">or with email</div></>}
      {q.link ? (
        <Form action={sendLink} className="stack mt16">
          {keep}
          <div className="field"><label htmlFor="email">Email</label><input className="input" id="email" name="email" type="email" autoComplete="email" required /></div>
          <Submit pending="Sending…">Email me a link</Submit>
          <Link href="/login" className="center mut t14">Use my password</Link>
        </Form>
      ) : (
        <Form action={signIn} className="stack mt16">
          {keep}
          <div className="field"><label htmlFor="email">Email</label><input className="input" id="email" name="email" type="email" autoComplete="email" required /></div>
          <div className="field"><label htmlFor="password">Password</label><input className="input" id="password" name="password" type="password" autoComplete="current-password" required /></div>
          <Submit pending="Signing in…">Sign in</Submit>
          <div className="row t14" style={{ justifyContent: "space-between" }}>
            <Link href="/login?link=1" className="mut">Email me a link</Link>
            <Link href="/reset" className="mut">Forgot password?</Link>
          </div>
        </Form>
      )}
      <p className="center t14 mt16 mut">New here? <Link href="/signup" className="acc b">Create account</Link></p>
    </AuthShell>
  );
}
