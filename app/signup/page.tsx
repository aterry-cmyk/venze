import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { BT } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { signUp } from "@/app/actions/auth";
import { AuthButtons } from "@/components/AuthButtons";
import { authProviders } from "@/lib/auth-providers";
import { safeNext } from "@/lib/safe-next";

export default async function Signup({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next, "");
  const providers = await authProviders();
  const others = providers.google || providers.apple || providers.phone;
  const keep = next ? `?next=${encodeURIComponent(next)}` : "";
  return (
    <AuthShell>
      <BT size={44}>ÚNETE A VENZE</BT>
      {others && <><div className="mt16"><AuthButtons providers={providers} next={next ? `/onboarding?next=${encodeURIComponent(next)}` : undefined} /></div><div className="auth-or">o con tu correo</div></>}
      <Form action={signUp} className="stack mt16">
        {next && <input type="hidden" name="next" value={next} />}
        <div className="field"><label htmlFor="email">Correo</label><input className="input" id="email" name="email" type="email" autoComplete="email" required /></div>
        <div className="field"><label htmlFor="password">Contraseña</label><input className="input" id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
          <span className="t12 mut2">8 caracteres o más, con letras y un número.</span></div>
        <Submit pending="Creando…">Crear cuenta</Submit>
      </Form>
      <p className="center t14 mt16 mut">¿Ya tienes cuenta? <Link href={`/login${keep}`} className="acc b">Entrar</Link></p>
      <p className="mut2 t12 center mt12">Al unirte aceptas los <Link href="/terms" className="ul">términos</Link>. Necesitas 13 años o más.</p>
    </AuthShell>
  );
}
