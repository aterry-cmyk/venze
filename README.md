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

## Official events (0008)
Staff create them in **Staff → Create an official event**: 8 crews, two groups of four (3 pts a win, 1 a draw), top two to the semi-finals, then a final. Free entry; the prize is paid by Venze outside the app and recorded with **Mark prize as paid**.
- Captains register a roster of 5–10 crew members (5v5), everyone at least the event's minimum age (18 by default) on event day, nobody on two rosters. Invite-only events are registered by staff (the Final Four).
- Every rostered player accepts the waiver in the app (`lib/events.ts`, versioned; the text is a draft for a lawyer to review). A crew needs 5 signed waivers before **Start the event** will draw the groups.
- Check-in: the event page shows a QR code (organiser/staff only) that opens `/e/<slug>/in?code=…`. Signing in returns there; one tap checks the player in for all their event games. Opens 3 hours before kick-off.
- `/e/<slug>` is the public poster (no account needed): prize, countdown, crews, tables, bracket. It shows crew names and signed-waiver counts, never player names.
- Event games give no fair-play penalty and skip the anti-farm rule; group games may end level, knockouts need a winner. Winners show as titles on the crew page.

## Player draft (0009)
An official event can form its teams by draft instead of crew registration (Staff → Create an official event → **Player draft**).
- Players enter solo from the event page (age-checked, waiver accepted on entry, and they agree to their name, level and position being shown on the public draft board).
- Staff name 8 captains from the pool, each with a team name and tag. Drafted teams are event-only crews (`crews.event_id`): nobody leaves their own crew.
- **Start the draft** draws the pick order at random. Picks snake (1→8, 8→1). Each pick has a clock (45–180s); when it runs out the best available player by level is picked automatically. The clock runs on the server (`draft_tick`, called by every board refresh and by the 5-minute job).
- `/e/<slug>/draft` is the draft room, public so anyone can watch: on the clock, up next, a pick reveal, available players, the board by round and every team. The captain on the clock gets a Draft button. It refreshes every 2 seconds while live (`/api/draft/<slug>`).
- When the draft is done the event runs like any other: Start the event, QR check-in, groups, semis, final.

## Sign-in methods and look (v4)
- **Pitch tones**: deep forest greens with a mint accent (`v4` layer at the end of `app/globals.css`). The tier colour stays on badges and player cards; the app accent is always green.
- **Continue with Apple / Google / phone / email** on Welcome, Sign in and Join. Each button appears only when that provider is switched on in Supabase Auth (`lib/auth-providers.ts` reads `/auth/v1/settings`, re-checked every minute), so nothing shows that doesn't work.
- Apple and Google go through `/auth/callback`; a cancelled sign-in lands on `/login?failed=1`. Their name prefills onboarding.
- Phone: `/login/phone` texts a 6-digit code (`signInWithOtp`), the same screen for new and returning players. Numbers need a country code (`lib/phone.ts`).
- Every new account, whatever the method, goes through onboarding (date of birth, under-16 protections).

## Games in Lima first (0010–0012, neutral Spanish, region config)
- Neutral Spanish (no local slang: "partido", not "pichanga"). Country specifics (currency, areas, payment apps, time zone) live in `lib/region.ts`; Peru is the first region.
- Spanish only (es-PE) for now. Older database messages are translated on display (`lib/db-messages.ts`).
- Tabs: **Feed · Cerca · Organizar (+) · Equipo · Perfil**. Home is the feed; "Hoy" (`/play`) has your next game, events and first steps.
- **Cerca**: courts by Lima/Callao district (`lib/districts.ts`, approximate centres), paid (with S/ per hour) or free, "confirmada" once staff verify price and contact. Pichangas and events tabs.
- **Organizar**: format, court (hourly price fills the cost), date/time, cost split per player, the organizer's Yape/Plin (only players see it). Venze never handles money; the organizer ticks who paid.
- **Game**: one "Me apunto" button, WhatsApp share, balanced teams by level, check-in at the court, then everyone checked in votes the winner and an MVP. Half of them agreeing decides it; 3 hours after the end the game pays out: +25 for playing, +25 for a win (6+ players, 3 paid wins a day), +50 MVP (2+ votes). No-shows lower reliability. Tournaments keep captains' score reports.
- **Equipo**: your team with a WhatsApp invite link (`/join/<code>`, instant join) and friends (people you follow, plus "Jugaste con" suggestions).
- **Perfil · Progreso**: games, wins, MVPs, goals on video (only clips from a pichanga you checked into count), reliability and streak.
- **Feed**: your district first; staff can post TikTok/YouTube videos (official embed players) from Equipo Venze.
- **Staff courts** (`/admin/courts`): confirm courts players add, edit them, and search Google Maps by district (needs `GOOGLE_MAPS_API_KEY` in Vercel, Places API enabled). Results are leads, published "por confirmar".

## Favourite teams (0013)
- Onboarding and Ajustes ask "¿De qué equipo eres?": a club (Peru's clubs first, then other leagues) and a national team (defaults to the player's country). Shown as fan badges on the profile, in the team's colours. No crests (trademarks).
- The feed mixes in the newest videos from those teams' **official YouTube channels**: one after every three local posts, played with YouTube's own player, only videos YouTube allows to be embedded.
- Videos are fetched at most every 3 hours per team, after a feed page is sent (`after()`), so nobody waits. Needs `YOUTUBE_API_KEY` (YouTube Data API v3) and `INGEST_KEY` (set in Vercel; matches `app_private.ingest_key`).
- Staff link each team to its channels at **Equipo Venze → Equipos** (`/admin/teams`): paste `@handle`, a channel link or a `UC…` id. Teams can be added or hidden there.

## Game carrier (0014)
- Whoever organizes a match starts in charge, and can hand it to any player who joined ("Quién lleva el partido" on the game page). The carrier makes the teams, sets where to pay, ticks who paid and can cancel. They can pass it on; the organizer can always take it back; if the carrier leaves the game it goes back to the organizer.
- `games.carrier`, `game_boss(game)`, `set_game_carrier(game, user|null)`. Nobody can write `games` directly, so the carrier only changes through that function (tested).

## Glass look (v6)
- The Venze mark is two glass blades forming a V (`components/Logo.tsx`, `public/brand/logo/venze-glass.svg`): white rim, teal body, dark core.
- The app uses the same material: frosted panels and glass pill buttons. Players start on teal; each tier keeps its own colour (Neon green, Electric blue, Fire orange, Platinum lilac).

## Languages (es · en · pt)
- Spanish is the source text. Every string is written in Spanish and wrapped: `const t = await getT()` in server components and actions (`lib/i18n/server.ts`), `const t = useT()` in client components (`components/I18n.tsx`). English and Portuguese (Brazil) live in `lib/i18n/{en,pt}/<area>.ts`, keyed by the exact Spanish text; anything missing shows in Spanish.
- The language comes from the `venze_lang` cookie (ES · EN · PT switch on the sign-in screens, onboarding and Ajustes), otherwise the browser's language, otherwise Spanish.
- Server actions return Spanish messages; `Form` translates them on screen. Messages the database writes with values in them ("Este partido es para nivel 5 a 20.") match `{placeholder}` keys; short keys only match numbers, so "{n} equipos" never half-translates other text.
- Dates follow the language (`when(iso, lang)`, `ago(iso, lang)`, `regionTime(iso, REGION, lang)`); money keeps the region's currency.
- `tests/i18n.test.ts` covers lookups, placeholders, pattern matching and browser-language detection.

## New-player flow (0015)
- **Sign up** with Apple, Google, Facebook or a phone number. Email sign-up only shows while none of those is switched on in Supabase Auth (existing email accounts can always sign in).
- **Phone check:** once SMS is on (Supabase Auth → Phone, e.g. Twilio), every player confirms a phone before anything else (`/verify-phone`, `updateUser({ phone })` → `verifyOtp(type: "phone_change")`). Off until then.
- **Onboarding** (`components/OnboardingFlow.tsx`): one question per screen — name or nickname, birth date, home district (or "use my location"), photo (else an automatic avatar), level (beginner/amateur/semi pro/pro), position, foot, team or school if under 20, club and national team, up to 3 favourite players, up to 3 areas where they play. Username is made from the name. Then the tutorial, then the feed with their team's videos first.
- **Invites:** `/i/<handle>` remembers who invited you for 30 days; it's set once at onboarding (`set_player_details`) and can't be edited. A friend counts once they finished onboarding and verified their phone (`my_invites()`).
- **First-game promo:** until a player organizes a game, the feed opens with "Arma tu primer 1v1" (1v1 preselected). The prize ($10, `PROMO` in `lib/invite.ts`) is claimed when they played the 1v1 they organized and have 10 verified friends (`claim_first_game_reward`). Venze doesn't move money: staff see claims in /admin and mark them paid. Needs written promo terms before launch.
- **Profile → Cuenta:** scouting request (opens at 50 games; staff see it in /admin), Merch (opens `MERCH_URL` inside the app; hidden without it), delete account (`delete_my_account`: removes the player and their files; games they organized that nobody played are cancelled; played results stay without their name).
- **Not possible on the web:** Apple Health / Health Connect need a native app.
