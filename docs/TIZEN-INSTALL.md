# Guida all'installazione su Samsung Smart TV UE55MU6400 (Tizen 3.0)

Questa guida spiega passo passo come configurare, impacchettare e installare **Weather Clock Dashboard** sulla tua TV **Samsung UE55MU6400** (serie MU 2017, firmware `T-KTMDEUC-1410.1`, piattaforma **Tizen 3.0**).

---

## Cosa serve

- Un PC (Windows, Linux o macOS) sulla **stessa rete Wi-Fi / LAN** della TV.
- La TV **Samsung UE55MU6400** connessa alla rete domestica.
- *(Opzionale)* La tua istanza **Home Assistant** raggiungibile in rete locale via `http://` (es. `http://192.168.1.50:8123`) e un **Long-Lived Access Token**.

---

## Passo 1 — Configura città e Home Assistant sul PC (opzionale ma consigliato)

Prima di creare il pacchetto `.wgt`, puoi pre-configurare la tua città e i sensori delle stanze di Home Assistant senza dover digitare token lunghi col telecomando della TV.

Il file generato (`tizen/config.local.js`) è **ignorato da git** e resta solo sul tuo computer.

### Creare il token su Home Assistant (solo se vuoi i sensori "In Casa")
1. Apri Home Assistant nel browser → clicca sul tuo **profilo** (in basso a sinistra) → scheda **Sicurezza**.
2. In fondo, sezione **Token di accesso a lunga durata** → **Crea token** (es. `Samsung TV Dashboard`).
3. Copia il token (verrà mostrato una sola volta).

### Eseguire lo script di configurazione

**Linux / macOS:**
```bash
bash scripts/configure.sh
```

**Windows (PowerShell):**
```powershell
.\scripts\configure.ps1
```

Lo script ti chiederà:
- Lingua (`it` di default), unità (`celsius`), orologio (`24h`), scala qualità aria (`european` EAQI).
- La tua città (cercando automaticamente latitudine/longitudine su Open-Meteo) oppure posizione automatica.
- Se vuoi collegare Home Assistant: URL locale (`http://192.168.x.x:8123`), token (nascosto durante la digitazione) e l'elenco delle stanze (`climate.*` o `sensor.*` temperatura + opzionale `sensor.*` umidità).

---

## Passo 2 — Crea il pacchetto `.wgt`

**Linux / macOS:**
```bash
bash scripts/build-wgt.sh
```

**Windows (PowerShell):**
```powershell
.\scripts\build-wgt.ps1
```

Troverai il pacchetto pronto in `out-tizen/WeatherClockDashboard.wgt`.

*(Se vuoi vedere un'anteprima immediata nel browser del PC prima di installarlo sulla TV, apri un server locale in `tizen/`: `python3 -m http.server 8080 --directory tizen` e visita `http://localhost:8080`.)*

---

## Passo 3 — Attiva la Developer Mode sulla Samsung UE55MU6400

1. Annota l'**indirizzo IP del tuo PC** sulla rete locale (es. `192.168.1.25`).
2. Sulla TV Samsung premi **Home** → apri la sezione **Apps**.
3. Con il telecomando digita la sequenza **`1 2 3 4 5`** (sul telecomando Smart compatto premi il tasto `123` per aprire il tastierino numerico a schermo).
4. Si aprirà il popup **Developer Mode**:
   - Imposta **Developer mode** su **ON**.
   - Inserisci l'**IP del tuo PC** nel campo **Host PC IP** e premi **OK**.
5. **Riavvia completamente la TV**: tieni premuto il tasto **Power** del telecomando per ~5 secondi finché non vedi il logo Samsung (oppure stacca e riattacca la spina per 10 secondi).
6. Annota l'**IP della TV** da *Impostazioni → Generali → Rete → Stato rete*.

---

## Passo 4 — Firma e installa il `.wgt` sulla TV

Le TV Samsung Tizen richiedono che il pacchetto `.wgt` sia firmato con un certificato Samsung legato al **DUID** della tua TV. Scegli il metodo più comodo:

### Opzione A — Apps2Samsung / Tool 1-click (Consigliato, più veloce)
Tool open-source come [Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung) o [Jellyfin2Samsung](https://github.com/PatrickSt1991/Samsung-Jellyfin-Installer) gestiscono automaticamente certificati Samsung, DUID e invio del `.wgt`:
1. Apri il tool sul PC e inserisci l'**IP della TV**.
2. Accedi col tuo account Samsung quando richiesto per generare il certificato distributore per il DUID della UE55MU6400.
3. Seleziona il file `out-tizen/WeatherClockDashboard.wgt` e avvia l'installazione.

### Opzione B — Tizen Studio (Ufficiale Samsung)
1. Installa [Tizen Studio](https://developer.samsung.com/smarttv/develop/tools/tizen-studio.html) con **TV Extensions** e **Samsung Certificate Extension**.
2. Apri **Tools → Device Manager → Remote Device Manager**, aggiungi la TV (`<IP_TV>:26101`) e attiva la connessione.
3. Apri **Tools → Certificate Manager** → crea un profilo certificato **Samsung** (Distributor) includendo il DUID della TV connessa (es. nome profilo `MySamsungCert`).
4. Con il terminale (o cliccando destro → *Permit to install applications* in Device Manager), firma e installa in un colpo solo:

**Linux / macOS:**
```bash
bash scripts/build-wgt.sh --sign MySamsungCert --install <IP_TV>
```

**Windows (PowerShell):**
```powershell
.\scripts\build-wgt.ps1 -SignProfile MySamsungCert -TvIp <IP_TV>
```

### Opzione C — Container Docker (senza IDE grafico)
Puoi usare `tizen/Dockerfile` come base riproducibile su Linux/Windows/macOS per eseguire `scripts/build-wgt.sh` in container.

---

## Passo 5 — Avvio e disattivazione Developer Mode

1. Apri **Smart Hub → Apps** sulla TV: troverai **Weather Clock Dashboard** tra le app installate (puoi aggiungerla alla barra Home).
2. Verifica che compaiano orologio, meteo, fase lunare e (se configurate) le stanze di Home Assistant.
3. *(Consigliato)* Una volta verificato che tutto funziona, puoi tornare in *Apps → 1 2 3 4 5* e rimettere **Developer mode** su **OFF**, quindi riavviare la TV. L'app installata resterà disponibile.

---

## Controlli dal Telecomando Samsung

| Tasto | Azione |
|---|---|
| **Frecce Destra / Sinistra** | Sfoglia a schermo intero tra **Dashboard ↔ Monte Pora (Pian del Termen) ↔ Presolana Donico** (e altre webcam configurate) |
| **OK / Enter** o **Menu** | Apre il menu **Impostazioni** (ricerca città, °C/°F, 24h/12h, EAQI/US AQI, lingua, diagnostica) |
| **Info** | Su una webcam mostra per ~4 secondi l'overlay (nome, ora scatto, orologio e pallini pagina); sulla Dashboard apre le Impostazioni |
| **Tasto Rosso** | Aggiornamento manuale immediato (meteo + sensori sulla Dashboard, oppure nuovo scatto sulla webcam aperta) |
| **Indietro (Return)** | Su una webcam torna subito alla Dashboard; sulle Impostazioni le chiude; dalla Dashboard premi due volte entro 3s per uscire |

---

## Risoluzione problemi comuni (UE55MU6400 / Tizen 3.0)

- **Il meteo non carica sulla TV del 2017 (certificati TLS):** l'app prova prima `https://` verso Open-Meteo e, in caso di rifiuto del certificato TLS su Tizen 3.0, passa **automaticamente** a `http://`. Puoi verificare quale modalità sta usando aprendo **Impostazioni** (`OK`), sotto la sezione diagnostica.
- **I sensori Home Assistant non compaiono:**
  1. Apri **Impostazioni** (`OK`) e leggi la riga di stato sotto **HOME ASSISTANT** (`Token rifiutato (401)`, `Server non raggiungibile`, ecc.).
  2. Assicurati di usare **`http://`** con l'IP locale del server Home Assistant (es. `http://192.168.1.50:8123`), non `https://` con certificato Let's Encrypt/self-signed.
  3. Se Home Assistant blocca le richieste cross-origin, aggiungi in `configuration.yaml` di Home Assistant:
     ```yaml
     http:
       cors_allowed_origins:
         - "*"
     ```
     e riavvia Home Assistant.
- **Come aggiornare la configurazione Home Assistant:** riesegui `scripts/configure.sh` (o `.ps1`), rigenera il `.wgt` e reinstallalo sulla TV.
- **Come rimuovere l'app:** *Smart Hub → Apps → Impostazioni App (icona ingranaggio) → Weather Clock Dashboard → Elimina*.
