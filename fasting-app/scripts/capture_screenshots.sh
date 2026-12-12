#!/usr/bin/env bash
# Captures App Store screenshots from a simulator build using the app's DEBUG
# screenshot mode (Fastwell/App/ScreenshotMode.swift).
# Usage: scripts/capture_screenshots.sh <path/to/Fastwell.app> <output-dir>
set -euo pipefail
APP="$1"
OUT="$2"
BUNDLE="app.fastwell.ios"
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
shot 01-onboarding-welcome welcome
shot 02-onboarding-plan plan
shot 03-timer timer
shot 04-paywall paywall
shot 05-progress progress
shot 06-plans plans
shot 07-learn learn
shot 08-goal-reached summary
shot 09-profile profile
shot 10-timer-german timer -AppleLanguages "(de)" -AppleLocale de_DE
xcrun simctl ui "$UDID" appearance dark
shot 11-timer-dark timer
shot 12-progress-dark progress
xcrun simctl ui "$UDID" appearance light
