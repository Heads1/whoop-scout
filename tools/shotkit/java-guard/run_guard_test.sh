#!/bin/bash
# Tests the REAL guard code from AuthCloud.java (extracted verbatim) with org.json on a desktop JDK. No Android, no APK.
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
SRC=$HERE/../../../android/app/src/main/java/com/heads/whoopscout/AuthCloud.java
JAVA_HOME=${JAVA_HOME:-/workspace/android/jdk17}
JSONJAR=${JSONJAR:-/tmp/jt/json.jar}
[ -f "$JSONJAR" ] || { mkdir -p "$(dirname $JSONJAR)"; curl -sSL -o "$JSONJAR" https://repo1.maven.org/maven2/org/json/json/20240303/json-20240303.jar; }
OUT=$(mktemp -d)
python3 - "$SRC" "$OUT/GuardUnderTest.java" <<'PY'
import sys,re
src=open(sys.argv[1]).read()
a=src.index("    // ---------------------------------------------------------------- save guard (hotfix 1.0.2b)")
b=src.index("    // ---------------------------------------------------------------- JSON <-> Firestore values")
body=src[a:b]
open(sys.argv[2],'w').write("import org.json.*;\nimport java.util.*;\npublic class GuardUnderTest {\n"+body+"\n}\n")
PY
cp "$HERE/GuardTest.java" "$OUT/"
"$JAVA_HOME/bin/javac" -cp "$JSONJAR" -d "$OUT" "$OUT/GuardUnderTest.java" "$OUT/GuardTest.java"
"$JAVA_HOME/bin/java" -cp "$OUT:$JSONJAR" GuardTest
