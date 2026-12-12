#!/bin/bash
# Compiles the REAL ServerClock.java from the app with the unit test on a desktop JDK and runs it. No Android, no APK.
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
SRC=$HERE/../../../android/app/src/main/java/com/heads/whoopscout/ServerClock.java
JAVA_HOME=${JAVA_HOME:-/workspace/android/jdk17}
OUT=$(mktemp -d)
"$JAVA_HOME/bin/javac" -d "$OUT" "$SRC" "$HERE/ClockTest.java"
"$JAVA_HOME/bin/java" -cp "$OUT" com.heads.whoopscout.ClockTest
rm -rf "$OUT"
