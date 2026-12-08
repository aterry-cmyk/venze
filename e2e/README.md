# Browser journey tests

Two signed-in players on emulated iPhones against a running app (`npm run build && npm start`), or the live site with `BASE=https://venze-app.vercel.app`:

- `journey.mjs`: sign up → onboarding → crew → add court → create ranked 1v1 → join → GPS check-in → report → confirm → +100 points.
  It pauses twice (`TRAVEL1`, `TRAVEL2`) for the runner to move that test game's kick-off (check-in opens 30 min before; scores after kick-off).
- `social.mjs`: post a real video clip, like it, send a goal video for review, crew chat, activity.

Accounts: `qa-alpha@venze.test` / `qa-bravo@venze.test` (test-only, confirmed in the database).
