#!/bin/bash
# Installs the APK on the running emulator, opens it and waits for the first
# screen. Catches crashes that only happen in release builds.
set -euo pipefail

apk="$1"
package=com.anonymous.anodos
out=emulator
mkdir -p "$out"

finish() {
  adb exec-out screencap -p > "$out/screen.png" || true
  adb logcat -d > "$out/log.txt" || true
}
trap finish EXIT

adb install "$apk"
adb logcat -c
adb shell am start -W -n "$package/.MainActivity"

for _ in $(seq 30); do
  sleep 2
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1 || true
  if adb shell cat /sdcard/ui.xml 2> /dev/null | grep -q 'CREATE ACCOUNT'; then
    # A crash right after the first screen counts as well.
    sleep 5
    if adb shell pidof "$package" > /dev/null; then
      echo "The app opened and shows its first screen."
      exit 0
    fi
    break
  fi
done

echo "::error::The app did not open. See the emulator files of this run."
adb logcat -d | grep -E 'AndroidRuntime|ReactNativeJS|FATAL' | tail -60 || true
exit 1
