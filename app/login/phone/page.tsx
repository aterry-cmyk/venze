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
      <BT size={44}>YOUR NUMBER</BT>
      <p className="mut t14 mt8">New or returning, it&apos;s the same: we text you a code.</p>
      <PhoneSignIn next={next || undefined} />
      <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="center t14 mut mt16" style={{ display: "block" }}>Other ways to sign in</Link>
    </AuthShell>
  );
}
