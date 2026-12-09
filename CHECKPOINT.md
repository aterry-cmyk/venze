# Checkpoint · 2026-12-09

Saved before simplifying the app. Branch `checkpoint/2026-12-09` points here; `main` moves on.

## What's live (venze-app.vercel.app, Supabase qlbfotjymkrdjjetefom)
- Accounts: email + password / magic link. Apple, Google and phone buttons are built and appear once switched on in Supabase Auth (not configured yet).
- Onboarding with date of birth; under-16 protected accounts.
- Pick-up games: create, join, geofenced check-in, two-captain score confirmation, disputes, points, levels, tiers.
- Crews, zones (crew control of courts), crew chat, feed with clips, goal challenges with video review, Platinum league.
- Official events (0008): groups + knockouts, rosters, waivers, QR check-in, public page `/e/<slug>`, titles.
- Player draft (0009): solo entry, 8 captains, live snake draft with pick clock and auto-pick, public draft room `/e/<slug>/draft`.
- Look: v4 "pitch" greens.
- Tests: 140 database checks (`npm run test:db`), 25 unit tests, smoke test of every screen (`e2e/smoke.mjs`), event and draft browser runs.

## Waiting on the owner
- Supabase → Authentication → URL Configuration: Site URL `https://venze-app.vercel.app`, redirect `https://venze-app.vercel.app/**`.
- Google / Apple / phone (Twilio) provider credentials.
- Staff access for the owner's account (send the username).
- A lawyer's review of the waiver (`lib/events.ts`).
- Cities and dates for the four launch events. Market: Peru (Lima).

## Open questions being decided next
- Simplify for launch: crews can only be created at first (nobody to join), too many systems for an empty city.
- Courts: find real courts near a district (Peru), paid canchas sintéticas and free losas.
- Whether to track goals and wins at all, given honesty.

## Update · after the Lima rebuild (main = Spanish pichanga version)
The checkpoint branch `checkpoint/2026-12-09` still holds the English, crew-first version.
Waiting on the owner now:
- Launch districts (courts must be seeded and confirmed there). Court finder needs `GOOGLE_MAPS_API_KEY` in Vercel.
- Lawyer review of the Spanish waiver and the privacy/terms drafts.
- Everything from the list above (Supabase URLs, sign-in providers, staff access for the owner).
