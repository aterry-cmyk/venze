import { AuthShell } from "@/components/AuthShell";
import { BT } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { sendReset, setPassword } from "@/app/actions/auth";
import { getSession } from "@/lib/me";

export default async function Reset() {
  const signedIn = !!(await getSession());
  return (
    <AuthShell>
      <BT size={40}>{signedIn ? "NEW PASSWORD" : "RESET PASSWORD"}</BT>
      {signedIn ? (
        <Form action={setPassword} className="stack mt16">
          <div className="field"><label htmlFor="password">New password</label><input className="input" id="password" name="password" type="password" autoComplete="new-password" minLength={8} required /></div>
          <Submit pending="Saving…">Save password</Submit>
        </Form>
      ) : (
        <Form action={sendReset} className="stack mt16">
          <div className="field"><label htmlFor="email">Email</label><input className="input" id="email" name="email" type="email" autoComplete="email" required /></div>
          <Submit pending="Sending…">Send reset link</Submit>
        </Form>
      )}
    </AuthShell>
  );
}
