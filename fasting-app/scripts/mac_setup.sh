#!/usr/bin/env bash
# One-time setup on your Mac. Checks Xcode, installs XcodeGen, saves your Apple
# Team ID, generates Bloomfast.xcodeproj and opens it in Xcode.
#
#   ./scripts/mac_setup.sh              simulator only, no Apple account needed
#   ./scripts/mac_setup.sh ABCDE12345   also save your Team ID (for your iPhone and uploads)
#   ./scripts/mac_setup.sh --no-open    don't open Xcode at the end
set -euo pipefail
cd "$(dirname "$0")/.."

say()  { printf '\n==> %s\n' "$1"; }
fail() { printf '\nStopped: %s\n' "$1" >&2; exit 1; }

open_xcode=1
team=""
for arg in "$@"; do
  case "$arg" in
    --no-open) open_xcode=0 ;;
    -h|--help) sed -n '2,8p' "$0"; exit 0 ;;
    *) team="$arg" ;;
  esac
done

[[ "$(uname)" == "Darwin" ]] || fail "this script runs on a Mac."

say "Checking Xcode"
version=$(xcodebuild -version 2>/dev/null | awk 'NR==1 {print $2}') || true
if [[ -z "$version" ]]; then
  fail "Xcode isn't installed or isn't selected.
  1. Install Xcode from the Mac App Store and open it once.
  2. Then run: sudo xcode-select -s /Applications/Xcode.app
  3. Run this script again."
fi
if (( ${version%%.*} < 26 )); then
  fail "Xcode $version is too old. App Store uploads need Xcode 26 or later. Update it in the Mac App Store."
fi
if ! xcodebuild -checkFirstLaunchStatus >/dev/null 2>&1; then
  fail "Xcode still has to finish its first-launch setup. Open Xcode once (or run: sudo xcodebuild -runFirstLaunch), then run this again."
fi
echo "Xcode $version"
if ! xcrun simctl list runtimes 2>/dev/null | grep -q '^iOS'; then
  echo "Note: no iPhone simulator is installed yet. Xcode offers to download one when you press Run,"
  echo "or run: xcodebuild -downloadPlatform iOS"
fi

if ! command -v xcodegen >/dev/null 2>&1; then
  command -v brew >/dev/null 2>&1 || fail "XcodeGen is installed with Homebrew, which this Mac doesn't have yet.
  Install Homebrew with the one-line command on https://brew.sh, then run this again."
  say "Installing XcodeGen"
  brew install xcodegen
fi

if [[ -n "$team" ]]; then
  [[ "$team" =~ ^[A-Z0-9]{10}$ ]] || fail "\"$team\" doesn't look like a Team ID. It is 10 capital letters and digits,
  shown at https://developer.apple.com/account under Membership details."
  TEAM="$team" perl -pi -e 's/^(\s*DEVELOPMENT_TEAM:\s*).*/$1"$ENV{TEAM}"/' project.yml
  say "Saved Team ID $team in project.yml"
fi
saved_team=$(awk -F'"' '/^[[:space:]]*DEVELOPMENT_TEAM:/ {print $2; exit}' project.yml)

say "Generating Bloomfast.xcodeproj"
xcodegen generate --quiet

cat <<EOF

Done. In Xcode:
  1. Pick an iPhone simulator at the top (next to "Bloomfast").
  2. Press Run (the ▶ button, or ⌘R). Test purchases work without paying.
EOF
if [[ -z "$saved_team" ]]; then
  cat <<EOF

To run on your own iPhone or upload to TestFlight, run this again with your Team ID:
  ./scripts/mac_setup.sh YOURTEAMID
EOF
else
  cat <<EOF

Team ID: $saved_team. In Xcode → Settings → Accounts, sign in with the Apple ID of your
developer account. Then ./scripts/upload_testflight.sh sends a build to TestFlight.
EOF
fi

if (( open_xcode )); then open Bloomfast.xcodeproj; fi
