#!/usr/bin/env bash
# Captures App Store screenshots from a simulator build using the app's DEBUG
# screenshot mode (Bloomfast/App/ScreenshotMode.swift).
# Usage: scripts/capture_screenshots.sh <path/to/Bloomfast.app> <output-dir>
set -euo pipefail
APP="$1"
OUT="$2"
BUNDLE="app.bloomfast.ios"
mkdir -p "$OUT"

# Prefer the 6.9" iPhone (App Store's required screenshot size), else any iPhone.
UDID=$(xcrun simctl list devices available -j | python3 -c '
import json, sys
devices = [d for runtime, ds in sorted(json.load(sys.stdin)["devices"].items(), reverse=True) if "iOS" in runtime for d in ds]
for wanted in ("iPhone 16 Pro Max", "Pro Max", "iPhone"):
    match = [d for d in devices if wanted in d["name"]]
    if match:
        print(match[0]["udid"]); break
')
echo "Using simulator $UDID"
xcrun simctl boot "$UDID" 2>/dev/null || true
xcrun simctl bootstatus "$UDID" -b
xcrun simctl status_bar "$UDID" override --time "9:41" --dataNetwork wifi --wifiMode active --wifiBars 3 \
  --cellularMode active --cellularBars 4 --batteryState charged --batteryLevel 100
xcrun simctl install "$UDID" "$APP"

shot() {
  local name="$1" scene="$2"
  shift 2
  xcrun simctl terminate "$UDID" "$BUNDLE" 2>/dev/null || true
  xcrun simctl launch "$UDID" "$BUNDLE" -screenshot "$scene" "$@" >/dev/null
  sleep 7
  xcrun simctl io "$UDID" screenshot "$OUT/$name.png" >/dev/null
  echo "captured $name"
}

xcrun simctl ui "$UDID" appearance light
shot 01-welcome welcome
shot 02-today-suggestion today
shot 03-life-stage lifestage
shot 04-timer timer
shot 05-plan plan
shot 06-paywall paywall
shot 07-progress progress
shot 08-learn learn
shot 09-goal-reached summary
shot 10-profile profile
shot 11-plans plans
# German versions of the App Store set (scripts/frame_screenshots.py looks for the "de-" prefix).
for pair in 01-welcome:welcome 02-today-suggestion:today 03-life-stage:lifestage 04-timer:timer \
            05-plan:plan 07-progress:progress 08-learn:learn 10-profile:profile; do
  shot "de-${pair%%:*}" "${pair##*:}" -AppleLanguages "(de)" -AppleLocale de_DE
done
xcrun simctl ui "$UDID" appearance dark
shot 14-today-dark today
shot 15-timer-dark timer
xcrun simctl ui "$UDID" appearance light
