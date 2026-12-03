#!/bin/bash
# Build a signed test APK from this branch copy. Does not touch /workspace/fpv-gps-game.
set -eo pipefail
ROOT=/workspace/fpv-gps-game-stick-time
LIVE_TOOLS=/workspace/fpv-gps-game/tools
export JAVA_HOME=/workspace/android/jdk17 ANDROID_HOME=/workspace/android/sdk
export PATH=$JAVA_HOME/bin:/workspace/android/gradle-8.7/bin:$PATH
WWW=$ROOT/android/app/src/main/assets/www
CHANNEL=live

rm -rf "$WWW"
mkdir -p "$WWW"
cp -r "$ROOT/game-web/index.html" "$ROOT/game-web/css" "$ROOT/game-web/js" "$ROOT/game-web/lib" "$WWW/"
cp -r "$ROOT/game-web/img" "$WWW/"
printf "// Written by tools/web/stage_www.sh. Do not edit.\nwindow.WS_CHANNEL = '%s';\n" "$CHANNEL" > "$WWW/js/channel.js"
echo "web channel: $CHANNEL"

# In-app patch notes for this test APK only (branch source stays 1.0.2a notes + Stick Time feature).
python3 - "$WWW/js/data.js" <<'PY'
import pathlib, sys
p = pathlib.Path(sys.argv[1])
s = p.read_text()
old = """  PATCH_NOTES: {
    version: '1.0.2a',
    sections: [
      { icon: '🤝', title: 'Hotfix: Trading', bullets: ["""
new = """  PATCH_NOTES: {
    version: '1.0.3-test',
    sections: [
      { icon: '🎄', title: 'Test build: Xmas update 4 (+ save protection)', bullets: [
        'This is a test build for trying the Xmas update, plus the save-protection fix. It is not the public live release.',
        'Your progress is now protected from being replaced by an older copy. If your phone and the cloud ever disagree, the copy with MORE progress is kept, not just the newest one.',
        'If Whoop Scout can\'t reach the cloud when you open it, it keeps trying and never starts you over as a new pilot.',
        'Your phone now keeps 3 rotating backups of your save. A damaged save is restored from a backup or your cloud save instead of resetting.',
        'If your phone runs out of storage, the game now tells you instead of failing quietly.',
        'Tapping a snowman no longer opens a popup. After he crumbles, the rewards ($H, items, Drone Parts, and a GiftCard if you got one) show as the normal item bubbles on the left side of the screen, like Prop-Stop pickups.',
        'Snowmen on the map are smaller now (about half the size) and there are fewer of them (about half as many). They grow and shrink when you pinch-zoom the map, like other map spots.',
        'GoodBang GiftCards show up a little more often: about 8% from snowmen, a bit more often from Bandos, and about 1% from Community Field wins.',
        'Stick Time: use it from your Item Bag for a 30-minute 2× XP boost. Using another while it is active adds 30 more minutes.',
        'GoodBang GiftCard: use it to order a drone that arrives 24 hours later (uncommon to epic, shiny possible). Some arrive in perfect shape; others need a repair first.',
        'New Big Gym Boss: The Mist. Look for him at Community Gyms. Beat him for the Phantom Fog Badge and the Mist Carbon Jacket.',
        'New encounter pilots: MetalCraft Jr. and Kiwi (and his dog Maverick) can show up on wild drones and at Community Fields.',
        'JakeFPV now wears glasses.',
        'Every wild win now gives 1 Drone Part of that drone, shown at the top of the win screen whether or not you buy it.',
        'Snowmen holding gifts have appeared on the map. Walk up and tap one to crumble it for $H, items, Drone Parts, and sometimes a GoodBang GiftCard.',
        'It is snowing out on the map for this event.'
      ] },
      { icon: '🤝', title: 'Hotfix: Trading', bullets: ["""
if old not in s:
    raise SystemExit('PATCH_NOTES block not found in staged data.js')
p.write_text(s.replace(old, new, 1))
print('staged patch notes: Test build: Xmas update 4 (+ save protection)')
PY

node "$LIVE_TOOLS/web/build_legacy.mjs" "$WWW"

test -f "$ROOT/android/keystore/keystore.properties" || { echo "missing keystore.properties"; exit 1; }
# Signing key lives in the live tree; copy it in for this build only (never commit it).
JKS=/workspace/fpv-gps-game/android/keystore/whoopscout-release.jks
test -f "$JKS" || { echo "missing live jks"; exit 1; }
install -m 600 "$JKS" "$ROOT/android/keystore/whoopscout-release.jks"
test -f "$ROOT/android/keystore/whoopscout-release.jks" || { echo "missing jks"; exit 1; }
cp "$ROOT/android/firebase/google-services.json" "$ROOT/android/app/google-services.json"
cd "$ROOT/android"
gradle --no-daemon assembleRelease 2>&1 | tee /tmp/stick-apk-build.log | tail -30
test -f app/build/outputs/apk/release/app-release.apk
VER=$(grep versionName app/build.gradle | head -1 | sed -E "s/.*'(.*)'.*/\\1/")
mkdir -p "$ROOT/apk"
cp app/build/outputs/apk/release/app-release.apk "$ROOT/apk/WhoopScout-$VER.apk"
ls -la "$ROOT/apk/WhoopScout-$VER.apk"
