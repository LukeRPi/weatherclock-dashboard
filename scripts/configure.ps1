# Interactive local setup for Weather Clock Dashboard (Samsung Tizen 3.0) - Windows PowerShell
# Generates tizen/config.local.js (gitignored) without ever printing or committing your HA token.
# Re-running this script preserves your existing token, URL, city, preferences, and rooms.

$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$OutFile = Join-Path $RootDir "tizen\config.local.js"
$BuildScript = Join-Path $RootDir "scripts\build-wgt.ps1"

function Load-ExistingConfig {
    param([string]$Path)
    if (-not (Test-Path $Path)) { return $null }
    try {
        $Raw = [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::UTF8)
        $Start = $Raw.IndexOf("{")
        $End = $Raw.LastIndexOf("}")
        if ($Start -lt 0 -or $End -le $Start) { return $null }
        $JsonStr = $Raw.Substring($Start, $End - $Start + 1)
        return ($JsonStr | ConvertFrom-Json)
    } catch {
        Write-Host "Nota: impossibile leggere la configurazione esistente ($($_.Exception.Message)). Si parte da zero." -ForegroundColor Yellow
        return $null
    }
}

function Suggest-RoomName {
    param([string]$FriendlyName, [string]$EntityId)
    $Name = $FriendlyName
    if ([string]::IsNullOrWhiteSpace($Name)) {
        $Name = $EntityId -replace '^[a-z_]+\.', ''
        $Name = $Name -replace '_', ' '
    }
    $Clean = $Name -replace '(?i)\b(temperatura|temperature|temp|termostato|thermostat|umidita|humidity|sensore|sensor)\b', ''
    $Clean = ($Clean -replace '\s+', ' ').Trim(' ', '-', '_', ':')
    if ([string]::IsNullOrWhiteSpace($Clean)) { return $Name.Trim() }
    return $Clean
}

function Get-RoomMatchScore {
    param([string]$RoomHint, [string]$EntityId, [string]$FriendlyName)
    if ([string]::IsNullOrWhiteSpace($RoomHint)) { return 0 }
    $Hay = ($EntityId + " " + $FriendlyName).ToLowerInvariant()
    $Tokens = ($RoomHint.ToLowerInvariant() -split '[^a-z0-9]+') | Where-Object { $_.Length -ge 3 }
    $Score = 0
    foreach ($t in $Tokens) {
        if ($Hay.Contains($t)) { $Score++ }
    }
    return $Score
}

function Select-SensorFromList {
    param(
        [string]$Title,
        [array]$Items,
        [bool]$Optional = $false,
        [string]$MatchHint = ""
    )

    $Filter = ""
    while ($true) {
        $Filtered = @()
        foreach ($it in $Items) {
            if ([string]::IsNullOrWhiteSpace($Filter)) {
                $Filtered += $it
            } else {
                $Hay = ($it.entity_id + " " + $it.friendly_name).ToLowerInvariant()
                if ($Hay.Contains($Filter.ToLowerInvariant())) {
                    $Filtered += $it
                }
            }
        }

        $SuggestedIdx = -1
        if (-not [string]::IsNullOrWhiteSpace($MatchHint) -and $Filtered.Count -gt 0) {
            $BestScore = 0
            for ($i = 0; $i -lt $Filtered.Count; $i++) {
                $sc = Get-RoomMatchScore -RoomHint $MatchHint -EntityId $Filtered[$i].entity_id -FriendlyName $Filtered[$i].friendly_name
                if ($sc -gt $BestScore) {
                    $BestScore = $sc
                    $SuggestedIdx = $i
                }
            }
        }

        Write-Host ""
        if (-not [string]::IsNullOrWhiteSpace($Filter)) {
            Write-Host "$Title (filtro: '$Filter' - $($Filtered.Count) trovati):" -ForegroundColor Cyan
        } else {
            Write-Host "$Title ($($Filtered.Count) trovati):" -ForegroundColor Cyan
        }

        if ($Filtered.Count -eq 0) {
            Write-Host "  (Nessun sensore corrisponde al filtro. Scrivi '/' per mostrare tutto.)" -ForegroundColor Yellow
        } else {
            for ($i = 0; $i -lt $Filtered.Count; $i++) {
                $it = $Filtered[$i]
                $Mark = ""
                $Color = "Gray"
                if ($i -eq $SuggestedIdx) {
                    $Mark = "  <-- suggerito"
                    $Color = "Green"
                } elseif ($it.kind -eq "Termostato") {
                    $Color = "White"
                }
                $Line = ("  {0,2}) [{1,-10}] {2,-30} {3,-16} ({4}){5}" -f ($i + 1), $it.kind, $it.friendly_name, $it.preview, $it.entity_id, $Mark)
                Write-Host $Line -ForegroundColor $Color
            }
        }

        Write-Host ""
        if ($Optional) {
            if ($SuggestedIdx -ge 0) {
                $Prompt = "Numero [0=nessuno, $($SuggestedIdx + 1)=suggerito], '/testo' filtra, entity_id manuale (Invio=nessuno)"
            } else {
                $Prompt = "Numero [0=nessuno], '/testo' filtra, entity_id manuale (Invio=nessuno)"
            }
        } else {
            $Prompt = "Numero dalla lista, '/testo' per filtrare, entity_id manuale, o Invio per annullare"
        }

        $Ans = (Read-Host $Prompt).Trim()

        if ([string]::IsNullOrWhiteSpace($Ans)) {
            return $null
        }
        if ($Optional -and $Ans -eq "0") {
            return $null
        }
        if ($Ans.StartsWith("/")) {
            $Filter = $Ans.Substring(1).Trim()
            continue
        }
        $Num = 0
        if ([int]::TryParse($Ans, [ref]$Num)) {
            if ($Num -ge 1 -and $Num -le $Filtered.Count) {
                return $Filtered[$Num - 1]
            }
            Write-Host "Numero non valido (scegli tra 1 e $($Filtered.Count))." -ForegroundColor Yellow
            continue
        }
        if ($Ans.Contains(".")) {
            $ManualKind = if ($Ans.StartsWith("climate.")) { "Termostato" } else { "Sensore" }
            return [PSCustomObject]@{
                entity_id = $Ans
                friendly_name = $Ans
                kind = $ManualKind
                has_humidity = $false
                preview = ""
            }
        }
        # Treat plain text as search filter for convenience
        $Filter = $Ans
    }
}

Write-Host "=== Weather Clock Dashboard (Samsung Tizen 3.0) - Configurazione locale ===" -ForegroundColor Cyan
Write-Host "Il file generato ($OutFile) e' ignorato da git e resta solo sul tuo PC."

$Existing = Load-ExistingConfig -Path $OutFile
if ($Existing) {
    Write-Host "Configurazione esistente caricata: premi Invio per mantenere i valori attuali (incluso il token HA)." -ForegroundColor Green
}
Write-Host ""

# Defaults from existing config or fresh defaults
$DefLang = if ($Existing -and $Existing.language -eq "en") { "en" } else { "it" }
$DefUnits = if ($Existing -and $Existing.units -eq "fahrenheit") { "fahrenheit" } else { "celsius" }
$DefClock24 = if ($Existing -and $null -ne $Existing.clock24h) { [bool]$Existing.clock24h } else { $true }
$DefAqi = if ($Existing -and $Existing.aqiScale -eq "us") { "us" } else { "european" }
$DefHttpFallback = if ($Existing -and $null -ne $Existing.weatherHttpFallback) { [bool]$Existing.weatherHttpFallback } else { $true }
$DefWeatherBase = if ($Existing -and $Existing.weatherApiBase) { [string]$Existing.weatherApiBase } else { "" }

$LocAuto = $true
$LocName = ""
$LocLat = $null
$LocLon = $null
if ($Existing -and $Existing.location) {
    if ($null -ne $Existing.location.auto) { $LocAuto = [bool]$Existing.location.auto }
    if ($Existing.location.name) { $LocName = [string]$Existing.location.name }
    if ($null -ne $Existing.location.lat) { $LocLat = [double]$Existing.location.lat }
    if ($null -ne $Existing.location.lon) { $LocLon = [double]$Existing.location.lon }
}

$HaUrl = if ($Existing -and $Existing.homeAssistant -and $Existing.homeAssistant.url) { ([string]$Existing.homeAssistant.url).Trim().TrimEnd("/") } else { "" }
$HaToken = if ($Existing -and $Existing.homeAssistant -and $Existing.homeAssistant.token) { ([string]$Existing.homeAssistant.token).Trim() } else { "" }
$Rooms = @()
if ($Existing -and $Existing.homeAssistant -and $Existing.homeAssistant.rooms) {
    foreach ($er in @($Existing.homeAssistant.rooms)) {
        if ($er -and $er.entity) {
            $ErName = if ($er.name) { [string]$er.name } else { [string]$er.entity }
            $ErHum = if ($er.humidityEntity) { [string]$er.humidityEntity } else { "" }
            $Rooms += [ordered]@{
                name = $ErName
                entity = [string]$er.entity
                humidityEntity = $ErHum
            }
        }
    }
}

function Get-DefaultWebcams {
    return @(
        [ordered]@{
            name = "Monte Pora - Pian del Termen"
            url = "https://live-image.panomax.com/cams/3651/recent_reduced.jpg"
            mode = "panorama"
            cropX = 0.1014
            cropY = 0.185
            zoom = 1.0
            haCameraEntity = ""
        },
        [ordered]@{
            name = "Presolana Donico"
            url = "https://www.presolana.family/webcam/presolanadonico.jpg"
            mode = "standard"
            cropX = 0.5
            cropY = 0.5
            zoom = 1.0
            haCameraEntity = ""
        }
    )
}

$Webcams = @()
if ($Existing -and $null -ne $Existing.webcams) {
    foreach ($wc in @($Existing.webcams)) {
        if ($wc -and ($wc.url -or $wc.haCameraEntity)) {
            $WcName = if ($wc.name) { [string]$wc.name } else { "Webcam" }
            $WcUrl = if ($wc.url) { [string]$wc.url } else { "" }
            $WcMode = if ($wc.mode -eq "panorama") { "panorama" } else { "standard" }
            $WcCropX = if ($null -ne $wc.cropX) { [double]$wc.cropX } else { 0.5 }
            $WcCropY = if ($null -ne $wc.cropY) { [double]$wc.cropY } else { 0.5 }
            $WcZoom = if ($null -ne $wc.zoom) { [double]$wc.zoom } else { 1.0 }
            $WcHa = if ($wc.haCameraEntity) { [string]$wc.haCameraEntity } else { "" }
            $Webcams += [ordered]@{
                name = $WcName
                url = $WcUrl
                mode = $WcMode
                cropX = $WcCropX
                cropY = $WcCropY
                zoom = $WcZoom
                haCameraEntity = $WcHa
            }
        }
    }
} else {
    $Webcams = Get-DefaultWebcams
}

# Quick mode when existing config is present
$EditGeneral = $true
if ($Existing) {
    Write-Host "Impostazioni generali attuali: lingua=$DefLang, unita'=$DefUnits, 24h=$DefClock24, aria=$DefAqi, citta'=$(if ($LocAuto) { 'Automatica' } else { $LocName })" -ForegroundColor Gray
    $ChangeGen = (Read-Host "Vuoi modificare lingua, unita' o citta'? [s/N]").Trim()
    if (-not ($ChangeGen -match "^[SsYy]")) {
        $EditGeneral = $false
    }
}

$LangChoice = $DefLang
$UnitsChoice = $DefUnits
$Clock24 = $DefClock24
$AqiChoice = $DefAqi

if ($EditGeneral) {
    $InLang = (Read-Host "Lingua [it/en] (default: $DefLang)").Trim().ToLowerInvariant()
    if ($InLang -eq "it" -or $InLang -eq "en") { $LangChoice = $InLang }

    $InUnits = (Read-Host "Unita' temperatura [celsius/fahrenheit] (default: $DefUnits)").Trim().ToLowerInvariant()
    if ($InUnits -eq "celsius" -or $InUnits -eq "fahrenheit") { $UnitsChoice = $InUnits }

    $DefClockStr = if ($DefClock24) { "S" } else { "N" }
    $Clock24In = (Read-Host "Formato orologio 24h? [S/N] (default: $DefClockStr)").Trim()
    if ($Clock24In -match "^[Nn]") { $Clock24 = $false }
    elseif ($Clock24In -match "^[SsYy]") { $Clock24 = $true }

    $InAqi = (Read-Host "Scala qualita' aria [european/us] (default: $DefAqi)").Trim().ToLowerInvariant()
    if ($InAqi -eq "european" -or $InAqi -eq "us") { $AqiChoice = $InAqi }

    Write-Host ""
    Write-Host "--- Posizione Meteo ---" -ForegroundColor Yellow
    if (-not $LocAuto -and -not [string]::IsNullOrWhiteSpace($LocName)) {
        $CityPrompt = "Citta' [attuale: $LocName] (Invio per mantenere, 'auto' per IP, o scrivi nuova citta')"
    } else {
        $CityPrompt = "Inserisci la tua citta' (lascia vuoto per posizione automatica via IP)"
    }
    $CityQuery = (Read-Host $CityPrompt).Trim()

    if ($CityQuery -eq "auto") {
        $LocAuto = $true
        $LocName = ""
        $LocLat = $null
        $LocLon = $null
    } elseif (-not [string]::IsNullOrWhiteSpace($CityQuery)) {
        try {
            $Encoded = [System.Uri]::EscapeDataString($CityQuery)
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
                $Pick = (Read-Host "Scegli numero [1] (oppure 0 per posizione automatica)").Trim()
                if ([string]::IsNullOrWhiteSpace($Pick)) { $Pick = "1" }
                $PickIdx = [int]$Pick - 1
                if ($Pick -eq "0") {
                    $LocAuto = $true
                    $LocName = ""
                    $LocLat = $null
                    $LocLon = $null
                } elseif ($PickIdx -ge 0 -and $PickIdx -lt $GeoResp.results.Count) {
                    $Chosen = $GeoResp.results[$PickIdx]
                    $LocAuto = $false
                    $LocName = [string]$Chosen.name
                    $LocLat = [double]$Chosen.latitude
                    $LocLon = [double]$Chosen.longitude
                    Write-Host "Selezionata: $LocName ($LocLat, $LocLon)" -ForegroundColor Green
                }
            } else {
                Write-Host "Nessun risultato trovato; mantenuta la posizione precedente."
            }
        } catch {
            Write-Host "Errore di ricerca coordinate ($($_.Exception.Message)); mantenuta la posizione precedente."
        }
    }
}

Write-Host ""
Write-Host "--- Home Assistant (stanze / termostati) ---" -ForegroundColor Yellow

$HasExistingHa = (-not [string]::IsNullOrWhiteSpace($HaUrl)) -or (-not [string]::IsNullOrWhiteSpace($HaToken))
if ($HasExistingHa) {
    $UseHaIn = (Read-Host "Mantieni/modifica Home Assistant? [S/n] (default: S)").Trim()
    $UseHa = -not ($UseHaIn -match "^[Nn]")
} else {
    $UseHaIn = (Read-Host "Vuoi collegare Home Assistant per i sensori interni? [s/N]").Trim()
    $UseHa = ($UseHaIn -match "^[SsYy]")
}

$ConnectedHa = $false
$CamSources = @()

if (-not $UseHa) {
    if ($HasExistingHa) {
        $ClearHa = (Read-Host "Vuoi rimuovere la configurazione Home Assistant salvata? [s/N]").Trim()
        if ($ClearHa -match "^[SsYy]") {
            $HaUrl = ""
            $HaToken = ""
            $Rooms = @()
        }
    }
} else {
    Write-Host "Consigliato per Samsung Tizen 3.0 (2017): usa http:// in rete locale (es. http://192.168.1.50:8123)."
    if (-not [string]::IsNullOrWhiteSpace($HaUrl)) {
        $InUrl = (Read-Host "URL Home Assistant [attuale: $HaUrl] (Invio per mantenere)").Trim().TrimEnd("/")
        if (-not [string]::IsNullOrWhiteSpace($InUrl)) { $HaUrl = $InUrl }
    } else {
        $HaUrl = (Read-Host "URL Home Assistant").Trim().TrimEnd("/")
    }

    if (-not [string]::IsNullOrWhiteSpace($HaToken)) {
        $SecureToken = Read-Host "Long-Lived Access Token [gia' salvato: Invio per mantenerlo, o incolla nuovo token]" -AsSecureString
    } else {
        $SecureToken = Read-Host "Long-Lived Access Token (input nascosto)" -AsSecureString
    }
    $Bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($SecureToken)
    try {
        $NewToken = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($Bstr).Trim()
    } finally {
        [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($Bstr)
    }
    if (-not [string]::IsNullOrWhiteSpace($NewToken)) {
        $HaToken = $NewToken
        Write-Host "Nuovo token acquisito." -ForegroundColor Green
    } elseif (-not [string]::IsNullOrWhiteSpace($HaToken)) {
        Write-Host "Token esistente mantenuto." -ForegroundColor Green
    }

    $TempSources = @()
    $HumSources = @()
    $CamSources = @()
    $ConnectedHa = $false

    if (-not [string]::IsNullOrWhiteSpace($HaUrl) -and -not [string]::IsNullOrWhiteSpace($HaToken)) {
        Write-Host "Connessione a $HaUrl/api/states ..."
        try {
            $Headers = @{ Authorization = "Bearer $HaToken" }
            $States = Invoke-RestMethod -Uri "$HaUrl/api/states" -Headers $Headers -TimeoutSec 10
            $ConnectedHa = $true

            $DegChar = [char]0x00B0
            foreach ($s in $States) {
                $eid = [string]$s.entity_id
                $attrs = $s.attributes
                $fn = if ($attrs -and $attrs.friendly_name) { [string]$attrs.friendly_name } else { $eid }
                $dc = if ($attrs -and $attrs.device_class) { [string]$attrs.device_class } else { "" }
                $uom = if ($attrs -and $attrs.unit_of_measurement) { [string]$attrs.unit_of_measurement } else { "" }

                if ($eid.StartsWith("climate.")) {
                    $ct = if ($attrs -and $null -ne $attrs.current_temperature) { "$($attrs.current_temperature) C" } else { "n/d" }
                    $ch = if ($attrs -and $null -ne $attrs.current_humidity) { " / $($attrs.current_humidity)%" } else { "" }
                    $TempSources += [PSCustomObject]@{
                        entity_id = $eid
                        friendly_name = $fn
                        kind = "Termostato"
                        has_humidity = ($attrs -and $null -ne $attrs.current_humidity)
                        preview = "$ct$ch"
                    }
                } elseif ($eid.StartsWith("camera.")) {
                    $CamSources += [PSCustomObject]@{
                        entity_id = $eid
                        friendly_name = $fn
                        kind = "Camera HA"
                        has_humidity = $false
                        preview = [string]$s.state
                    }
                } elseif ($eid.StartsWith("sensor.")) {
                    $isTemp = ($dc -eq "temperature") -or ($uom -eq "${DegChar}C") -or ($uom -eq "${DegChar}F") -or ($uom -eq "C") -or ($uom -eq "F")
                    $isHum = ($dc -eq "humidity") -or (($uom -eq "%") -and ($eid -match "hum|umid|rh"))

                    if ($isTemp) {
                        $valStr = "$($s.state) C"
                        if ($uom -eq "${DegChar}F" -or $uom -eq "F") { $valStr = "$($s.state) F" }
                        $TempSources += [PSCustomObject]@{
                            entity_id = $eid
                            friendly_name = $fn
                            kind = "Sensore"
                            has_humidity = $false
                            preview = $valStr
                        }
                    }
                    if ($isHum) {
                        $HumSources += [PSCustomObject]@{
                            entity_id = $eid
                            friendly_name = $fn
                            kind = "Umidita"
                            has_humidity = $true
                            preview = "$($s.state)%"
                        }
                    }
                }
            }

            $TempSources = @($TempSources | Sort-Object kind, friendly_name)
            $HumSources = @($HumSources | Sort-Object friendly_name)
            $CamSources = @($CamSources | Sort-Object friendly_name)
            Write-Host ("Connessione riuscita! Trovati {0} temperatura/termostati, {1} umidita', {2} camera." -f $TempSources.Count, $HumSources.Count, $CamSources.Count) -ForegroundColor Green
        } catch {
            Write-Host "Attenzione: impossibile contattare Home Assistant ($($_.Exception.Message))." -ForegroundColor Yellow
            Write-Host "Puoi comunque gestire le stanze inserendo gli entity_id manualmente." -ForegroundColor Yellow
        }

        # Interactive room manager loop
        while ($true) {
            Write-Host ""
            Write-Host "--- Stanze configurate ($($Rooms.Count)) ---" -ForegroundColor Yellow
            if ($Rooms.Count -eq 0) {
                Write-Host "  (Nessuna stanza configurata)" -ForegroundColor Gray
            } else {
                for ($i = 0; $i -lt $Rooms.Count; $i++) {
                    $rm = $Rooms[$i]
                    $humTxt = if (-not [string]::IsNullOrWhiteSpace($rm.humidityEntity)) { "  +  $($rm.humidityEntity)" } else { "" }
                    Write-Host ("  {0}) {1,-18} -> {2}{3}" -f ($i + 1), $rm.name, $rm.entity, $humTxt) -ForegroundColor White
                }
            }

            Write-Host ""
            Write-Host "  [A] Aggiungi stanza (selettore guidato)"
            if ($Rooms.Count -gt 0) {
                Write-Host "  [R] Rimuovi una stanza"
                Write-Host "  [S] Svuota lista stanze"
            }
            Write-Host "  [F] Fine stanze"

            $DefaultAction = if ($Rooms.Count -eq 0) { "A" } else { "F" }
            $Action = (Read-Host "Scelta [default: $DefaultAction]").Trim().ToUpperInvariant()
            if ([string]::IsNullOrWhiteSpace($Action)) { $Action = $DefaultAction }

            if ($Action -eq "F") {
                break
            } elseif ($Action -eq "S" -and $Rooms.Count -gt 0) {
                $Rooms = @()
                Write-Host "Lista stanze svuotata." -ForegroundColor Yellow
                continue
            } elseif ($Action -eq "R" -and $Rooms.Count -gt 0) {
                $RemIn = (Read-Host "Numero della stanza da rimuovere (1-$($Rooms.Count), Invio per annullare)").Trim()
                $RemIdx = 0
                if ([int]::TryParse($RemIn, [ref]$RemIdx) -and $RemIdx -ge 1 -and $RemIdx -le $Rooms.Count) {
                    $RemovedName = $Rooms[$RemIdx - 1].name
                    $NewRooms = @()
                    for ($i = 0; $i -lt $Rooms.Count; $i++) {
                        if ($i -ne ($RemIdx - 1)) { $NewRooms += $Rooms[$i] }
                    }
                    $Rooms = $NewRooms
                    Write-Host "Rimossa: $RemovedName" -ForegroundColor Yellow
                }
                continue
            } elseif ($Action -eq "A") {
                $ChosenTemp = $null
                if ($ConnectedHa -and $TempSources.Count -gt 0) {
                    $ChosenTemp = Select-SensorFromList -Title "Seleziona TEMPERATURA o TERMOSTATO" -Items $TempSources -Optional $false
                    if ($null -eq $ChosenTemp) { continue }
                } else {
                    $ManualEnt = (Read-Host "Entity temperatura o termostato (es. climate.soggiorno o sensor.temp, Invio per annullare)").Trim()
                    if ([string]::IsNullOrWhiteSpace($ManualEnt)) { continue }
                    $ManualKind2 = if ($ManualEnt.StartsWith("climate.")) { "Termostato" } else { "Sensore" }
                    $ChosenTemp = [PSCustomObject]@{
                        entity_id = $ManualEnt
                        friendly_name = $ManualEnt
                        kind = $ManualKind2
                        has_humidity = $false
                    }
                }

                $SuggestedName = Suggest-RoomName -FriendlyName $ChosenTemp.friendly_name -EntityId $ChosenTemp.entity_id
                $InName = (Read-Host "Nome stanza da mostrare sulla TV [$SuggestedName] (Invio per confermare)").Trim()
                $FinalName = if ([string]::IsNullOrWhiteSpace($InName)) { $SuggestedName } else { $InName }

                $FinalHum = ""
                if ($ChosenTemp.has_humidity) {
                    $WantSepHum = (Read-Host "Questo termostato include gia' l'umidita'. Vuoi comunque abbinare un sensore umidita' separato? [s/N]").Trim()
                    $PickHum = ($WantSepHum -match "^[SsYy]")
                } else {
                    $PickHum = $true
                }

                if ($PickHum) {
                    if ($ConnectedHa -and $HumSources.Count -gt 0) {
                        $ChosenHum = Select-SensorFromList -Title "Seleziona UMIDITA' opzionale per '$FinalName'" -Items $HumSources -Optional $true -MatchHint $FinalName
                        if ($null -ne $ChosenHum) { $FinalHum = [string]$ChosenHum.entity_id }
                    } else {
                        $FinalHum = (Read-Host "Entity umidita' separata (opzionale, Invio per saltare)").Trim()
                    }
                }

                $Rooms += [ordered]@{
                    name = $FinalName
                    entity = [string]$ChosenTemp.entity_id
                    humidityEntity = $FinalHum
                }
                Write-Host "Stanza aggiunta: $FinalName ($($ChosenTemp.entity_id))" -ForegroundColor Green
            }
        }
    }
}

Write-Host ""
Write-Host "--- Webcam sfogliabili (frecce Destra/Sinistra) ---" -ForegroundColor Yellow
if ($Webcams.Count -eq 0) {
    Write-Host "  (Nessuna webcam configurata)" -ForegroundColor Gray
} else {
    for ($i = 0; $i -lt $Webcams.Count; $i++) {
        $wc = $Webcams[$i]
        $proxyTxt = if (-not [string]::IsNullOrWhiteSpace($wc.haCameraEntity)) { "  [HA: $($wc.haCameraEntity)]" } else { "" }
        Write-Host ("  {0}) {1} ({2}){3}" -f ($i + 1), $wc.name, $wc.mode, $proxyTxt) -ForegroundColor White
    }
}

$EditCamsIn = (Read-Host "Vuoi modificare le webcam? [s/N]").Trim()
if ($EditCamsIn -match "^[SsYy]") {
    while ($true) {
        Write-Host ""
        Write-Host "--- Gestione Webcam ($($Webcams.Count)) ---" -ForegroundColor Yellow
        for ($i = 0; $i -lt $Webcams.Count; $i++) {
            $wc = $Webcams[$i]
            $srcTxt = if (-not [string]::IsNullOrWhiteSpace($wc.haCameraEntity)) { "HA: $($wc.haCameraEntity)" } else { $wc.url }
            Write-Host ("  {0}) {1,-28} [{2}]  {3}" -f ($i + 1), $wc.name, $wc.mode, $srcTxt) -ForegroundColor White
        }
        Write-Host ""
        Write-Host "  [A] Aggiungi webcam"
        if ($Webcams.Count -gt 0) {
            Write-Host "  [C] Abbina/rimuovi proxy camera.* Home Assistant su una webcam"
            Write-Host "  [R] Rimuovi una webcam"
        }
        Write-Host "  [D] Ripristina predefinite (Monte Pora + Presolana Donico)"
        Write-Host "  [F] Fine e salva"

        $CamAct = (Read-Host "Scelta [default: F]").Trim().ToUpperInvariant()
        if ([string]::IsNullOrWhiteSpace($CamAct) -or $CamAct -eq "F") {
            break
        } elseif ($CamAct -eq "D") {
            $Webcams = Get-DefaultWebcams
            Write-Host "Ripristinate webcam predefinite." -ForegroundColor Green
        } elseif ($CamAct -eq "R" -and $Webcams.Count -gt 0) {
            $RemIn = (Read-Host "Numero webcam da rimuovere (1-$($Webcams.Count))").Trim()
            $RemIdx = 0
            if ([int]::TryParse($RemIn, [ref]$RemIdx) -and $RemIdx -ge 1 -and $RemIdx -le $Webcams.Count) {
                $NewCams = @()
                for ($i = 0; $i -lt $Webcams.Count; $i++) {
                    if ($i -ne ($RemIdx - 1)) { $NewCams += $Webcams[$i] }
                }
                $Webcams = $NewCams
            }
        } elseif ($CamAct -eq "C" -and $Webcams.Count -gt 0) {
            $PickIn = (Read-Host "Numero webcam a cui abbinare proxy camera.* HA (1-$($Webcams.Count))").Trim()
            $PickIdx = 0
            if ([int]::TryParse($PickIn, [ref]$PickIdx) -and $PickIdx -ge 1 -and $PickIdx -le $Webcams.Count) {
                $TargetCam = $Webcams[$PickIdx - 1]
                $ChosenHaCam = ""
                if ($ConnectedHa -and $CamSources.Count -gt 0) {
                    $SelCam = Select-SensorFromList -Title "Seleziona camera.* HA per '$($TargetCam.name)'" -Items $CamSources -Optional $true -MatchHint $TargetCam.name
                    if ($null -ne $SelCam) { $ChosenHaCam = [string]$SelCam.entity_id }
                } else {
                    $ChosenHaCam = (Read-Host "Entity camera.* HA (es. camera.monte_pora, Invio per rimuovere proxy)").Trim()
                }
                $TargetCam.haCameraEntity = $ChosenHaCam
                Write-Host "Aggiornato proxy HA per '$($TargetCam.name)'." -ForegroundColor Green
            }
        } elseif ($CamAct -eq "A") {
            $NewName = (Read-Host "Nome webcam (es. Passo Presolana, Invio per annullare)").Trim()
            if ([string]::IsNullOrWhiteSpace($NewName)) { continue }
            $NewUrl = (Read-Host "URL immagine JPG (lascia vuoto se usi solo camera.* HA)").Trim()
            $ModeIn = (Read-Host "Tipo [standard/panorama] (default: standard)").Trim().ToLowerInvariant()
            $NewMode = if ($ModeIn -eq "panorama") { "panorama" } else { "standard" }
            $NewCropX = 0.5
            $NewCropY = 0.5
            $NewZoom = 1.0
            if ($NewMode -eq "panorama") {
                $CxIn = (Read-Host "Posizione orizzontale cropX 0.0-1.0 (default: 0.10)").Trim().Replace(",", ".")
                $TmpD = 0.0
                if ([double]::TryParse($CxIn, [System.Globalization.NumberStyles]::Float, [System.Globalization.CultureInfo]::InvariantCulture, [ref]$TmpD)) {
                    $NewCropX = $TmpD
                } else {
                    $NewCropX = 0.1
                }
            }
            $NewHaCam = ""
            if ($ConnectedHa -and $CamSources.Count -gt 0) {
                $SelCam = Select-SensorFromList -Title "Abbina proxy camera.* HA opzionale per '$NewName'" -Items $CamSources -Optional $true -MatchHint $NewName
                if ($null -ne $SelCam) { $NewHaCam = [string]$SelCam.entity_id }
            }
            if ([string]::IsNullOrWhiteSpace($NewUrl) -and [string]::IsNullOrWhiteSpace($NewHaCam)) {
                Write-Host "Devi specificare almeno un URL o una camera HA." -ForegroundColor Yellow
                continue
            }
            $Webcams += [ordered]@{
                name = $NewName
                url = $NewUrl
                mode = $NewMode
                cropX = $NewCropX
                cropY = $NewCropY
                zoom = $NewZoom
                haCameraEntity = $NewHaCam
            }
            Write-Host "Webcam aggiunta: $NewName" -ForegroundColor Green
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
    weatherHttpFallback = $DefHttpFallback
    weatherApiBase = $DefWeatherBase
    homeAssistant = [ordered]@{
        url = $HaUrl
        token = $HaToken
        rooms = @($Rooms)
    }
    webcams = @($Webcams)
}

$Json = $ConfigObj | ConvertTo-Json -Depth 5
$Content = "/* Generated locally by scripts/configure.ps1 - DO NOT COMMIT THIS FILE. */`nwindow.WEATHERCLOCK_LOCAL_CONFIG = $Json;`n"
$Utf8NoBom = New-Object System.Text.UTF8Encoding $false
[System.IO.File]::WriteAllText($OutFile, $Content, $Utf8NoBom)

Write-Host ""
Write-Host "Configurazione salvata in: $OutFile (ignorato da git)." -ForegroundColor Green

$BuildNow = (Read-Host "Vuoi generare subito il pacchetto .wgt aggiornato? [S/n]").Trim()
if (-not ($BuildNow -match "^[Nn]")) {
    & $BuildScript
} else {
    Write-Host "Quando vuoi impacchettare il .wgt esegui: powershell -ExecutionPolicy Bypass -File .\scripts\build-wgt.ps1"
}
