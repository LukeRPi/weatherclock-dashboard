#!/usr/bin/env bash
# Builds and signs the app with plain Android SDK tools, no Gradle. You only need this to change the code:
# a ready-made APK is on the Releases page.
#
# Needs: JDK 17+, Python 3, and an Android SDK with build-tools 34.0.0 and platforms/android-34.
#   ANDROID_HOME=/path/to/sdk bash build.sh        (Windows: run it in Git Bash)
# Signs with your own debug key. For another key set KEYSTORE and KEYSTORE_PASS.
set -e -o pipefail
cd "$(dirname "$0")"
VERSION_NAME=2.0.0
VERSION_CODE=20
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
[ -n "$SDK" ] || { echo "Set ANDROID_HOME to your Android SDK folder first."; exit 1; }
BT="$SDK/build-tools/34.0.0"; AJ="$SDK/platforms/android-34/android.jar"
[ -f "$AJ" ] && [ -f "$BT/lib/d8.jar" ] || { echo "Missing SDK parts. Run: sdkmanager \"build-tools;34.0.0\" \"platforms;android-34\""; exit 1; }
X=""; [ -f "$BT/aapt2.exe" ] && X=.exe
PY=python3; python3 -c "" 2>/dev/null || PY=python
O=out; rm -rf $O; mkdir -p $O/res $O/gen $O/cls $O/dex

sed 's|<manifest xmlns:android="http://schemas.android.com/apk/res/android">|<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="tv.weatherclock.dashboard">|' app/src/main/AndroidManifest.xml > $O/AndroidManifest.xml
"$BT/aapt2$X" compile --dir app/src/main/res -o $O/res/res.zip
"$BT/aapt2$X" link -o $O/base.apk -I "$AJ" --manifest $O/AndroidManifest.xml --min-sdk-version 26 --target-sdk-version 34 \
    --version-code $VERSION_CODE --version-name $VERSION_NAME --java $O/gen $O/res/res.zip
javac -source 17 -target 17 -g:none -nowarn -encoding UTF-8 -cp "$AJ" -d $O/cls $(find $O/gen app/src/main/java -name "*.java")
java -cp "$BT/lib/d8.jar" com.android.tools.r8.D8 --release --min-api 26 --lib "$AJ" --output $O/dex $(find $O/cls -name "*.class")
$PY -I -c "
import sys, zipfile
o = sys.argv[1]
with zipfile.ZipFile(o + '/base.apk', 'a', zipfile.ZIP_DEFLATED) as z:
    z.write(o + '/dex/classes.dex', 'classes.dex')
" $O
"$BT/zipalign$X" -f -p 4 $O/base.apk $O/aligned.apk

if [ -z "${KEYSTORE:-}" ]; then
    KEYSTORE=~/.android/debug.keystore; KEYSTORE_PASS=android
    [ -f "$KEYSTORE" ] || { mkdir -p ~/.android; keytool -genkeypair -keystore "$KEYSTORE" -storepass android -keypass android \
        -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US"; }
fi
export KEYSTORE_PASS
java -jar "$BT/lib/apksigner.jar" sign --v4-signing-enabled false --ks "$KEYSTORE" --ks-pass env:KEYSTORE_PASS \
    --out $O/weatherclock-dashboard.apk $O/aligned.apk
echo "Built $O/weatherclock-dashboard.apk (version $VERSION_NAME)"
