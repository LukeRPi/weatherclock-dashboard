# Connects the app on your TV to Home Assistant. Windows PowerShell.
#
#   powershell -ExecutionPolicy Bypass -File scripts\set-home.ps1 -Tv 192.168.1.50:5555 -Ha http://homeassistant.local:8123
#
# It asks for the token itself (hidden while you paste), sends it to the TV over ADB, and saves it nowhere on this PC.
# Then it lists the entities you can put on screen. Never paste the token into a chat or a file.
param(
    [Parameter(Mandatory = $true)][string]$Tv,
    [Parameter(Mandatory = $true)][string]$Ha,
    [string]$Adb = 'adb'
)
$app = 'tv.weatherclock.dashboard'
$Ha = $Ha.TrimEnd('/')
if ($Ha -notmatch '^https?://[A-Za-z0-9.:-]+$') { Write-Host 'The -Ha address should look like http://homeassistant.local:8123'; exit 1 }

$secure = Read-Host 'Paste the Home Assistant token, then press Enter (it stays hidden)' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
$token = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr).Trim()
[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
if ($token -notmatch '^[A-Za-z0-9._-]{20,}$') { Write-Host 'That does not look like a Home Assistant token. Nothing was changed.'; exit 1 }

$states = $null
try {
    $states = Invoke-RestMethod -Uri "$Ha/api/states" -Headers @{ Authorization = "Bearer $token" } -TimeoutSec 15
    Write-Host 'Home Assistant accepts the token.'
} catch {
    if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 401) {
        Write-Host 'Home Assistant refused the token. Make a new one and try again. Nothing was changed.'; exit 1
    }
    Write-Host "Could not check the token from this PC ($($_.Exception.Message)). Sending it to the TV anyway."
}

& $Adb connect $Tv | Out-Null
$out = (& $Adb -s $Tv shell "am broadcast -n $app/.HomeConfigReceiver -a $app.SET_HOME --es url $Ha --es token $token") -join "`n"
$token = $null
if ($out -notmatch 'data="saved') { Write-Host "The TV did not take it:`n$out"; exit 1 }
Write-Host 'Done: the TV has the address and the token.'

if ($states) {
    Write-Host "`nYour entities. Pick from these for the next step:"
    foreach ($s in $states | Sort-Object entity_id) {
        $id = $s.entity_id; $class = $s.attributes.device_class; $use = $null
        if ($id -like 'climate.*' -or ($id -like 'sensor.*' -and $class -eq 'temperature')) { $use = 'room' }
        elseif ($id -like 'sensor.*' -and $class -eq 'humidity') { $use = 'humidity' }
        elseif ($id -like 'calendar.*') { $use = 'calendar' }
        elseif ($id -like 'camera.*') { $use = 'camera' }
        elseif ($class -eq 'doorbell' -or $id -match '^(event|binary_sensor)\..*(doorbell|chime|ring)') { $use = 'chime' }
        if ($use) { '{0,-9} {1}' -f $use, $id }
    }
}
