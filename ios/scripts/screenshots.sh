#!/bin/bash
# Opens the built app in an iPhone simulator (in Lima, with location allowed) and takes a screenshot of each screen.
# With VENZE_TEST_EMAIL/VENZE_TEST_PASSWORD (a test account) it signs in first; without, only the sign-in screen.
set -euo pipefail
APP=build/Build/Products/Debug-iphonesimulator/Venze.app
ID=com.venze.app
mkdir -p screens
DEVICE=$(xcrun simctl list devices available | grep -E "iPhone 1[5-9] Pro \(" | grep -v Max | head -1 | grep -oE "[0-9A-F-]{36}")
echo "simulator: $(xcrun simctl list devices | grep "$DEVICE" | head -1)"
xcrun simctl boot "$DEVICE"
xcrun simctl bootstatus "$DEVICE" -b
xcrun simctl status_bar "$DEVICE" override --time "9:41" --batteryState charged --batteryLevel 100 --cellularBars 4 || true
xcrun simctl install "$DEVICE" "$APP"
xcrun simctl privacy "$DEVICE" grant location "$ID" || true
xcrun simctl location "$DEVICE" set -12.1219,-77.0297 || true   # Miraflores, Lima

shot() {  # shot <name> <seconds> [launch arguments...]
  local name=$1 wait=$2; shift 2
  xcrun simctl terminate "$DEVICE" "$ID" 2>/dev/null || true
  xcrun simctl launch "$DEVICE" "$ID" "$@" > /dev/null
  sleep "$wait"
  xcrun simctl io "$DEVICE" screenshot "screens/$name.png" > /dev/null
  echo "screens/$name.png"
}

shot 01-launch 6
if [ -n "${VENZE_TEST_EMAIL:-}" ]; then
  LOGIN=(-VenzeTestEmail "$VENZE_TEST_EMAIL" -VenzeTestPassword "$VENZE_TEST_PASSWORD")
  shot 02-partidos 14 "${LOGIN[@]}" -VenzeTab play
  shot 03-feed 12 -VenzeTab feed
  shot 04-mapa 16 -VenzeTab play -VenzeOpen map
  shot 05-organizar 8 -VenzeTab organize
  shot 06-perfil 8 -VenzeTab profile
  shot 07-equipo 14 -VenzeTab team
  shot 08-torneos 10 -VenzeOpen tournaments
  shot 08b-torneo 12 -VenzeOpen tournament
  shot 09-ranking 10 -VenzeOpen ranking
  shot 10-avisos 8 -VenzeOpen notifications
  shot 11-progreso 8 -VenzeOpen progress
  shot 12-avatar 12 -VenzeOpen avatar
  shot 13-retos 8 -VenzeOpen goals
  shot 14-como-funciona 6 -VenzeOpen howto
  # the same app in Spanish and Portuguese (the simulator itself runs in English)
  shot 15-partidos-es 10 -VenzeTab play -AppleLanguages "(es)"
  shot 16-perfil-pt 10 -VenzeTab profile -AppleLanguages "(pt-BR)"
fi
# crash reports, if the app crashed on any screen
for f in ~/Library/Logs/DiagnosticReports/Venze*.ips; do [ -f "$f" ] && cp "$f" screens/ && echo "crash report: $(basename "$f")"; done
# anything the app printed while running, for debugging
xcrun simctl spawn "$DEVICE" log show --last 15m --predicate 'process == "Venze"' --style compact 2>/dev/null > /tmp/applog.txt || true
grep -E "VenzeDebug|error|Error|denied|34018" /tmp/applog.txt | grep -v eligibility | tail -150 > screens/app-log.txt || true
grep VenzeDebug /tmp/applog.txt || echo "no VenzeDebug lines"
