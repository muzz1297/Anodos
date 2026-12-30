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

# Prints where the text is on the last screen that was read, if it is there.
place_of() {
  grep -oE "(text|content-desc)=\"$1[^>]*bounds=\"[^\"]*\"" "$out/ui.xml" | head -1 | grep -oE 'bounds="[^"]*"' || true
}

tap() {
  local left top right bottom
  read -r left top right bottom <<< "$(echo "$1" | grep -oE '[0-9]+' | tr '\n' ' ')"
  adb shell input tap $(((left + right) / 2)) $(((top + bottom) / 2))
}

# Waits until the text is on the screen and prints where it is.
find_text() {
  local place wait
  for _ in $(seq 30); do
    sleep 2
    adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1 || continue
    adb exec-out cat /sdcard/ui.xml > "$out/ui.xml" || continue

    # Another app of the slow emulator isn't responding, and the message about
    # it covers ours. If it's about ours, waiting won't bring the text back.
    wait=$(place_of 'Wait')
    if [ -n "$wait" ] && grep -q "isn't responding" "$out/ui.xml"; then
      echo "Closed: $(grep -oE "text=\"[^\"]*isn't responding\"" "$out/ui.xml")" >&2
      tap "$wait"
      continue
    fi

    place=$(place_of "$1")
    if [ -n "$place" ]; then
      echo "$place"
      return 0
    fi
  done
  return 1
}

adb install "$apk"
adb logcat -c
adb shell am start -W -n "$package/.MainActivity"

button=$(find_text 'ALREADY HAVE AN ACCOUNT') || fail "The first screen did not appear."
echo "The first screen is there."

tap "$button"
find_text 'WELCOME BACK' > /dev/null || fail "The login screen did not open."

sleep 3
adb shell pidof "$package" > /dev/null || fail "The app crashed after opening."
echo "The login screen opened."

# To look at: the start screen, and the icon in the list of apps.
adb shell am force-stop "$package"
adb shell am start -n "$package/.MainActivity" > /dev/null
sleep 0.4
adb exec-out screencap -p > "$out/start.png" || true
adb shell input keyevent HOME
sleep 2
adb shell input swipe 540 1900 540 400 200
sleep 3
adb exec-out screencap -p > "$out/apps.png" || true
