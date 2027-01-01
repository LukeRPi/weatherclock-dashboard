#!/usr/bin/env bash
# Interactive local setup for Weather Clock Dashboard (Samsung Tizen 3.0) — Linux / macOS.
# Generates tizen/config.local.js (gitignored) without ever printing or committing your HA token.
# Re-running this script preserves your existing token, URL, city, preferences, and rooms.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
OUT_FILE="$ROOT_DIR/tizen/config.local.js"
BUILD_SCRIPT="$ROOT_DIR/scripts/build-wgt.sh"

if ! command -v python3 >/dev/null 2>&1; then
    echo "Errore: python3 è richiesto per eseguire questo script." >&2
    exit 1
fi

python3 - "$OUT_FILE" <<'PY'
import getpass
import json
import os
import re
import sys
import urllib.parse
import urllib.request

out_file = sys.argv[1]

def load_existing(path):
    if not os.path.exists(path):
        return None
    try:
        with open(path, "r", encoding="utf-8") as f:
            raw = f.read()
        s = raw.find("{")
        e = raw.rfind("}")
        if s < 0 or e <= s:
            return None
        return json.loads(raw[s:e + 1])
    except Exception as exc:
        print(f"Nota: impossibile leggere la configurazione esistente ({exc}). Si parte da zero.")
        return None

def suggest_room_name(friendly, entity_id):
    name = (friendly or "").strip()
    if not name:
        name = re.sub(r"^[a-z_]+\.", "", entity_id).replace("_", " ")
    cleaned = re.sub(
        r"\b(temperatura|temperature|temp|termostato|thermostat|umidita|umidità|humidity|sensore|sensor)\b",
        "",
        name,
        flags=re.IGNORECASE,
    )
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" -_:")
    return cleaned or name

def match_score(hint, entity_id, friendly):
    if not hint:
        return 0
    hay = f"{entity_id} {friendly}".lower()
    tokens = [t for t in re.split(r"[^a-z0-9]+", hint.lower()) if len(t) >= 3]
    return sum(1 for t in tokens if t in hay)

def pick_sensor(title, items, optional=False, match_hint=""):
    filt = ""
    while True:
        if filt:
            shown = [it for it in items if filt.lower() in f"{it['entity_id']} {it['friendly_name']}".lower()]
        else:
            shown = list(items)

        suggested = -1
        if match_hint and shown:
            best = 0
            for idx, it in enumerate(shown):
                sc = match_score(match_hint, it["entity_id"], it["friendly_name"])
                if sc > best:
                    best = sc
                    suggested = idx

        print()
        if filt:
            print(f"{title} (filtro: '{filt}' — {len(shown)} trovati):")
        else:
            print(f"{title} ({len(shown)} trovati):")

        if not shown:
            print("  (Nessun sensore corrisponde al filtro. Scrivi '/' per mostrare tutto.)")
        else:
            for idx, it in enumerate(shown, 1):
                mark = "  <-- suggerito" if (idx - 1) == suggested else ""
                print(f"  {idx:2d}) [{it['kind']:<10}] {it['friendly_name']:<30} {it['preview']:<16} ({it['entity_id']}){mark}")

        print()
        if optional:
            if suggested >= 0:
                prompt = f"Numero [0=nessuno, {suggested + 1}=suggerito], '/testo' filtra, entity_id manuale (Invio=nessuno): "
            else:
                prompt = "Numero [0=nessuno], '/testo' filtra, entity_id manuale (Invio=nessuno): "
        else:
            prompt = "Numero dalla lista, '/testo' per filtrare, entity_id manuale, o Invio per annullare: "

        ans = input(prompt).strip()
        if not ans or (optional and ans == "0"):
            return None
        if ans.startswith("/"):
            filt = ans[1:].strip()
            continue
        if ans.isdigit():
            n = int(ans)
            if 1 <= n <= len(shown):
                return shown[n - 1]
            print(f"Numero non valido (scegli tra 1 e {len(shown)}).")
            continue
        if "." in ans:
            return {
                "entity_id": ans,
                "friendly_name": ans,
                "kind": "Termostato" if ans.startswith("climate.") else "Sensore",
                "has_humidity": False,
                "preview": "",
            }
        filt = ans

print("=== Weather Clock Dashboard (Samsung Tizen 3.0) — Configurazione locale ===")
print(f"Il file generato ({out_file}) è ignorato da git e resta solo sul tuo PC.")

existing = load_existing(out_file)
if existing:
    print("Configurazione esistente caricata: premi Invio per mantenere i valori attuali (incluso il token HA).")
print()

lang = existing.get("language", "it") if existing else "it"
if lang not in ("it", "en"):
    lang = "it"
units = existing.get("units", "celsius") if existing else "celsius"
if units not in ("celsius", "fahrenheit"):
    units = "celsius"
clock24 = bool(existing.get("clock24h", True)) if existing else True
aqi = existing.get("aqiScale", "european") if existing else "european"
if aqi not in ("european", "us"):
    aqi = "european"
http_fb = bool(existing.get("weatherHttpFallback", True)) if existing else True
weather_base = str(existing.get("weatherApiBase", "") or "") if existing else ""

loc = (existing.get("location") or {}) if existing else {}
loc_auto = bool(loc.get("auto", True))
loc_name = str(loc.get("name", "") or "")
loc_lat = loc.get("lat")
loc_lon = loc.get("lon")

ha = (existing.get("homeAssistant") or {}) if existing else {}
ha_url = str(ha.get("url", "") or "").strip().rstrip("/")
ha_token = str(ha.get("token", "") or "").strip()
rooms = []
for r in (ha.get("rooms") or []):
    if isinstance(r, dict) and r.get("entity"):
        rooms.append({
            "name": str(r.get("name") or r["entity"]),
            "entity": str(r["entity"]),
            "humidityEntity": str(r.get("humidityEntity") or ""),
        })

edit_general = True
if existing:
    city_lbl = "Automatica" if loc_auto else (loc_name or "Manuale")
    print(f"Impostazioni generali attuali: lingua={lang}, unità={units}, 24h={clock24}, aria={aqi}, città={city_lbl}")
    if not input("Vuoi modificare lingua, unità o città? [s/N]: ").strip().lower().startswith(("s", "y")):
        edit_general = False

if edit_general:
    v = input(f"Lingua [it/en] (default: {lang}): ").strip().lower()
    if v in ("it", "en"):
        lang = v

    v = input(f"Unità temperatura [celsius/fahrenheit] (default: {units}): ").strip().lower()
    if v in ("celsius", "fahrenheit"):
        units = v

    def_c = "S" if clock24 else "N"
    v = input(f"Formato orologio 24h? [S/N] (default: {def_c}): ").strip().lower()
    if v.startswith("n"):
        clock24 = False
    elif v.startswith(("s", "y")):
        clock24 = True

    v = input(f"Scala qualità aria [european/us] (default: {aqi}): ").strip().lower()
    if v in ("european", "us"):
        aqi = v

    print("\n--- Posizione Meteo ---")
    if not loc_auto and loc_name:
        prompt = f"Città [attuale: {loc_name}] (Invio per mantenere, 'auto' per IP, o scrivi nuova città): "
    else:
        prompt = "Inserisci la tua città (lascia vuoto per posizione automatica via IP): "
    city_q = input(prompt).strip()
    if city_q.lower() == "auto":
        loc_auto, loc_name, loc_lat, loc_lon = True, "", None, None
    elif city_q:
        try:
            url = (
                "https://geocoding-api.open-meteo.com/v1/search?count=5&format=json"
                f"&language={urllib.parse.quote(lang)}&name={urllib.parse.quote(city_q)}"
            )
            with urllib.request.urlopen(url, timeout=10) as resp:
                results = (json.loads(resp.read().decode("utf-8")).get("results")) or []
            if results:
                print("Risultati trovati:")
                for idx, r in enumerate(results, 1):
                    parts = [r.get("name", "")]
                    if r.get("admin1") and r.get("admin1") != r.get("name"):
                        parts.append(r["admin1"])
                    if r.get("country"):
                        parts.append(r["country"])
                    print(f"  {idx}) {', '.join(parts)} ({r.get('latitude')}, {r.get('longitude')})")
                pick = input("Scegli numero [1] (oppure 0 per posizione automatica): ").strip() or "1"
                if pick == "0":
                    loc_auto, loc_name, loc_lat, loc_lon = True, "", None, None
                elif pick.isdigit() and 1 <= int(pick) <= len(results):
                    chosen = results[int(pick) - 1]
                    loc_auto = False
                    loc_name = str(chosen.get("name", ""))
                    loc_lat = float(chosen["latitude"])
                    loc_lon = float(chosen["longitude"])
                    print(f"Selezionata: {loc_name} ({loc_lat}, {loc_lon})")
            else:
                print("Nessun risultato trovato; mantenuta la posizione precedente.")
        except Exception as exc:
            print(f"Errore ricerca coordinate ({exc}); mantenuta la posizione precedente.")

print("\n--- Home Assistant (stanze / termostati) ---")
has_existing_ha = bool(ha_url or ha_token)
if has_existing_ha:
    use_ha = not input("Mantieni/modifica Home Assistant? [S/n] (default: S): ").strip().lower().startswith("n")
else:
    use_ha = input("Vuoi collegare Home Assistant per i sensori interni? [s/N]: ").strip().lower().startswith(("s", "y"))

if not use_ha:
    if has_existing_ha and input("Vuoi rimuovere la configurazione Home Assistant salvata? [s/N]: ").strip().lower().startswith(("s", "y")):
        ha_url, ha_token, rooms = "", "", []
else:
    print("Consigliato per Samsung Tizen 3.0 (2017): usa http:// in rete locale (es. http://192.168.1.50:8123).")
    if ha_url:
        in_url = input(f"URL Home Assistant [attuale: {ha_url}] (Invio per mantenere): ").strip().rstrip("/")
        if in_url:
            ha_url = in_url
    else:
        ha_url = input("URL Home Assistant: ").strip().rstrip("/")

    if ha_token:
        new_tok = getpass.getpass("Long-Lived Access Token [già salvato: Invio per mantenerlo, o incolla nuovo token]: ").strip()
    else:
        new_tok = getpass.getpass("Long-Lived Access Token (input nascosto): ").strip()

    if new_tok:
        ha_token = new_tok
        print("Nuovo token acquisito.")
    elif ha_token:
        print("Token esistente mantenuto.")

    temp_sources = []
    hum_sources = []
    connected = False

    if ha_url and ha_token:
        print(f"Connessione a {ha_url}/api/states ...")
        try:
            req = urllib.request.Request(f"{ha_url}/api/states", headers={"Authorization": f"Bearer {ha_token}"})
            with urllib.request.urlopen(req, timeout=10) as resp:
                states = json.loads(resp.read().decode("utf-8"))
            connected = True
            for s in states:
                eid = str(s.get("entity_id", ""))
                attrs = s.get("attributes") or {}
                fn = str(attrs.get("friendly_name") or eid)
                dc = str(attrs.get("device_class") or "")
                uom = str(attrs.get("unit_of_measurement") or "")
                if eid.startswith("climate."):
                    ct = attrs.get("current_temperature")
                    ch = attrs.get("current_humidity")
                    prev = f"{ct if ct is not None else 'n/d'} C" + (f" / {ch}%" if ch is not None else "")
                    temp_sources.append({
                        "entity_id": eid,
                        "friendly_name": fn,
                        "kind": "Termostato",
                        "has_humidity": ch is not None,
                        "preview": prev,
                    })
                elif eid.startswith("sensor."):
                    is_temp = dc == "temperature" or uom in ("°C", "°F", "C", "F")
                    is_hum = dc == "humidity" or (uom == "%" and bool(re.search(r"hum|umid|rh", eid, re.I)))
                    if is_temp:
                        unit_lbl = "F" if "F" in uom else "C"
                        temp_sources.append({
                            "entity_id": eid,
                            "friendly_name": fn,
                            "kind": "Sensore",
                            "has_humidity": False,
                            "preview": f"{s.get('state')} {unit_lbl}",
                        })
                    if is_hum:
                        hum_sources.append({
                            "entity_id": eid,
                            "friendly_name": fn,
                            "kind": "Umidità",
                            "has_humidity": True,
                            "preview": f"{s.get('state')}%",
                        })
            temp_sources.sort(key=lambda x: (x["kind"], x["friendly_name"].lower()))
            hum_sources.sort(key=lambda x: x["friendly_name"].lower())
            print(f"Connessione riuscita! Trovati {len(temp_sources)} sensori temperatura/termostati e {len(hum_sources)} sensori umidità.")
        except Exception as exc:
            print(f"Attenzione: impossibile contattare Home Assistant ({exc}). Puoi inserire gli entity_id manualmente.")

        while True:
            print(f"\n--- Stanze configurate ({len(rooms)}) ---")
            if not rooms:
                print("  (Nessuna stanza configurata)")
            else:
                for idx, rm in enumerate(rooms, 1):
                    hum_txt = f"  +  {rm['humidityEntity']}" if rm.get("humidityEntity") else ""
                    print(f"  {idx}) {rm['name']:<18} -> {rm['entity']}{hum_txt}")

            print("\n  [A] Aggiungi stanza (selettore guidato)")
            if rooms:
                print("  [R] Rimuovi una stanza")
                print("  [S] Svuota lista stanze")
            print("  [F] Fine e salva configurazione")

            def_act = "A" if not rooms else "F"
            act = (input(f"Scelta [default: {def_act}]: ").strip().upper() or def_act)

            if act == "F":
                break
            if act == "S" and rooms:
                rooms = []
                print("Lista stanze svuotata.")
                continue
            if act == "R" and rooms:
                rem = input(f"Numero della stanza da rimuovere (1-{len(rooms)}, Invio per annullare): ").strip()
                if rem.isdigit() and 1 <= int(rem) <= len(rooms):
                    removed = rooms.pop(int(rem) - 1)
                    print(f"Rimossa: {removed['name']}")
                continue
            if act == "A":
                if connected and temp_sources:
                    chosen = pick_sensor("Seleziona TEMPERATURA o TERMOSTATO", temp_sources, optional=False)
                    if not chosen:
                        continue
                else:
                    man = input("Entity temperatura o termostato (es. climate.soggiorno, Invio per annullare): ").strip()
                    if not man:
                        continue
                    chosen = {
                        "entity_id": man,
                        "friendly_name": man,
                        "kind": "Termostato" if man.startswith("climate.") else "Sensore",
                        "has_humidity": False,
                    }

                sugg_name = suggest_room_name(chosen["friendly_name"], chosen["entity_id"])
                final_name = input(f"Nome stanza da mostrare sulla TV [{sugg_name}] (Invio per confermare): ").strip() or sugg_name

                pick_hum = True
                if chosen.get("has_humidity"):
                    pick_hum = input("Questo termostato include già l'umidità. Vuoi comunque abbinare un sensore separato? [s/N]: ").strip().lower().startswith(("s", "y"))

                final_hum = ""
                if pick_hum:
                    if connected and hum_sources:
                        ch_hum = pick_sensor(f"Seleziona UMIDITÀ opzionale per '{final_name}'", hum_sources, optional=True, match_hint=final_name)
                        if ch_hum:
                            final_hum = ch_hum["entity_id"]
                    else:
                        final_hum = input("Entity umidità separata (opzionale, Invio per saltare): ").strip()

                rooms.append({
                    "name": final_name,
                    "entity": chosen["entity_id"],
                    "humidityEntity": final_hum,
                })
                print(f"Stanza aggiunta: {final_name} ({chosen['entity_id']})")

def default_webcams():
    return [
        {
            "name": "Monte Pora · Pian del Termen",
            "url": "https://live-image.panomax.com/cams/3651/recent_reduced.jpg",
            "mode": "panorama",
            "cropX": 0.1014,
            "cropY": 0.185,
            "zoom": 1.0,
            "haCameraEntity": "",
        },
        {
            "name": "Presolana Donico",
            "url": "https://www.presolana.family/webcam/presolanadonico.jpg",
            "mode": "standard",
            "cropX": 0.5,
            "cropY": 0.5,
            "zoom": 1.0,
            "haCameraEntity": "",
        },
    ]

webcams = []
if existing and existing.get("webcams") is not None:
    for wc in (existing.get("webcams") or []):
        if isinstance(wc, dict) and (wc.get("url") or wc.get("haCameraEntity")):
            webcams.append({
                "name": str(wc.get("name") or "Webcam"),
                "url": str(wc.get("url") or ""),
                "mode": "panorama" if wc.get("mode") == "panorama" else "standard",
                "cropX": float(wc.get("cropX", 0.5)),
                "cropY": float(wc.get("cropY", 0.5)),
                "zoom": float(wc.get("zoom", 1.0)),
                "haCameraEntity": str(wc.get("haCameraEntity") or ""),
            })
else:
    webcams = default_webcams()

print("\n--- Webcam sfogliabili (frecce Destra/Sinistra) ---")
if not webcams:
    print("  (Nessuna webcam configurata)")
else:
    for idx, wc in enumerate(webcams, 1):
        px = f"  [HA: {wc['haCameraEntity']}]" if wc.get("haCameraEntity") else ""
        print(f"  {idx}) {wc['name']} ({wc['mode']}){px}")

if input("Vuoi modificare le webcam? [s/N]: ").strip().lower().startswith(("s", "y")):
    while True:
        print(f"\n--- Gestione Webcam ({len(webcams)}) ---")
        for idx, wc in enumerate(webcams, 1):
            src_txt = f"HA: {wc['haCameraEntity']}" if wc.get("haCameraEntity") else wc["url"]
            print(f"  {idx}) {wc['name']:<28} [{wc['mode']}]  {src_txt}")
        print("\n  [A] Aggiungi webcam")
        if webcams:
            print("  [C] Abbina/rimuovi proxy camera.* Home Assistant")
            print("  [R] Rimuovi una webcam")
        print("  [D] Ripristina predefinite (Monte Pora + Presolana Donico)")
        print("  [F] Fine e salva")
        c_act = (input("Scelta [default: F]: ").strip().upper() or "F")
        if c_act == "F":
            break
        if c_act == "D":
            webcams = default_webcams()
            print("Ripristinate webcam predefinite.")
        elif c_act == "R" and webcams:
            rem = input(f"Numero webcam da rimuovere (1-{len(webcams)}): ").strip()
            if rem.isdigit() and 1 <= int(rem) <= len(webcams):
                webcams.pop(int(rem) - 1)
        elif c_act == "C" and webcams:
            pk = input(f"Numero webcam a cui abbinare proxy camera.* HA (1-{len(webcams)}): ").strip()
            if pk.isdigit() and 1 <= int(pk) <= len(webcams):
                tcam = webcams[int(pk) - 1]
                tcam["haCameraEntity"] = input("Entity camera.* HA (es. camera.monte_pora, Invio per rimuovere): ").strip()
        elif c_act == "A":
            n_name = input("Nome webcam (Invio per annullare): ").strip()
            if not n_name:
                continue
            n_url = input("URL immagine JPG (lascia vuoto se usi solo camera.* HA): ").strip()
            n_mode = "panorama" if input("Tipo [standard/panorama] (default: standard): ").strip().lower() == "panorama" else "standard"
            n_cx = 0.5
            if n_mode == "panorama":
                raw_cx = input("Posizione orizzontale cropX 0.0-1.0 (default: 0.10): ").strip().replace(",", ".")
                try:
                    n_cx = float(raw_cx) if raw_cx else 0.1
                except ValueError:
                    n_cx = 0.1
            n_ha = input("Entity camera.* HA opzionale (Invio per nessuna): ").strip()
            if not n_url and not n_ha:
                print("Specifica almeno un URL o una camera HA.")
                continue
            webcams.append({
                "name": n_name,
                "url": n_url,
                "mode": n_mode,
                "cropX": n_cx,
                "cropY": 0.5,
                "zoom": 1.0,
                "haCameraEntity": n_ha,
            })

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
    "weatherHttpFallback": http_fb,
    "weatherApiBase": weather_base,
    "homeAssistant": {
        "url": ha_url,
        "token": ha_token,
        "rooms": rooms,
    },
    "webcams": webcams,
}

header = (
    "/* Generated locally by scripts/configure.sh — DO NOT COMMIT THIS FILE. */\n"
    "window.WEATHERCLOCK_LOCAL_CONFIG = "
)
with open(out_file, "w", encoding="utf-8") as f:
    f.write(header + json.dumps(cfg, indent=4, ensure_ascii=False) + ";\n")
os.chmod(out_file, 0o600)
print(f"\nConfigurazione salvata in: {out_file} (permessi 600, ignorato da git).")
PY

echo
read -r -p "Vuoi generare subito il pacchetto .wgt aggiornato? [S/n]: " BUILD_NOW
if [[ ! "${BUILD_NOW:-S}" =~ ^[Nn] ]]; then
    bash "$BUILD_SCRIPT"
else
    echo "Quando vuoi impacchettare il .wgt esegui: bash scripts/build-wgt.sh"
fi
