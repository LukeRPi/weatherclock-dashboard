<div align="center">

# Weather Clock Dashboard — Samsung Tizen 3.0 Edition

**Orologio, meteo, fase lunare, qualità dell'aria e sensori di casa Home Assistant per Smart TV Samsung Tizen 3.0 (es. UE55MU6400).**

Porting dedicato solo alla **Dashboard** (senza overlay YouTube, calendario o videocitofono), ottimizzato per il motore **Chromium M47** delle TV Samsung serie MU 2017 (`T-KTMDEUC`).

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Samsung Tizen 3.0](https://img.shields.io/badge/Samsung%20Tizen-3.0%20%28Chromium%20M47%29-1428A0)

[Guida installazione UE55MU6400](docs/TIZEN-INSTALL.md) ·
[Esempio configurazione locale](tizen/config.local.example.js) ·
[Versione Android TV (branch `main`)](../../tree/main)

</div>

## Caratteristiche

- **Design fedele all'originale:** sfondo nero puro `#000000`, bagliore radiale ambientale a 5 colori (ciclo lento ogni 60s), font `Outfit` con 4 pesi statici (`200`, `300`, `400`, `500`) pienamente compatibili con Tizen 3.0.
- **Meteo senza account né API key (Open-Meteo):** temperatura attuale, percepita, min/max, previsioni a 3 giorni con icone SVG nitide a colori tenui, alba/tramonto, fase lunare astronomica calcolata localmente e qualità dell'aria (**EAQI Europeo** di default + US AQI opzionale).
- **Resilienza TV 2017:** JavaScript **ES5 puro**, CSS compatibile con **Chromium M47** (niente CSS Grid, niente `var()`, niente `gap`), fallback automatico `HTTPS → HTTP` per Open-Meteo nel caso i certificati root della TV del 2017 risultino scaduti.
- **Home Assistant (In Casa):** lista dinamica di 1–4+ stanze (`climate.*` con setpoint e stato riscaldamento/raffreddamento, oppure `sensor.*` temperatura + sensore umidità opzionale) su `http://` in rete locale.
- **Pensata per la TV:** blocca automaticamente lo screensaver di sistema (`webapis.appcommon.setScreenSaver`), interfaccia in **italiano** (24h, °C) con menu **Impostazioni** navigabile da telecomando.

## Avvio rapido

1. Configura città e (opzionale) Home Assistant sul tuo PC (genera `tizen/config.local.js`, ignorato da git):
   ```bash
   bash scripts/configure.sh        # Linux / macOS
   # oppure su Windows PowerShell:
   .\scripts\configure.ps1
   ```
2. Crea il pacchetto `.wgt`:
   ```bash
   bash scripts/build-wgt.sh        # Linux / macOS
   # oppure su Windows PowerShell:
   .\scripts\build-wgt.ps1
   ```
3. Segui la guida completa in [**docs/TIZEN-INSTALL.md**](docs/TIZEN-INSTALL.md) per attivare la Developer Mode sulla **UE55MU6400**, firmare e installare `out-tizen/WeatherClockDashboard.wgt`.

### Anteprima nel browser (PC)

```bash
python3 -m http.server 8080 --directory tizen
```
Apri `http://localhost:8080` (tasto `M` o `Invio` per aprire le Impostazioni, `R` per aggiornare, `Esc` per chiudere).

## Privacy e Sicurezza

Nessuna pubblicità, nessun tracciamento, nessun account:
- `api.open-meteo.com`, `air-quality-api.open-meteo.com`, `geocoding-api.open-meteo.com`: meteo, qualità dell'aria e ricerca città.
- `ipwho.is` / `get.geojs.io`: solo se la posizione è impostata su *Automatica* (al massimo una volta al giorno).
- Il tuo server **Home Assistant** locale: solo se configurato in `tizen/config.local.js` (mai committato su git, mai loggato).

## Credits

Questo progetto è basato su software libero condiviso con licenza MIT:

- [**weatherclock-dashboard**](https://github.com/thespenceryan/weatherclock-dashboard): dashboard originale per Android TV.
- [**weatherclock-tv**](https://github.com/matyivagyok/weatherclock-tv) by matyivagyok: screensaver meteo originale.
- [**cleanyourtv**](https://github.com/Gathin23/cleanyourtv) by Gathin: scena orologio originale.
- [Open-Meteo](https://open-meteo.com/): dati meteo e qualità dell'aria ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)).
- [Outfit](https://github.com/Outfitio/Outfit-Fonts): font tipografico ([SIL Open Font License 1.1](FONT-LICENSE-OFL.txt)).

Non affiliato con Samsung, Google, YouTube o Home Assistant.

## License

[MIT](LICENSE). Puoi usare, modificare e condividere mantenendo le note di copyright.
