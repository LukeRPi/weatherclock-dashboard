#!/usr/bin/env bash
# Connects the app on your TV to Home Assistant. Mac, Linux, or Git Bash on Windows.
#
#   bash scripts/set-home.sh 192.168.1.50:5555 http://homeassistant.local:8123
#
# It asks for the token itself (hidden while you paste), sends it to the TV over ADB, and saves it nowhere on this
# computer. Then it lists the entities you can put on screen. Never paste the token into a chat or a file.
APP=tv.weatherclock.dashboard
ADB="${ADB:-adb}"
TV="$1"; HA="${2%/}"
if [ -z "$TV" ] || ! [[ "$HA" =~ ^https?://[A-Za-z0-9.:-]+$ ]]; then
    echo "Usage: bash scripts/set-home.sh <tv address>:5555 http://homeassistant.local:8123"; exit 1
fi
printf 'Paste the Home Assistant token, then press Enter (it stays hidden): '
read -rs TOKEN; echo
TOKEN="$(printf %s "$TOKEN" | tr -d '[:space:]')"
if ! [[ "$TOKEN" =~ ^[A-Za-z0-9._-]{20,}$ ]]; then
    echo "That does not look like a Home Assistant token. Nothing was changed."; exit 1
fi

# The header goes in through stdin, so the token never shows in the process list.
ask() { printf 'header = "Authorization: Bearer %s"\n' "$TOKEN" | curl -s -m 15 -K - "$@"; }
CODE="$(ask -o /dev/null -w '%{http_code}' "$HA/api/")"
case "$CODE" in
    200) echo "Home Assistant accepts the token." ;;
    401) echo "Home Assistant refused the token. Make a new one and try again. Nothing was changed."; exit 1 ;;
    *) echo "Could not check the token from this computer. Sending it to the TV anyway." ;;
esac

"$ADB" connect "$TV" >/dev/null
OUT="$("$ADB" -s "$TV" shell "am broadcast -n $APP/.HomeConfigReceiver -a $APP.SET_HOME --es url $HA --es token $TOKEN")"
case "$OUT" in
    *'data="saved'*) echo "Done: the TV has the address and the token." ;;
    *) echo "The TV did not take it:"; echo "$OUT"; exit 1 ;;
esac

if [ "$CODE" = 200 ]; then
    echo; echo "Your entities. Pick from these for the next step:"
    ask "$HA/api/states" | tr '{' '\n' | grep -o '"entity_id": *"[a-z_]*\.[^"]*"' | cut -d'"' -f4 | sort -u |
        grep -E '^(climate|calendar|camera)\.|^sensor\..*(temp|humid)|^(event|binary_sensor)\..*(doorbell|chime|ring)'
fi
unset TOKEN
