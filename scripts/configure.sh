#!/usr/bin/env bash
# Interactive local setup for Weather Clock Dashboard (Samsung Tizen 3.0).
# Generates tizen/config.local.js (gitignored) without ever printing or committing your HA token.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
OUT_FILE="$ROOT_DIR/tizen/config.local.js"

if ! command -v python3 >/dev/null 2>&1; then
    echo "Errore: python3 è richiesto per eseguire questo script." >&2
    exit 1
fi

echo "=== Weather Clock Dashboard (Samsung Tizen 3.0) — Configurazione locale ==="
echo "Il file generato ($OUT_FILE) è ignorato da git e resta solo sul tuo PC."
echo

read -r -p "Lingua [it/en] (default: it): " LANG_CHOICE
LANG_CHOICE="${LANG_CHOICE:-it}"
if [ "$LANG_CHOICE" != "en" ]; then LANG_CHOICE="it"; fi

read -r -p "Unità temperatura [celsius/fahrenheit] (default: celsius): " UNITS_CHOICE
UNITS_CHOICE="${UNITS_CHOICE:-celsius}"
if [ "$UNITS_CHOICE" != "fahrenheit" ]; then UNITS_CHOICE="celsius"; fi

read -r -p "Formato orologio 24h? [S/n] (default: S): " CLOCK24_IN
if [[ "${CLOCK24_IN:-S}" =~ ^[Nn] ]]; then CLOCK24="false"; else CLOCK24="true"; fi

read -r -p "Scala qualità aria [european/us] (default: european): " AQI_CHOICE
AQI_CHOICE="${AQI_CHOICE:-european}"
if [ "$AQI_CHOICE" != "us" ]; then AQI_CHOICE="european"; fi

echo
echo "--- Posizione Meteo ---"
read -r -p "Inserisci la tua città (lascia vuoto per posizione automatica via IP): " CITY_QUERY

LOC_AUTO="true"
LOC_NAME=""
LOC_LAT="null"
LOC_LON="null"

if [ -n "$CITY_QUERY" ]; then
    echo "Ricerca coordinate su Open-Meteo per '$CITY_QUERY'..."
    SEARCH_OUT="$(python3 - "$CITY_QUERY" "$LANG_CHOICE" <<'PY'
import sys, json, urllib.request, urllib.parse
q = sys.argv[1]
lang = sys.argv[2]
url = "https://geocoding-api.open-meteo.com/v1/search?count=5&format=json&language=" + urllib.parse.quote(lang) + "&name=" + urllib.parse.quote(q)
try:
    with urllib.request.urlopen(url, timeout=10) as resp:
        data = json.loads(resp.read().decode("utf-8"))
except Exception as e:
    print("ERR:" + str(e))
    sys.exit(0)
results = data.get("results") or []
for idx, r in enumerate(results, 1):
    parts = [r.get("name", "")]
    if r.get("admin1") and r.get("admin1") != r.get("name"):
        parts.append(r["admin1"])
    if r.get("country"):
        parts.append(r["country"])
    print(f"OPT|{idx}|{r.get('name','')}|{', '.join(parts)}|{r.get('latitude')}|{r.get('longitude')}")
PY
)"
    if echo "$SEARCH_OUT" | grep -q "^OPT|"; then
        echo "Risultati trovati:"
        echo "$SEARCH_OUT" | awk -F'|' '{print "  " $2 ") " $4 " (" $5 ", " $6 ")"}'
        read -r -p "Scegli numero [1] (oppure 0 per posizione automatica): " PICK
        PICK="${PICK:-1}"
        if [ "$PICK" != "0" ]; then
            LINE="$(echo "$SEARCH_OUT" | awk -F'|' -v p="$PICK" '$2 == p {print; exit}')"
            if [ -n "$LINE" ]; then
                LOC_AUTO="false"
                LOC_NAME="$(echo "$LINE" | awk -F'|' '{print $3}')"
                LOC_LAT="$(echo "$LINE" | awk -F'|' '{print $5}')"
                LOC_LON="$(echo "$LINE" | awk -F'|' '{print $6}')"
                echo "Selezionata: $LOC_NAME ($LOC_LAT, $LOC_LON)"
            fi
        fi
    else
        echo "Nessun risultato trovato o errore di rete; puoi sempre impostare la città dal menu della TV."
    fi
fi

echo
echo "--- Home Assistant (opzionale: stanze/termostati) ---"
read -r -p "Vuoi collegare Home Assistant per i sensori interni? [s/N]: " USE_HA

HA_URL=""
HA_TOKEN=""
ROOMS_JSON="[]"

if [[ "${USE_HA:-N}" =~ ^[SsYy] ]]; then
    echo "Consigliato per Samsung Tizen 3.0 (2017): usa http:// in rete locale (es. http://192.168.1.50:8123)."
    read -r -p "URL Home Assistant: " HA_URL
    HA_URL="${HA_URL%/}"

    # Read token silently without echoing to terminal
    read -r -s -p "Long-Lived Access Token (input nascosto): " HA_TOKEN
    echo

    if [ -n "$HA_URL" ] && [ -n "$HA_TOKEN" ]; then
        echo "Verifica connessione a $HA_URL/api/states ..."
        HA_TOKEN_ENV="$HA_TOKEN" python3 - "$HA_URL" <<'PY' || true
import os, sys, json, urllib.request
url = sys.argv[1].rstrip("/") + "/api/states"
token = os.environ.get("HA_TOKEN_ENV", "")
req = urllib.request.Request(url, headers={"Authorization": "Bearer " + token})
try:
    with urllib.request.urlopen(req, timeout=8) as resp:
        states = json.loads(resp.read().decode("utf-8"))
except Exception as e:
    print("Attenzione: impossibile contattare Home Assistant (" + str(e) + "). Puoi comunque inserire le entità manualmente.")
    sys.exit(0)

climates = []
temps = []
hums = []
for s in states:
    eid = s.get("entity_id", "")
    attrs = s.get("attributes") or {}
    dc = attrs.get("device_class", "")
    fn = attrs.get("friendly_name", "")
    if eid.startswith("climate."):
        climates.append((eid, fn, attrs.get("current_temperature")))
    elif eid.startswith("sensor.") and dc == "temperature":
        temps.append((eid, fn, s.get("state")))
    elif eid.startswith("sensor.") and dc == "humidity":
        hums.append((eid, fn, s.get("state")))

print("\nConnessione riuscita! Entità rilevate:")
if climates:
    print("  Termostati (climate.*):")
    for eid, fn, val in climates[:25]:
        print(f"    - {eid}  ({fn}: {val})")
if temps:
    print("  Sensori temperatura (sensor.*):")
    for eid, fn, val in temps[:25]:
        print(f"    - {eid}  ({fn}: {val})")
if hums:
    print("  Sensori umidità (sensor.*):")
    for eid, fn, val in hums[:25]:
        print(f"    - {eid}  ({fn}: {val})")
PY
        echo
        echo "Aggiungi le stanze da mostrare (lascia vuoto il nome per terminare)."
        ROOMS_LINES=""
        while true; do
            read -r -p "Nome stanza (es. Soggiorno, invio per finire): " R_NAME
            if [ -z "$R_NAME" ]; then break; fi
            read -r -p "  Entity temperatura o termostato (es. climate.soggiorno o sensor.temp): " R_ENT
            if [ -z "$R_ENT" ]; then
                echo "  Entity vuota, stanza saltata."
                continue
            fi
            read -r -p "  Entity umidità separata (opzionale, invio per saltare): " R_HUM
            ROOMS_LINES+="${R_NAME}"$'\t'"${R_ENT}"$'\t'"${R_HUM}"$'\n'
        done

        ROOMS_JSON="$(printf "%s" "$ROOMS_LINES" | python3 - <<'PY'
import sys, json
rooms = []
for line in sys.stdin:
    line = line.rstrip("\n")
    if not line:
        continue
    parts = line.split("\t")
    name = parts[0].strip()
    ent = parts[1].strip() if len(parts) > 1 else ""
    hum = parts[2].strip() if len(parts) > 2 else ""
    if ent:
        rooms.append({"name": name, "entity": ent, "humidityEntity": hum})
print(json.dumps(rooms, ensure_ascii=False))
PY
)"
    fi
fi

HA_TOKEN_ENV="$HA_TOKEN" python3 - "$OUT_FILE" "$LANG_CHOICE" "$UNITS_CHOICE" "$CLOCK24" "$AQI_CHOICE" \
    "$LOC_AUTO" "$LOC_NAME" "$LOC_LAT" "$LOC_LON" "$HA_URL" "$ROOMS_JSON" <<'PY'
import os, sys, json

out_file = sys.argv[1]
lang = sys.argv[2]
units = sys.argv[3]
clock24 = sys.argv[4] == "true"
aqi = sys.argv[5]
loc_auto = sys.argv[6] == "true"
loc_name = sys.argv[7]
loc_lat = None if sys.argv[8] == "null" else float(sys.argv[8])
loc_lon = None if sys.argv[9] == "null" else float(sys.argv[9])
ha_url = sys.argv[10]
rooms = json.loads(sys.argv[11])
ha_token = os.environ.get("HA_TOKEN_ENV", "")

cfg = {
    "language": lang,
    "units": units,
    "clock24h": clock24,
    "aqiScale": aqi,
    "location": {
        "auto": loc_auto,
        "name": loc_name,
        "lat": loc_lat,
        "lon": loc_lon,
    },
    "weatherHttpFallback": True,
    "weatherApiBase": "",
    "homeAssistant": {
        "url": ha_url,
        "token": ha_token,
        "rooms": rooms,
    },
}

header = (
    "/* Generated locally by scripts/configure.sh — DO NOT COMMIT THIS FILE. */\n"
    "window.WEATHERCLOCK_LOCAL_CONFIG = "
)
with open(out_file, "w", encoding="utf-8") as f:
    f.write(header + json.dumps(cfg, indent=4, ensure_ascii=False) + ";\n")
os.chmod(out_file, 0o600)
PY

echo
echo "Configurazione salvata in: $OUT_FILE (permessi 600, ignorato da git)."
echo "Prossimo passo: esegui ./scripts/build-wgt.sh per impacchettare il file .wgt."
