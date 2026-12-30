#!/bin/bash
# Installs the APK on the running emulator, opens it and goes to the login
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

fail() {
  echo "::error::$1 See the emulator files of this run."
  adb logcat -d -s ReactNativeJS:V AndroidRuntime:E ActivityManager:E | tail -60 || true
  exit 1
}

# Waits until the text is on the screen and prints where it is.
find_text() {
  local place
  for _ in $(seq 20); do
    sleep 2
    adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1 || continue
    adb exec-out cat /sdcard/ui.xml > "$out/ui.xml" || continue
    place=$(grep -oE "(text|content-desc)=\"$1[^>]*bounds=\"[^\"]*\"" "$out/ui.xml" | head -1 | grep -oE 'bounds="[^"]*"' || true)
    if [ -n "$place" ]; then
      echo "$place"
      return 0
    fi
  done
  return 1
}

# The emulator is slow at first, and a message that some other app isn't
# responding would cover ours.
adb shell settings put global hide_error_dialogs 1

adb install "$apk"
adb logcat -c
adb shell am start -W -n "$package/.MainActivity"

button=$(find_text 'ALREADY HAVE AN ACCOUNT') || fail "The first screen did not appear."
echo "The first screen is there."

read -r left top right bottom <<< "$(echo "$button" | grep -oE '[0-9]+' | tr '\n' ' ')"
adb shell input tap $(((left + right) / 2)) $(((top + bottom) / 2))
find_text 'WELCOME BACK' > /dev/null || fail "The login screen did not open."

sleep 3
adb shell pidof "$package" > /dev/null || fail "The app crashed after opening."
echo "The login screen opened."
