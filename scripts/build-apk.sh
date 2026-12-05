#!/usr/bin/env bash
# Builds a signed release APK for arm64-v8a (Seeker) and x86_64 (emulators).
# Needs STALL_KEYSTORE and STALL_KEYSTORE_PASS pointing at a keystore kept outside the repo.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${STALL_KEYSTORE:?set STALL_KEYSTORE}" "${STALL_KEYSTORE_PASS:?set STALL_KEYSTORE_PASS}"
CI=1 npx expo prebuild -p android --clean --no-install
cd android
{
  echo
  echo "reactNativeArchitectures=${STALL_ABIS:-arm64-v8a,x86_64}"
  echo "expo.useLegacyPackaging=true"
  echo "org.gradle.jvmargs=-Xmx6g -XX:MaxMetaspaceSize=1g"
  echo "STALL_STORE_FILE=$STALL_KEYSTORE"
  echo "STALL_STORE_PASSWORD=$STALL_KEYSTORE_PASS"
} >> gradle.properties
python3 - <<'PY'
p = 'app/build.gradle'
s = open(p).read()
s = s.replace("    signingConfigs {\n", """    signingConfigs {
        stallRelease {
            storeFile file(STALL_STORE_FILE)
            storePassword STALL_STORE_PASSWORD
            keyAlias 'stall'
            keyPassword STALL_STORE_PASSWORD
        }
""", 1)
i = s.index("        release {")
j = s.index("signingConfig signingConfigs.debug", i)
s = s[:j] + "signingConfig signingConfigs.stallRelease" + s[j + len("signingConfig signingConfigs.debug"):]
open(p, 'w').write(s)
PY
./gradlew assembleRelease --no-daemon
ls -la app/build/outputs/apk/release/
