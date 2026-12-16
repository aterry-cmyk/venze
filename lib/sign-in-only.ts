// The preview build (Vercel "preview", used for the demo) only signs existing accounts in: no sign-up and no
// email links. The production app is unchanged. SIGN_IN_ONLY=1 turns it on anywhere else (local checks).
export function signInOnly(): boolean {
  return process.env.VERCEL_ENV === "preview" || process.env.SIGN_IN_ONLY === "1";
}
