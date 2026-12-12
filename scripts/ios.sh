#!/bin/sh
# Builds the iPhone app. Run from anywhere:
#   scripts/ios.sh            build the web app, copy it into ios/, open Xcode (press Run there)
#   scripts/ios.sh run        build and launch on a simulator or a USB-connected iPhone (you pick)
#   scripts/ios.sh archive    make an .xcarchive for TestFlight/App Store (needs TEAM_ID)
# Before the first run on a real iPhone: open Xcode once (scripts/ios.sh), select the App target ›
# Signing & Capabilities, and pick your team. TEAM_ID is that team's id, e.g. TEAM_ID=ABCDE12345 scripts/ios.sh archive
set -e
cd "$(dirname "$0")/.."

if ! xcodebuild -version >/dev/null 2>&1; then
  echo "Xcode is not set up. Install Xcode from the App Store, open it once, then run:"
  echo "  sudo xcode-select -s /Applications/Xcode.app/Contents/Developer"
  exit 1
fi
if [ ! -f .env ] && [ ! -f .env.local ]; then
  echo "Missing VITE_CLERK_PUBLISHABLE_KEY in .env or .env.local: the app would start without sign-in." >&2
  exit 1
fi

npm run build
npx cap sync ios

PROJECT=ios/App/App.xcodeproj
SCHEME=App
case "${1:-open}" in
  open)
    npx cap open ios ;;
  run)
    npx cap run ios ;;
  archive)
    : "${TEAM_ID:?Set TEAM_ID to your Apple Developer team id}"
    mkdir -p build
    xcodebuild -project "$PROJECT" -scheme "$SCHEME" -configuration Release \
      -destination "generic/platform=iOS" -archivePath build/ScreeningDesk.xcarchive \
      DEVELOPMENT_TEAM="$TEAM_ID" CODE_SIGN_STYLE=Automatic -allowProvisioningUpdates archive
    echo "Archive: build/ScreeningDesk.xcarchive (open it in Xcode › Organizer to upload)" ;;
  *)
    echo "Usage: scripts/ios.sh [open|run|archive]"; exit 1 ;;
esac
