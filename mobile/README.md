# Venze for iPhone (TestFlight)

The iPhone app is a native shell (Capacitor 9) around the live app at venze-app.vercel.app. Every change to the
site reaches the app without a new build. A new build is only needed when something native changes: the icon,
the permissions, the plugins, or the version number.

## What you need (once)

- A Mac with **Xcode 16 or newer** (free, from the App Store).
- A paid **Apple Developer Program** membership ($99/year) at developer.apple.com/programs. TestFlight needs it.
- **Node.js** (any recent version) to install the project's packages.

## Build and send to TestFlight

1. Get the code and install packages:
   ```bash
   git clone https://github.com/aterry-cmyk/venze.git && cd venze && npm ci
   ```
2. Open the project in Xcode:
   ```bash
   npm run ios:open
   ```
3. In Xcode, click **App** (top of the left panel) → **Signing & Capabilities** → tick **Automatically manage signing**
   → pick your **Team**. The bundle identifier is `com.venze.app`. If Apple says it's taken, change it here
   (for example `com.yourname.venze`) and in `capacitor.config.json`.
4. Try it: choose your iPhone (plugged in) or a simulator at the top and press ▶.
5. In **App Store Connect** (appstoreconnect.apple.com) → **Apps** → **+** → **New App**: platform iOS, name Venze,
   language Spanish, bundle ID `com.venze.app`, SKU `venze-ios`.
6. Back in Xcode, set the device at the top to **Any iOS Device (arm64)** → **Product → Archive**. When it finishes,
   the Organizer opens: **Distribute App → TestFlight & App Store → Distribute**.
7. After 10–30 minutes the build appears in App Store Connect → **TestFlight**. Add yourself under
   **Internal Testing**. Testers install the **TestFlight** app and accept the invite.

Next build: raise **Build** (1 → 2 → …) in Xcode under App → General, then Archive again.

## When the native side changes

After changing `capacitor.config.json`, adding a plugin, or editing `mobile/www`:
```bash
npm run ios:sync
```
(It runs the Capacitor command line on Node 24, downloaded on the fly.)

## How sign-in works in the app

Google and Facebook refuse to sign in inside an app's web view, so the app opens them in a browser sheet. When
sign-in finishes, the browser follows `venze://auth/callback?code=…` back into the app, and the app finishes
signing in (`lib/native.ts`, `components/NativeBridge.tsx`, `app/auth/callback/route.ts`). Email and phone sign-in
work inside the app directly.

## Not in the app yet

- **Push notifications**: iPhone web views can't receive web push. The app needs native push (an APNs key from your
  Apple Developer account plus the push plugin). Until then, notifications only reach people who added the website
  to their home screen.
