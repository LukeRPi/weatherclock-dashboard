# Package (and optionally sign & install) the Samsung Tizen 3.0 .wgt app - Windows PowerShell
#
# Usage:
#   .\scripts\build-wgt.ps1
#   .\scripts\build-wgt.ps1 -SignProfile MyProfile
#   .\scripts\build-wgt.ps1 -SignProfile MyProfile -TvIp 192.168.1.50

param(
    [string]$SignProfile = "",
    [string]$TvIp = ""
)

$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$TizenSrc = Join-Path $RootDir "tizen"
$OutDir = Join-Path $RootDir "out-tizen"
$StageDir = Join-Path $OutDir "stage"
$WgtName = "WeatherClockDashboard.wgt"
$OutWgt = Join-Path $OutDir $WgtName

if (Test-Path $StageDir) { Remove-Item -Recurse -Force $StageDir }
New-Item -ItemType Directory -Force -Path (Join-Path $StageDir "assets\fonts") | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $StageDir "css") | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $StageDir "js") | Out-Null

Copy-Item (Join-Path $TizenSrc "config.xml") $StageDir
Copy-Item (Join-Path $TizenSrc "index.html") $StageDir
Copy-Item (Join-Path $TizenSrc "icon.png") $StageDir
Copy-Item (Join-Path $TizenSrc "css\style.css") (Join-Path $StageDir "css")
Copy-Item (Join-Path $TizenSrc "js\*.js") (Join-Path $StageDir "js")
Copy-Item (Join-Path $TizenSrc "assets\fonts\*") (Join-Path $StageDir "assets\fonts")

$LocalCfg = Join-Path $TizenSrc "config.local.js"
if (Test-Path $LocalCfg) {
    Copy-Item $LocalCfg (Join-Path $StageDir "config.local.js")
    Write-Host "[build-wgt] Incluso config.local.js nel pacchetto." -ForegroundColor Green
} else {
    Write-Host "[build-wgt] Nessun config.local.js trovato: l'app partira' con le impostazioni predefinite."
}

if (Test-Path $OutWgt) { Remove-Item -Force $OutWgt }

if ($SignProfile) {
    if (-not (Get-Command tizen -ErrorAction SilentlyContinue)) {
        throw "Comando 'tizen' non trovato nel PATH. Installa Tizen Studio CLI o usa Apps2Samsung / Docker."
    }
    Write-Host "[build-wgt] Firma pacchetto con profilo '$SignProfile'..."
    & tizen package -t wgt -s $SignProfile -o $OutDir -- $StageDir
    $Built = Get-ChildItem -Path $OutDir -Filter "*.wgt" | Select-Object -First 1
    if ($Built -and $Built.FullName -ne $OutWgt) {
        Move-Item -Force $Built.FullName $OutWgt
    }
    Write-Host "[build-wgt] Pacchetto firmato creato: $OutWgt" -ForegroundColor Green
} else {
    Write-Host "[build-wgt] Creazione archivio .wgt non firmato (percorsi POSIX '/' per Tizen)..."
    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $StageFull = (Resolve-Path $StageDir).Path
    $Zip = [System.IO.Compression.ZipFile]::Open($OutWgt, [System.IO.Compression.ZipArchiveMode]::Create)
    $Count = 0
    try {
        $Files = Get-ChildItem -Path $StageFull -Recurse -File | Sort-Object FullName
        foreach ($File in $Files) {
            $Rel = $File.FullName.Substring($StageFull.Length).TrimStart('\', '/').Replace('\', '/')
            [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
                $Zip,
                $File.FullName,
                $Rel,
                [System.IO.Compression.CompressionLevel]::Optimal
            ) | Out-Null
            $Count++
        }
    } finally {
        $Zip.Dispose()
    }
    $Size = (Get-Item $OutWgt).Length
    Write-Host "[build-wgt] Creato: $OutWgt ($Size bytes, $Count file)" -ForegroundColor Green
}

if ($TvIp) {
    if (-not (Get-Command sdb -ErrorAction SilentlyContinue) -or -not (Get-Command tizen -ErrorAction SilentlyContinue)) {
        throw "'sdb' e 'tizen' sono necessari per -TvIp."
    }
    Write-Host "[build-wgt] Connessione SDB a ${TvIp}:26101..."
    & sdb connect "${TvIp}:26101"
    Write-Host "[build-wgt] Installazione su TV..."
    & tizen install -n $WgtName -t "${TvIp}:26101" -- $OutDir
    Write-Host "[build-wgt] Installazione completata!" -ForegroundColor Green
}
