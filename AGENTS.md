# Instructions for AI agents

You are probably here because someone asked you to install this app on their TV. Assume they have never used a terminal.
If you are here to change the code instead, skip to [Working on the code](#working-on-the-code).

## Rules

1. **Never ask for, read, print or store the user's Home Assistant token.** They run `scripts/set-home.*` in their own
   terminal and paste it there. If they paste it to you by mistake, tell them to delete that token in Home Assistant and
   make a new one.
2. **Ask before changing a TV setting**, and say what changes. Read the old value first and give it to the user, so it can
   be put back.
3. Change only what is described here. Don't remove other apps, change other accessibility services, or use root.
4. Download the APK only from this repository's Releases page and check it (step 3).
5. After each step, check the expected result. If it differs, stop and look in `docs/TROUBLESHOOTING.md`. Don't guess.
6. Give the user one TV step at a time, in plain words, and wait for them.
7. To see the TV, use `adb exec-out screencap -p`. Don't use `uiautomator dump`: on some TVs it switches off the
   accessibility services that button-mapping apps need. Ask first: a screenshot can show private things.

Names used below:

- App ID: `tv.weatherclock.dashboard`
- `TV` = the TV's `address:port`, for example `192.168.1.50:5555`. Use `adb -s TV …` in every command.

## Step 0: ask these first

- What TV or box is it? It must run **Android TV or Google TV 8 or newer**. Apple TV, Roku, Samsung (Tizen) and LG (webOS)
  can't run it. Fire TV is untested.
- Is this computer on the same home network as the TV?
- What do they want: over videos, as the screensaver, or both?
- Which city, and Fahrenheit or Celsius?
- Do they have Home Assistant, and want rooms, a calendar or a doorbell? If they don't know what that is, skip step 7.

## Step 1: ADB

Run `adb version`. If it's missing, ask to download Google's official Platform-Tools from
<https://developer.android.com/tools/releases/platform-tools>, unzip it, and use the full path to `adb` from then on.

## Step 2: connect

Guide the user through this on the TV, following `docs/INSTALL.md` sections 2 and 3:

1. Settings → System → About → press OK seven times on the build line.
2. Settings → System → Developer options → turn on Wireless debugging (or USB/Network debugging on older TVs).
3. With Wireless debugging: they choose *Pair device with pairing code* and read you the pairing address and code. Then:

   ```sh
   adb pair <pairing address:port> <code>
   adb connect <address:port on the main Wireless debugging page>
   ```

   The two ports are different. Without Wireless debugging: `adb connect <address>:5555`, and they choose Allow.

**Check:** `adb devices` shows `TV` with the state `device`. Then check the version:

```sh
adb -s TV shell getprop ro.build.version.sdk
```

It must be 26 or higher.

## Step 3: install

Download both files from the latest release:

- `https://github.com/thespenceryan/weatherclock-dashboard/releases/latest/download/weatherclock-dashboard.apk`
- `https://github.com/thespenceryan/weatherclock-dashboard/releases/latest/download/SHA256SUMS.txt`

Compute the APK's SHA-256 (`Get-FileHash` or `shasum -a 256`) and compare it. If it differs, stop.

```sh
adb -s TV install -r weatherclock-dashboard.apk
```

**Check:** it prints `Success`. If it hangs, the TV may be asking for confirmation. Otherwise use the `pm install` line in
`docs/TROUBLESHOOTING.md`. On `INSTALL_FAILED_UPDATE_INCOMPATIBLE`, ask before uninstalling: that erases the app's settings.

## Step 4: city and units

```sh
adb -s TV shell "am start -n tv.weatherclock.dashboard/.SettingsActivity --es city 'Lisbon'"
adb -s TV shell am broadcast -n tv.weatherclock.dashboard/.HomeConfigReceiver -a tv.weatherclock.dashboard.SET_HOME --es units celsius
```

The first match for the city wins, and only the name is searched, so `Springfield` may be the wrong one. **Ask the user what
the TV shows.** If it's wrong, they pick it from the list in the app themselves. Units are `fahrenheit` or `celsius`.

**Check:** the broadcast prints `data="saved; …`.

## Step 5: over videos

```sh
adb -s TV shell appops set tv.weatherclock.dashboard SYSTEM_ALERT_WINDOW allow
```

Ask the user to play something on YouTube, then:

```sh
adb -s TV shell am broadcast -n tv.weatherclock.dashboard/.OverlayReceiver -a tv.weatherclock.dashboard.TOGGLE_OVERLAY
```

**Check:** the user sees the dashboard and still hears the sound. Or, without a screenshot:

```sh
adb -s TV shell "dumpsys window windows | grep WeatherClockOverlay"
```

It prints lines while the dashboard is up. Send the toggle again to hide it.

Then set up the remote. You can't press the user's remote buttons, and `adb shell input keyevent` does not reach
button-mapping apps, so walk them through `docs/REMOTE-BUTTON.md`. You can save them the typing: when they have the cursor
in a field, send it with `adb -s TV shell input text <value>`. Don't change button mappings they already have.

**Check:** ask them to press the button twice. The dashboard should appear and go away.

## Step 6: screensaver (only if they want it)

Read the old values and give them to the user to keep:

```sh
adb -s TV shell settings get secure screensaver_components
adb -s TV shell settings get secure screensaver_enabled
adb -s TV shell settings get system screen_off_timeout
```

After they agree:

```sh
adb -s TV shell settings put secure screensaver_enabled 1
adb -s TV shell settings put secure screensaver_components tv.weatherclock.dashboard/.WeatherDream
```

Change `screen_off_timeout` (milliseconds) only if they ask for another time.

**Check:** read the values back. The real test is leaving the TV idle, with nothing playing, for the whole time.

## Step 7: Home Assistant (only if they have it)

1. Send the user to `docs/HOME-ASSISTANT.md` section 1 to make a token. Rule 1 applies.
2. Give them the exact `scripts/set-home` command from section 2, with their addresses and the full path to `adb` filled in.
   **They run it in their own terminal window, not through you.** It asks for the token and hides it.
3. It ends with a list of entity IDs. Ask them to tell you which ones to show. Point out that a calendar can be read by
   anyone in the room.
4. Send the keys from section 3 for what they chose.

**Check:** show the dashboard, wait 10 seconds, then run:

```sh
adb -s TV logcat -d -s WeatherClockHome
```

`rooms 2, calendar events 3` means it works. `token refused` means the token is wrong. `no readings` means a wrong entity ID.

## Step 8: finish

1. Ask the user to turn Wireless or USB debugging **off** on the TV. The app doesn't need it.
2. Tell them, in a few lines: how to show and hide it, that Home closes it, that ads still make sound, that YouTube may ask
   "Are you still watching?", and the old screensaver values from step 6.
3. Say plainly what you did not test.

## Undo

`docs/TROUBLESHOOTING.md`, "Remove it".

## Working on the code

- Plain Java, no libraries, `minSdk` 26. Build with `ANDROID_HOME=… bash build.sh`. There are no automated tests, so try
  changes on a TV.
- The map of files is in `docs/HOW-IT-WORKS.md`.
- `HomeConfigReceiver` must stay guarded by `android.permission.DUMP`. `OverlayReceiver` is open to other apps, so it must
  never read extras or data.
- Never log or report the token. Never commit real addresses, entity names, tokens, keys or screenshots of a real home.
- Keep the copyright notices in `LICENSE` and the credits in `README.md`.
