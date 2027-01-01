#!/usr/bin/env bash
# Package (and optionally sign & install) the Samsung Tizen 3.0 .wgt app.
#
# Usage:
#   ./scripts/build-wgt.sh                       # Builds unsigned .wgt (for Apps2Samsung / Tizen Studio)
#   ./scripts/build-wgt.sh --sign MyProfile      # Signs using Tizen Studio CLI certificate profile
#   ./scripts/build-wgt.sh --sign MyProfile --install 192.168.1.50
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
TIZEN_SRC="$ROOT_DIR/tizen"
OUT_DIR="$ROOT_DIR/out-tizen"
STAGE_DIR="$OUT_DIR/stage"
WGT_NAME="WeatherClockDashboard.wgt"

SIGN_PROFILE=""
TV_IP=""

while [ $# -gt 0 ]; do
    case "$1" in
        --sign)
            SIGN_PROFILE="${2:-}"
            shift 2
            ;;
        --install)
            TV_IP="${2:-}"
            shift 2
            ;;
        -h|--help)
            sed -n '2,8p' "$0"
            exit 0
            ;;
        *)
            echo "Opzione sconosciuta: $1" >&2
            exit 1
            ;;
    esac
done

rm -rf "$STAGE_DIR"
mkdir -p "$STAGE_DIR/assets/fonts" "$STAGE_DIR/css" "$STAGE_DIR/js"

# Copy strictly the runtime application files
cp "$TIZEN_SRC/config.xml" "$STAGE_DIR/"
cp "$TIZEN_SRC/index.html" "$STAGE_DIR/"
cp "$TIZEN_SRC/icon.png" "$STAGE_DIR/"
cp "$TIZEN_SRC/css/style.css" "$STAGE_DIR/css/"
cp "$TIZEN_SRC"/js/*.js "$STAGE_DIR/js/"
cp "$TIZEN_SRC"/assets/fonts/* "$STAGE_DIR/assets/fonts/"

if [ -f "$TIZEN_SRC/config.local.js" ]; then
    cp "$TIZEN_SRC/config.local.js" "$STAGE_DIR/config.local.js"
    echo "[build-wgt] Incluso config.local.js nel pacchetto."
else
    echo "[build-wgt] Nessun config.local.js trovato: l'app partirà con le impostazioni predefinite (configurabili sulla TV)."
fi

rm -f "$OUT_DIR/$WGT_NAME"

if [ -n "$SIGN_PROFILE" ]; then
    if ! command -v tizen >/dev/null 2>&1; then
        echo "Errore: comando 'tizen' non trovato nel PATH. Installa Tizen Studio CLI o usa tizen/Dockerfile." >&2
        exit 1
    fi
    echo "[build-wgt] Firma pacchetto con profilo Tizen '$SIGN_PROFILE'..."
    tizen package -t wgt -s "$SIGN_PROFILE" -o "$OUT_DIR" -- "$STAGE_DIR"
    BUILT="$(find "$OUT_DIR" -maxdepth 1 -name '*.wgt' | head -n 1)"
    if [ -n "$BUILT" ] && [ "$BUILT" != "$OUT_DIR/$WGT_NAME" ]; then
        mv "$BUILT" "$OUT_DIR/$WGT_NAME"
    fi
    echo "[build-wgt] Pacchetto firmato creato: $OUT_DIR/$WGT_NAME"
else
    echo "[build-wgt] Creazione archivio .wgt non firmato (pronto per firma via Apps2Samsung / Tizen Studio)..."
    python3 - "$STAGE_DIR" "$OUT_DIR/$WGT_NAME" <<'PY'
import os, sys, zipfile
stage, out_wgt = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(out_wgt, "w", compression=zipfile.ZIP_DEFLATED) as zf:
    for root, _, files in os.walk(stage):
        for fn in sorted(files):
            full = os.path.join(root, fn)
            rel = os.path.relpath(full, stage).replace(os.sep, "/")
            zf.write(full, rel)
print("[build-wgt] Creato:", out_wgt, f"({os.path.getsize(out_wgt)} bytes)")
PY
fi

if [ -n "$TV_IP" ]; then
    if ! command -v sdb >/dev/null 2>&1 || ! command -v tizen >/dev/null 2>&1; then
        echo "Errore: 'sdb' e 'tizen' sono necessari per --install." >&2
        exit 1
    fi
    echo "[build-wgt] Connessione SDB a $TV_IP:26101..."
    sdb connect "${TV_IP}:26101"
    echo "[build-wgt] Installazione su TV..."
    tizen install -n "$WGT_NAME" -t "${TV_IP}:26101" -- "$OUT_DIR"
    echo "[build-wgt] Installazione completata! Apri 'Weather Clock Dashboard' dallo Smart Hub."
fi
