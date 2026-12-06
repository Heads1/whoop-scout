#!/bin/bash
# Fixes #9/#10: tests the REAL UpdateVersionUtil.java (pure JDK) on a desktop JDK. No Android, no APK.
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
SRC=$HERE/../../../android/app/src/main/java/com/heads/whoopscout/UpdateVersionUtil.java
JAVA_HOME=${JAVA_HOME:-/workspace/android/jdk17}
OUT=$(mktemp -d)
"$JAVA_HOME/bin/javac" -d "$OUT" "$SRC" "$HERE/UpdateUtilTest.java"
"$JAVA_HOME/bin/java" -cp "$OUT" UpdateUtilTest
