# Interactive local setup for Weather Clock Dashboard (Samsung Tizen 3.0) - Windows PowerShell
# Generates tizen/config.local.js (gitignored) without printing or committing your HA token.

$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$OutFile = Join-Path $RootDir "tizen\config.local.js"

Write-Host "=== Weather Clock Dashboard (Samsung Tizen 3.0) - Configurazione locale ===" -ForegroundColor Cyan
Write-Host "Il file generato ($OutFile) e' ignorato da git e resta solo sul tuo PC."
Write-Host ""

$LangChoice = Read-Host "Lingua [it/en] (default: it)"
if ($LangChoice -ne "en") { $LangChoice = "it" }

$UnitsChoice = Read-Host "Unita' temperatura [celsius/fahrenheit] (default: celsius)"
if ($UnitsChoice -ne "fahrenheit") { $UnitsChoice = "celsius" }

$Clock24In = Read-Host "Formato orologio 24h? [S/n] (default: S)"
$Clock24 = -not ($Clock24In -match "^[Nn]")

$AqiChoice = Read-Host "Scala qualita' aria [european/us] (default: european)"
if ($AqiChoice -ne "us") { $AqiChoice = "european" }

Write-Host ""
Write-Host "--- Posizione Meteo ---" -ForegroundColor Yellow
$CityQuery = Read-Host "Inserisci la tua citta' (lascia vuoto per posizione automatica via IP)"

$LocAuto = $true
$LocName = ""
$LocLat = $null
$LocLon = $null

if (-not [string]::IsNullOrWhiteSpace($CityQuery)) {
    try {
        $Encoded = [System.Uri]::EscapeDataString($CityQuery.Trim())
        $GeoUrl = "https://geocoding-api.open-meteo.com/v1/search?count=5&format=json&language=$LangChoice&name=$Encoded"
        $GeoResp = Invoke-RestMethod -Uri $GeoUrl -TimeoutSec 10
        if ($GeoResp.results -and $GeoResp.results.Count -gt 0) {
            Write-Host "Risultati trovati:"
            for ($i = 0; $i -lt $GeoResp.results.Count; $i++) {
                $r = $GeoResp.results[$i]
                $parts = @($r.name)
                if ($r.admin1 -and $r.admin1 -ne $r.name) { $parts += $r.admin1 }
                if ($r.country) { $parts += $r.country }
                Write-Host ("  {0}) {1} ({2}, {3})" -f ($i + 1), ($parts -join ", "), $r.latitude, $r.longitude)
            }
            $Pick = Read-Host "Scegli numero [1] (oppure 0 per posizione automatica)"
            if ([string]::IsNullOrWhiteSpace($Pick)) { $Pick = "1" }
            $PickIdx = [int]$Pick - 1
            if ($PickIdx -ge 0 -and $PickIdx -lt $GeoResp.results.Count) {
                $Chosen = $GeoResp.results[$PickIdx]
                $LocAuto = $false
                $LocName = [string]$Chosen.name
                $LocLat = [double]$Chosen.latitude
                $LocLon = [double]$Chosen.longitude
                Write-Host "Selezionata: $LocName ($LocLat, $LocLon)" -ForegroundColor Green
            }
        } else {
            Write-Host "Nessun risultato trovato; potrai impostare la citta' dal menu della TV."
        }
    } catch {
        Write-Host "Errore di ricerca coordinate ($($_.Exception.Message)); potrai impostare la citta' dalla TV."
    }
}

Write-Host ""
Write-Host "--- Home Assistant (opzionale: stanze/termostati) ---" -ForegroundColor Yellow
$UseHa = Read-Host "Vuoi collegare Home Assistant per i sensori interni? [s/N]"

$HaUrl = ""
$HaToken = ""
$Rooms = @()

if ($UseHa -match "^[SsYy]") {
    Write-Host "Consigliato per Samsung Tizen 3.0 (2017): usa http:// in rete locale (es. http://192.168.1.50:8123)."
    $HaUrl = (Read-Host "URL Home Assistant").Trim().TrimEnd("/")

    $SecureToken = Read-Host "Long-Lived Access Token (input nascosto)" -AsSecureString
    $Bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($SecureToken)
    try {
        $HaToken = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($Bstr).Trim()
    } finally {
        [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($Bstr)
    }

    if ($HaUrl -and $HaToken) {
        Write-Host "Verifica connessione a $HaUrl/api/states ..."
        try {
            $Headers = @{ Authorization = "Bearer $HaToken" }
            $States = Invoke-RestMethod -Uri "$HaUrl/api/states" -Headers $Headers -TimeoutSec 8
            Write-Host "Connessione riuscita! Entita' rilevate:" -ForegroundColor Green

            $Climates = $States | Where-Object { $_.entity_id -like "climate.*" } | Select-Object -First 25
            if ($Climates) {
                Write-Host "  Termostati (climate.*):"
                foreach ($c in $Climates) {
                    Write-Host ("    - {0}  ({1}: {2})" -f $c.entity_id, $c.attributes.friendly_name, $c.attributes.current_temperature)
                }
            }
            $Temps = $States | Where-Object { $_.entity_id -like "sensor.*" -and $_.attributes.device_class -eq "temperature" } | Select-Object -First 25
            if ($Temps) {
                Write-Host "  Sensori temperatura (sensor.*):"
                foreach ($t in $Temps) {
                    Write-Host ("    - {0}  ({1}: {2})" -f $t.entity_id, $t.attributes.friendly_name, $t.state)
                }
            }
            $Hums = $States | Where-Object { $_.entity_id -like "sensor.*" -and $_.attributes.device_class -eq "humidity" } | Select-Object -First 25
            if ($Hums) {
                Write-Host "  Sensori umidita' (sensor.*):"
                foreach ($h in $Hums) {
                    Write-Host ("    - {0}  ({1}: {2})" -f $h.entity_id, $h.attributes.friendly_name, $h.state)
                }
            }
        } catch {
            Write-Host "Attenzione: impossibile contattare Home Assistant ($($_.Exception.Message)). Puoi comunque inserire le entita' manualmente." -ForegroundColor Yellow
        }

        Write-Host ""
        Write-Host "Aggiungi le stanze da mostrare (lascia vuoto il nome per terminare)."
        while ($true) {
            $RName = (Read-Host "Nome stanza (es. Soggiorno, invio per finire)").Trim()
            if ([string]::IsNullOrWhiteSpace($RName)) { break }
            $REnt = (Read-Host "  Entity temperatura o termostato (es. climate.soggiorno o sensor.temp)").Trim()
            if ([string]::IsNullOrWhiteSpace($REnt)) {
                Write-Host "  Entity vuota, stanza saltata."
                continue
            }
            $RHum = (Read-Host "  Entity umidita' separata (opzionale, invio per saltare)").Trim()
            $Rooms += [ordered]@{
                name = $RName
                entity = $REnt
                humidityEntity = $RHum
            }
        }
    }
}

$ConfigObj = [ordered]@{
    language = $LangChoice
    units = $UnitsChoice
    clock24h = $Clock24
    aqiScale = $AqiChoice
    location = [ordered]@{
        auto = $LocAuto
        name = $LocName
        lat = $LocLat
        lon = $LocLon
    }
    weatherHttpFallback = $true
    weatherApiBase = ""
    homeAssistant = [ordered]@{
        url = $HaUrl
        token = $HaToken
        rooms = $Rooms
    }
}

$Json = $ConfigObj | ConvertTo-Json -Depth 5
$Content = "/* Generated locally by scripts/configure.ps1 - DO NOT COMMIT THIS FILE. */`nwindow.WEATHERCLOCK_LOCAL_CONFIG = $Json;`n"
$Utf8NoBom = New-Object System.Text.UTF8Encoding $false
[System.IO.File]::WriteAllText($OutFile, $Content, $Utf8NoBom)

Write-Host ""
Write-Host "Configurazione salvata in: $OutFile (ignorato da git)." -ForegroundColor Green
Write-Host "Prossimo passo: esegui .\scripts\build-wgt.ps1 per impacchettare il file .wgt."
