#!/usr/bin/env bash
# Builds a signed Release archive and uploads it to App Store Connect. The build
# appears in TestFlight once Apple has processed it, usually within 30 minutes.
#
# Before the first upload:
#   1. ./scripts/mac_setup.sh YOURTEAMID
#   2. Xcode → Settings → Accounts: sign in with your developer Apple ID.
#   3. In App Store Connect, create the app with bundle ID app.bloomfast.ios.
#
#   ./scripts/upload_testflight.sh             raise the build number, archive, upload
#   ./scripts/upload_testflight.sh --dry-run   archive without signing or uploading
set -euo pipefail
cd "$(dirname "$0")/.."

say()  { printf '\n==> %s\n' "$1"; }
fail() { printf '\nStopped: %s\n' "$1" >&2; exit 1; }
setting() { awk -F'"' -v key="$1" '$0 ~ "^[[:space:]]*" key ":" {print $2; exit}' project.yml; }
show_errors() { grep -E "error:|error -|Error Domain|\*\* (ARCHIVE|EXPORT) FAILED" "$1" | sort -u | head -25 || true; }

dry_run=0
case "${1:-}" in
  --dry-run) dry_run=1 ;;
  -h|--help) sed -n '2,11p' "$0"; exit 0 ;;
  "") ;;
  *) fail "unknown option $1 (use --dry-run or --help)" ;;
esac

[[ "$(uname)" == "Darwin" ]] || fail "this script runs on a Mac."
version=$(xcodebuild -version 2>/dev/null | awk 'NR==1 {print $2}') || true
[[ -n "$version" && ${version%%.*} -ge 26 ]] || fail "this needs Xcode 26 or later. Run ./scripts/mac_setup.sh first."
command -v xcodegen >/dev/null 2>&1 || fail "XcodeGen is missing. Run ./scripts/mac_setup.sh first."

team=$(setting DEVELOPMENT_TEAM)
marketing=$(setting MARKETING_VERSION)
build=$(setting CURRENT_PROJECT_VERSION)
[[ "$build" =~ ^[0-9]+$ ]] || fail "CURRENT_PROJECT_VERSION in project.yml should be a whole number, found \"$build\"."

if (( ! dry_run )); then
  [[ -n "$team" ]] || fail "no Team ID yet. Run: ./scripts/mac_setup.sh YOURTEAMID"
  # App Store Connect refuses a build number it has already seen for this version.
  next=$((build + 1))
  perl -pi -e "s/^(\\s*CURRENT_PROJECT_VERSION:\\s*).*/\$1\"$next\"/" project.yml
  build=$next
  say "Version $marketing, build $build (raised in project.yml)"
fi

mkdir -p build
archive=build/Bloomfast.xcarchive
rm -rf "$archive" build/export

say "Generating the Xcode project"
xcodegen generate --quiet

say "Archiving (a few minutes)"
args=(-project Bloomfast.xcodeproj -scheme Bloomfast -configuration Release
      -destination "generic/platform=iOS" -archivePath "$archive")
if (( dry_run )); then
  args+=(CODE_SIGNING_ALLOWED=NO)
else
  args+=(-allowProvisioningUpdates)
fi
if ! xcodebuild "${args[@]}" archive > build/archive.log 2>&1; then
  show_errors build/archive.log
  fail "the archive failed. Full log: fasting-app/build/archive.log
  Signing errors usually mean Xcode isn't signed in (Xcode → Settings → Accounts)
  or the Team ID in project.yml is wrong."
fi
echo "Archive: fasting-app/$archive"

if (( dry_run )); then
  say "Dry run finished. Nothing was signed or uploaded."
  exit 0
fi

say "Uploading to App Store Connect"
cat > build/ExportOptions.plist <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>upload</string>
  <key>teamID</key><string>$team</string>
  <key>signingStyle</key><string>automatic</string>
  <key>manageAppVersionAndBuildNumber</key><false/>
  <key>uploadSymbols</key><true/>
</dict>
</plist>
EOF
if ! xcodebuild -exportArchive -archivePath "$archive" -exportPath build/export \
     -exportOptionsPlist build/ExportOptions.plist -allowProvisioningUpdates > build/export.log 2>&1; then
  show_errors build/export.log
  fail "the upload failed. Full log: fasting-app/build/export.log
  If it can't find the app, create it in App Store Connect with bundle ID app.bloomfast.ios first.
  If it says the build number was already used, just run this script again."
fi

cat <<EOF

Uploaded Bloomfast $marketing ($build).
It shows up in App Store Connect → TestFlight after Apple's processing, usually within 30 minutes.
project.yml now says build $build. Keep that change: commit it, or tell Claude.
EOF
