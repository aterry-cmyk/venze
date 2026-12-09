import Link from "next/link";
import { notFound } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { BT } from "@/components/ui";
import { PhoneSignIn } from "@/components/PhoneSignIn";
import { authProviders } from "@/lib/auth-providers";
import { safeNext } from "@/lib/safe-next";

export default async function PhoneLogin({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next, "");
  if (!(await authProviders()).phone) notFound();
  return (
    <AuthShell>
      <BT size={44}>TU NÚMERO</BT>
      <p className="mut t14 mt8">Seas nuevo o no, es igual: te enviamos un código por SMS.</p>
      <PhoneSignIn next={next || undefined} />
      <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="center t14 mut mt16" style={{ display: "block" }}>Otras formas de entrar</Link>
    </AuthShell>
  );
}
