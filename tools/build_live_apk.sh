#!/bin/bash
# Build the signed LIVE APK from this branch copy. Does not touch /workspace/fpv-gps-game.
set -e -o pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LIVE_TOOLS=/workspace/fpv-gps-game/tools
export JAVA_HOME=/workspace/android/jdk17 ANDROID_HOME=/workspace/android/sdk
export PATH=$JAVA_HOME/bin:/workspace/android/gradle-8.7/bin:$PATH
WWW=$ROOT/android/app/src/main/assets/www
CHANNEL=live

rm -rf "$WWW"
mkdir -p "$WWW"
cp -r "$ROOT/game-web/index.html" "$ROOT/game-web/css" "$ROOT/game-web/js" "$ROOT/game-web/lib" "$WWW/"
cp -r "$ROOT/game-web/img" "$WWW/"
if [ -d "$ROOT/game-web/audio" ]; then cp -r "$ROOT/game-web/audio" "$WWW/"; fi
if [ -d "$ROOT/game-web/video" ]; then cp -r "$ROOT/game-web/video" "$WWW/"; fi
if [ -d "$ROOT/game-web/vroid3d" ]; then cp -r "$ROOT/game-web/vroid3d" "$WWW/"; fi
printf "// Written by tools/web/stage_www.sh. Do not edit.\nwindow.WS_CHANNEL = '%s';\n" "$CHANNEL" > "$WWW/js/channel.js"
echo "web channel: $CHANNEL"

# In-app patch notes come from game-web/js/data.js. Never ship stale or test-label notes.
NOTE_VERSION=$(grep versionName "$ROOT/android/app/build.gradle" | head -1 | sed -E "s/.*'(.*)'.*/\1/")
if ! node - "$WWW/js/data.js" "$NOTE_VERSION" <<'NODE'
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8');
const ver = process.argv[3];
const m = src.match(/^\s*PATCH_NOTES:\s*\{\s*\n\s*version:\s*'([^']+)'/m);
if (!m || !ver || m[1] !== ver || ver.includes('-') || /version: '[0-9.]*[a-z]*-test/.test(src)) process.exit(1);
NODE
then
  echo "staged data.js is missing the $NOTE_VERSION live patch notes" >&2
  exit 1
fi
echo "staged patch notes: $NOTE_VERSION"

node "${LEGACY_TOOLS:-/workspace/friends-fix-tools}/build_legacy.mjs" "$WWW"

test -f "$ROOT/android/keystore/keystore.properties" || { echo "missing keystore.properties"; exit 1; }
# Signing key lives in the live tree; copy it in for this build only (never commit it).
JKS=/workspace/fpv-gps-game/android/keystore/whoopscout-release.jks
test -f "$JKS" || { echo "missing live jks"; exit 1; }
install -m 600 "$JKS" "$ROOT/android/keystore/whoopscout-release.jks"
test -f "$ROOT/android/keystore/whoopscout-release.jks" || { echo "missing jks"; exit 1; }
cp "$ROOT/android/firebase/google-services.json" "$ROOT/android/app/google-services.json"
cd "$ROOT/android"
gradle --no-daemon assembleRelease -PwhoopChannel=live 2>&1 | tee /tmp/live-apk-build.log | tail -30
test -f app/build/outputs/apk/release/app-release.apk
VER=$(grep versionName app/build.gradle | head -1 | sed -E "s/.*'(.*)'.*/\\1/")
mkdir -p "$ROOT/apk"
cp app/build/outputs/apk/release/app-release.apk "$ROOT/apk/WhoopScout-$VER.apk"
ls -la "$ROOT/apk/WhoopScout-$VER.apk"
