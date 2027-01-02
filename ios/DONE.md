# Native iPhone app: what "done" means

The app is done when **no screen opens the website**. Every item below is a native SwiftUI screen, talks to the
database or to Venze's own server endpoints (never a web page), and has been checked in the simulator as a real player
would use it. Only outside links stay outside: email confirmation links, and the terms and privacy documents.

Status: ☐ to do · ◐ built, not yet checked in the simulator · ☑ done and checked in the simulator

## Website features the app still lacks (found comparing every website page, Jan 2)
- ◐ Perfil: performance chart (points per week), best videos, fan badges (club, national team), your team row, quick
  actions (Subir un gol, Subir video, Retos, Ranking), the "Gana $10" invite reward (first 1v1 + 10 verified friends,
  claim the prize), scouting request after 50 games, player card with recent form (Estadísticas tab)
- ◐ Revisar retos: the review queue for verified players and level 21+ (approve or reject goal videos)
- ◐ Ranking: Clubes and Distritos tabs
- ◐ Tu camino: "Cómo sumas" points table and the Major card (the website's /path)
- ◐ Major League page (/league) and its invitation (/league/invite)
- ◐ The level-up page (/levelup) and the level-up celebration (shield, rays, the level counting up) when a level-up notice is unread
- ◐ Cerca (/nearby): courts (paid/free), games and events in an area, in tabs
- ◐ A court's own page (/courts/[id]): tags, price, sizes, booking by WhatsApp, games, zone leaders; another team's page (/crews/[id]): record, titles, zones, players, challenge or ask to join
- ◐ First run like the website: the tutorial before setup (/tutorial)
- ☐ Phone verification and Apple/Google/Facebook sign-in (only email sign-in is switched on in Supabase today)
  when they're switched on in Supabase (today only email is on, so the website doesn't ask for them either)
- ☐ Links that open the app: team invite (/join/[code]), friend invite (/i/[handle]), games (/games/[id]), events (/e/[slug])
  as universal links (needs the website to publish apple-app-site-association)
- ◐ Merch link in the profile (when MERCH_URL is set): needs the website's new /api/native/config live
- ◐ Feed: Para ti (your area first, your teams' official videos mixed in) · Siguiendo · Tendencias · Equipo, search,
  and the "Arma tu primer 1v1" invitation until the first game you organize
- ◐ Organizar: adding a court (Agrégala) and playing as your team / challenging a team
- ◐ Partidos home: first steps checklist, clips of the moment, competitions
- ☐ "Entrar con un enlace" (email link sign-in): needs venze:// added to Supabase's allowed redirect addresses

## Simulator check so far (cloud build, test account, English/Spanish/Portuguese)
Opened and showing real data, nothing crashing: launch, Partidos (with the notifications card), Feed, courts map,
Organizar, Perfil (trophies), Equipo, tournaments list and a tournament page, leaderboard, notices, progress,
3D avatar, challenges, Cómo funciona. Not yet tapped through as a player: creating an account and first setup,
joining/voting in a game, chat, uploads, event registration, QR check-in, the draft, push. Those stay ◐ until they are.

## Account
- ◐ Create account (email + password, same password rules as the website), "check your email" step, sign in after confirming
- ◐ First setup, every step the website asks: name (checked by the moderator), birth date (13+, under-16 protected),
  country / region / area, photo, level, position, foot, school team (under 20), favourite club and national team,
  favourite players (up to 3), where you play (up to 3 areas)
- ☑ Sign in, forgot password
- ◐ Edit profile (same fields, name and bio checked by the moderator)
- ☑ Delete account · Sign out

## Feed
- ☑ Full-screen feed, autoplay, likes, share
- ◐ Comments: read, write (moderated), delete your own, report
- ◐ Upload a clip or photo (camera or library, goal tag, court, caption; moderated; held for review when needed)
- ◐ Player profile from a post (their clips, follow / unfollow)

## Partidos
- ☑ Your games, open games nearby, courts map, court sheet, directions
- ◐ Game page complete: teams (make teams), payments (mark paid, pay-to), hand over the game, vote the result and MVP,
  report score (tournament games), dispute, cancel
- ◐ Ranking (season or all time, your place, block avatars)
- ◐ Notifications (list, mark read, each opens its native screen or tab)
- ◐ Championships: list, detail, create a tournament, enter a team, draw the bracket; official events: register a team with its players,
  waiver (the website's text), withdraw, QR check-in with the camera (or type the code), table and games; draft: sign up, live draft room, captains pick

## Organizar
- ☑ Create a game

## Equipo
- ◐ My team: create, join by code or link, requests (accept / decline), roles, leave
- ◐ Team chat (live, moderated)
- ◐ Friends (follow list, invite link)
- ◐ Challenge a team, zones

## Perfil
- ☑ Stats, sign out, delete account
- ◐ Progress (level, points to the next one, every tier and what it unlocks)
- ◐ Trophy cabinet (cups, season medals, achievements with progress) on your profile and on other players' pages
- ◐ Retos (challenges: list, what you sent, record or pick a video and send it)
- ◐ 3D avatar: the website's 3D footballer rebuilt in SceneKit (spin, idle, kick, celebrate), every option, saved the same way;
  the drawn bust shows wherever a player appears (feed, comments, game, team, friends, ranking, profiles), like the website
- ◐ Cómo funciona (the website's tutorial slides)

## Everywhere
- ◐ Push notifications (native, Apple's push service): asks once the player is set up, saves the phone for that player,
  shows them while the app is open, a tap opens the right screen, signing out stops them. Same path as the website's pushes:
  the database lists the player's iPhones with every push and the website's /api/push sends them through Apple in the
  phone's language (migration 0033, tests in rules.sql and tests/apns.test.ts). **Needs from you:** an Apple push key
  (.p8) in the console, Push Notifications turned on for com.venze.app, and 0033 applied live; checked on a real iPhone only
- ◐ Spanish, English and Portuguese, following the phone's language (or iPhone Settings → Venze → Language): the website's own
  dictionaries and lookup rules (tested to give the website's answers); 236 texts only the app shows were added to the
  website's dictionaries (lib/i18n/{en,pt}/app.ts); dates in the player's language; permission prompts translated;
  the cloud build fails if a text has no translation
- ◐ Titles in the Venze headline font on every screen (large and inline navigation titles)

## No website inside the app
- ◐ The website fallback screen is removed; nothing in the app can open a Venze web page. TikTok and YouTube clips in the
  feed still play in those services' own embedded players (that's how their videos are allowed to be shown), and the
  terms and privacy documents open in Safari.

## Server endpoints the app needs (website repository, `app/api/native/*`)
- ◐ Finish setup (done, tested against the real database) and edit profile (moderator check, then the same database functions as the website)
- ◐ Comment, post, team chat message, edit profile (moderator check; built in lib/posting.ts, shared with the website)
- ◐ Save push device (database function save_ios_device, migration 0033; not live yet)
