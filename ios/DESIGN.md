# iPhone app: the website's look, done properly

The app must look like the website's "Venze concept" design (app/globals.css, v7 and the light beams section), screen by
screen, not like a plain SwiftUI form. Reference: the website at phone size, signed in as the test account.
"Done" = every item below is built and checked in the cloud simulator screenshots next to the website's screen.

Status: ☐ to do · ◐ built, not yet checked in the simulator · ☑ checked in the simulator against the website

## Foundation
- ☑ Background: a soft light at the top in the player's tier colour, and diagonal light beams (~40°, a wide soft band
  with a thin bright line) that drift slowly; still when Reduce Motion is on
- ☑ Glass cards: dark glass with a bright top edge, 1px light border, 22pt corners, deep soft shadow; a "tier" variant
  with an accent glow and accent border
- ☑ Buttons: lime pill (54pt, arrow, glow, light top edge), glass secondary pill, small 38pt size
- ☑ Chips and the segmented control: pills; the chosen one lime with a glow (replaces the iPhone's grey segmented control)
- ☑ Section heads "Próximos partidos ······ Ver todos →", tags, glowing progress bar, 54pt inputs with a lime focus ring,
  round glass icon buttons
- ◐ The accent follows the player's tier, like the website (Rookie lime, Street teal, Pro blue, Elite orange,
  Legend gold, Major lilac)
- ☑ Floating glass tab bar with the lime "+" (Organizar) in the middle, lime for the current tab
- ☑ The website's photos in the app: court, welcome, night, urban, rooftop, palms, live, the stadium/tunnel/bokeh
  plates, trophy, cleat, ball

## Screens
- ☑ Welcome and sign-in: photo, beams, big title, the website's layout
- ☑ Partidos: VENZE wordmark, bell with unread count, avatar; photo hero (your next game, or "Organiza el primero");
  upcoming games as photo rows with a join pill; Más as glass tiles
- ☑ Organizar: photo hero "CREA TU PARTIDO", game types as chips with icons, glass form rows, glowing button at the bottom
- ☑ Perfil: ring avatar with tier crown and position, views / followers / games, XP bar to the next level,
  tabs Resumen · Destacados · Vitrina · Estadísticas, the performance chart
- ☑ Equipo: big title, lime segmented control, team chat row, team card with crest, invite card with the glowing
  WhatsApp button, stats tiles
- ◐ Feed: the website's overlay (gradient, glass action buttons, author row, goal tag)
- ☑ Ranking: Jugadores · Clubes · Distritos (clubs and districts are missing in the app today), season chips,
  your place card, rows with avatars
- ☑ Torneos list: header with the explanation, rows with a status tag
- ◐ Tournament and event pages, the draft room: glass styling, not yet the website's full layout
- ☑ Tu camino: "Cómo sumas" points grid, tiers, the Major card (today's progress screen is plainer than the website's)
- ◐ Game page (scoreboard header, glass player lists) and notices (glass rows, icons): built, not yet in the screenshot tour
- ☐ 3D avatar, challenges, Cómo funciona, create account and first setup: the same components

## Check
- ☐ Cloud screenshots of every screen above, next to the website's, in Spanish, English and Portuguese; differences fixed
