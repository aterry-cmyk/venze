import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { BT } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { signUp } from "@/app/actions/auth";
import { AuthButtons } from "@/components/AuthButtons";
import { authProviders } from "@/lib/auth-providers";

export default async function Signup() {
  const providers = await authProviders();
  const others = providers.google || providers.apple || providers.phone;
  return (
    <AuthShell>
      <BT size={44}>JOIN VENZE</BT>
      {others && <><div className="mt16"><AuthButtons providers={providers} /></div><div className="auth-or">or with email</div></>}
      <Form action={signUp} className="stack mt16">
        <div className="field"><label htmlFor="email">Email</label><input className="input" id="email" name="email" type="email" autoComplete="email" required /></div>
        <div className="field"><label htmlFor="password">Password</label><input className="input" id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
          <span className="t12 mut2">8+ characters, letters and a number.</span></div>
        <Submit pending="Creating…">Create account</Submit>
      </Form>
      <p className="center t14 mt16 mut">Have an account? <Link href="/login" className="acc b">Sign in</Link></p>
      <p className="mut2 t12 center mt12">By joining you agree to the <Link href="/terms" className="ul">terms</Link>. You must be 13 or older.</p>
    </AuthShell>
  );
}
