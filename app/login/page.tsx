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
      <BT size={44}>ENTRAR</BT>
      {q.expired && <p className="err mt12">Ese enlace venció o ya se usó.</p>}
      {next.startsWith("/e/") && <p className="mut t14 mt8">Entra para hacer check-in en el evento.</p>}
      {q.failed && <p className="err mt12">No se completó el ingreso. Intenta de nuevo o usa otra forma.</p>}
      {others && <><div className="mt16"><AuthButtons providers={providers} next={next || undefined} /></div><div className="auth-or">o con tu correo</div></>}
      {q.link ? (
        <Form action={sendLink} className="stack mt16">
          {keep}
          <div className="field"><label htmlFor="email">Correo</label><input className="input" id="email" name="email" type="email" autoComplete="email" required /></div>
          <Submit pending="Enviando…">Envíame un enlace</Submit>
          <Link href="/login" className="center mut t14">Usar mi contraseña</Link>
        </Form>
      ) : (
        <Form action={signIn} className="stack mt16">
          {keep}
          <div className="field"><label htmlFor="email">Correo</label><input className="input" id="email" name="email" type="email" autoComplete="email" required /></div>
          <div className="field"><label htmlFor="password">Contraseña</label><input className="input" id="password" name="password" type="password" autoComplete="current-password" required /></div>
          <Submit pending="Entrando…">Entrar</Submit>
          <div className="row t14" style={{ justifyContent: "space-between" }}>
            <Link href={`/login?link=1${next ? `&next=${encodeURIComponent(next)}` : ""}`} className="mut">Entrar con un enlace</Link>
            <Link href="/reset" className="mut">¿Olvidaste tu contraseña?</Link>
          </div>
        </Form>
      )}
      <p className="center t14 mt16 mut">¿Eres nuevo? <Link href={`/signup${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="acc b">Crear cuenta</Link></p>
    </AuthShell>
  );
}
