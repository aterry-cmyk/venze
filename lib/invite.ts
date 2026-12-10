/** Who invited a new player: set by /i/<handle>, read once at onboarding. */
export const REF_COOKIE = "venze_ref";
/** The first-game promo: organize and play a 1v1, and bring friends who verify their phone. */
export const PROMO = { amount: "$10", invites: 10 } as const;
export function inviteLink(origin: string, handle: string) {
  return `${origin}/i/${encodeURIComponent(handle)}`;
}
