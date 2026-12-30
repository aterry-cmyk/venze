# Venze for iPhone (native)

A SwiftUI app on the same Supabase database as the website. Same accounts, same games, same rules.

- `Venze/`: the app's screens (SwiftUI). Every file in this folder is in the app automatically (Xcode 16 folder sync).
- `VenzeKit/`: the shared core: settings, data shapes, every database call, and the web session cookie. It has no
  screens, so it also builds and tests on Linux (`swift test` inside `VenzeKit`).
- `Venze-Info.plist`: permissions (location, camera, photos, microphone), fonts and the launch screen.

## What's native and what's not yet

| Native | From the website, inside the app (signed in automatically) |
|---|---|
| Sign in (email + password), forgot password | Create an account and first setup |
| Feed: full screen, swipe, autoplay, likes, share | Comments, uploading a video |
| Partidos: your games, open games near you | Championships, ranking, notifications, how it works |
| Courts map (Apple Maps, clusters, your location, directions) | |
| Game page: join, leave, check-in at the court, share | Teams, payments, votes and result |
| Organizar: create a game | |
| Perfil: stats, sign out, delete account | Edit profile, 3D avatar, progress, goals |
| | Equipo (the team tab) |

Screens move from the right column to the left one at a time. Push notifications, Spanish/English/Portuguese, and
Sign in with Apple (required once Google or Facebook sign-in is switched on) are still to come.

## Build it

You need a Mac with **Xcode 16 or newer** and, to put it on TestFlight, a paid **Apple Developer Program** membership.

1. Open the project:
   ```bash
   open ios/Venze.xcodeproj
   ```
   Xcode downloads the Supabase package the first time (a minute or two).
2. Click **Venze** (top of the left panel) → **Signing & Capabilities** → tick **Automatically manage signing** → pick
   your **Team**. The bundle ID is `com.venze.app`. If Apple says it's taken, change it here.
3. Pick a simulator or your plugged-in iPhone at the top and press ▶.
4. If Xcode shows errors, copy the first few (Report navigator, or the red marks) and send them to Claude: the screens
   were written without a Mac to compile on, so a first round of small fixes is expected.

## TestFlight

1. App Store Connect (appstoreconnect.apple.com) → **Apps** → **+** → **New App**: iOS, name Venze, language
   Spanish, bundle ID `com.venze.app`, SKU `venze-ios`.
2. In Xcode, set the device to **Any iOS Device (arm64)** → **Product → Archive** → **Distribute App →
   TestFlight & App Store**.
3. After 10–30 minutes the build is in App Store Connect → **TestFlight**. Add yourself under **Internal Testing**
   and install it with the TestFlight app.

For the next build, raise **Build** (1 → 2 → …) under Venze → General, then archive again.

## Testing the core

```bash
cd ios/VenzeKit && swift test
```

The live test runs only when `VENZE_LIVE_EMAIL` and `VENZE_LIVE_PASSWORD` are set (a test account). It signs in,
loads every screen's data from the real database (read-only), and checks that the website accepts the app's session.
