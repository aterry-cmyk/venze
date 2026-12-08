# Venze

Street football: real games, real points, crews on the map. Next.js 16 + Supabase. Live at https://venze-app.vercel.app.

## Where the rules live
Points, levels, check-in, score confirmation, disputes, anti-farming, goals review and championships are enforced **in the database**
(`supabase/migrations/0002_rules.sql`), with row-level security on every table (`0003_security.sql`). The app only calls those functions;
nobody, including the app, writes points or results directly.

## Checks
| Command | What it proves |
|---|---|
| `npm run check` | types, lint, unit tests, production build |
| `npm test` | unit tests (level math mirrors the database, safe redirects, error messages) |
| `npm run test:db` | 86 rules + security checks on a throwaway local Postgres |
| `npm run test:smoke` | every screen opens as a signed-in player with no crash or server error (`BASE=` for the live site) |
| `node e2e/journey.mjs` | two players: crew → court → ranked game → GPS check-in → two-captain score → points |

## Structure
- `app/(app)/*` screens (signed in), `app/actions/*` server actions (each calls one database rule)
- `components/motion/*` screen transitions, live banner, full-screen moments, count-ups
- `lib/must.ts` failed queries throw to the error screen instead of looking like empty lists
- Images and fonts are served from the Supabase `site` bucket through rewrites in `next.config.ts`
