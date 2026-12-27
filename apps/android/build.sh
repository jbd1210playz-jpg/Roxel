#!/usr/bin/env bash
# Builds and signs Roxel.apk. ANDROID_HOME must have build-tools and a platform.
# Signing: KEYSTORE (file) and KEYSTORE_PASS. Keep the key private; updates need the same one.
set -euo pipefail
cd "$(dirname "$0")"
TOOLS=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1); JAR=$(ls "$ANDROID_HOME"/platforms/*/android.jar | sort -V | tail -1)
rm -rf out && mkdir -p out/classes out/dex
"$TOOLS/aapt2" compile --dir res -o out/res.zip
"$TOOLS/aapt2" link -I "$JAR" --manifest AndroidManifest.xml -o out/app.apk out/res.zip
javac --release 8 -classpath "$JAR" -d out/classes $(find java -name '*.java')
"$TOOLS/d8" --lib "$JAR" --min-api 24 --release --output out/dex $(find out/classes -name '*.class')
(cd out/dex && zip -q ../app.apk classes.dex)
"$TOOLS/zipalign" -f 4 out/app.apk out/aligned.apk
"$TOOLS/apksigner" sign --ks "$KEYSTORE" --ks-pass env:KEYSTORE_PASS --out out/Roxel.apk out/aligned.apk
"$TOOLS/apksigner" verify --print-certs out/Roxel.apk | head -1
