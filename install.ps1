# FaranLMS in one step: gets the university, starts it, opens a safe address and connects X-RAY.
#   powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://faranlms.vercel.app/install.ps1 | iex"
# With a choice:  & ([scriptblock]::Create((irm https://faranlms.vercel.app/install.ps1))) -Always
# Everything stays in %USERPROFILE%\FaranLMS. No administrator is needed. "Bypass" counts for this one window only.
param([switch]$Local, [switch]$Always, [switch]$Stop)
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$root = if ($env:FARAN_HOME) { $env:FARAN_HOME } else { Join-Path $env:USERPROFILE 'FaranLMS' }
$branch = if ($env:FARAN_BRANCH) { $env:FARAN_BRANCH } else { 'master' }
$once = $env:FARAN_ONCE -eq '1'
$app = Join-Path $root 'app'; $tools = Join-Path $root 'tools'; $log = Join-Path $root 'install.log'
$port = 4600; $xray = 'https://x-ray-eval.vercel.app/room/room.html'; $nodeVersion = 'v24.12.0'
$startup = Join-Path ([Environment]::GetFolderPath('Startup')) 'FaranLMS.cmd'
New-Item -ItemType Directory -Force $root, $tools | Out-Null
$arch = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64' -or $env:PROCESSOR_ARCHITEW6432 -eq 'ARM64') { 'arm64' } else { 'x64' }

function Say($text) { $line = '{0:HH:mm:ss}  {1}' -f (Get-Date), $text; Write-Host $line; Add-Content -Path $log -Value $line }
function Again($what, [scriptblock]$do) {
  for ($n = 1; ; $n++) {
    try { return (& $do) } catch {
      Say "$what : $($_.Exception.Message)"
      if ($n -ge 4) { throw "$what did not work after 4 tries. The log is $log" }
      Say "Trying again ($n of 3)"; Start-Sleep -Seconds (3 * $n)
    }
  }
}
function Get-File($url, $to) { Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $to -TimeoutSec 300 }
function New-Temp { $d = Join-Path ([IO.Path]::GetTempPath()) ('faran-' + [guid]::NewGuid().ToString('N')); New-Item -ItemType Directory $d | Out-Null; $d }
function Stop-Kept($name) {
  $file = Join-Path $root "$name.pid"; if (-not (Test-Path $file)) { return }
  $p = Get-Process -Id ([int](Get-Content $file)) -ErrorAction SilentlyContinue
  if ($p -and $p.ProcessName -in 'node', 'cloudflared') { Stop-Process -Id $p.Id -Force; $p.WaitForExit(5000) | Out-Null }
  Remove-Item $file -Force
}
function Start-Kept($name, $exe, $arguments, $folder) {
  $p = Start-Process -FilePath $exe -ArgumentList $arguments -WorkingDirectory $folder -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $root "$name.out.log") -RedirectStandardError (Join-Path $root "$name.log")
  Set-Content (Join-Path $root "$name.pid") $p.Id
}
function Test-Campus($address) { try { (Invoke-RestMethod "$address/api/health" -TimeoutSec 6).name -eq 'faran-campus' } catch { $false } }

function Find-Node {
  $c = Get-Command node -ErrorAction SilentlyContinue
  if ($c) { try { if ([int](& $c.Source -p 'process.versions.node.split(''.'')[0]') -ge 20) { return $c.Source } } catch { } }
  $own = Join-Path $tools 'node\node.exe'; if (Test-Path $own) { return $own }
}
function Install-Node {
  $t = New-Temp; $name = "node-$nodeVersion-win-$arch"
  Get-File "https://nodejs.org/dist/$nodeVersion/$name.zip" "$t\node.zip"; Get-File "https://nodejs.org/dist/$nodeVersion/SHASUMS256.txt" "$t\sums.txt"
  $want = ((Get-Content "$t\sums.txt") | Where-Object { $_ -match [regex]::Escape("$name.zip") + '$' }) -split '\s+' | Select-Object -First 1
  if ((Get-FileHash "$t\node.zip" -Algorithm SHA256).Hash -ne $want) { throw 'The Node.js file is damaged' }
  Expand-Archive "$t\node.zip" $t -Force; $to = Join-Path $tools 'node'; if (Test-Path $to) { Remove-Item $to -Recurse -Force }
  Move-Item "$t\$name" $to
}
function Install-App {
  $t = New-Temp; Get-File "https://codeload.github.com/maddixmhn/faranlms/zip/refs/heads/$branch" "$t\app.zip"; Expand-Archive "$t\app.zip" "$t\new" -Force
  $new = (Get-ChildItem "$t\new" -Directory | Select-Object -First 1).FullName
  if (-not (Test-Path "$new\campus\server.mjs")) { throw 'The package is not complete' }
  if (Test-Path "$app\campus\data") { Copy-Item "$app\campus\data" "$new\campus\data" -Recurse -Force }
  if (Test-Path "$app.old") { Remove-Item "$app.old" -Recurse -Force }
  if (Test-Path $app) { Move-Item $app "$app.old" }
  Move-Item $new $app
}
function Start-Campus {
  if (Test-Campus "http://127.0.0.1:$port") { return }
  Stop-Kept campus; Start-Kept campus $script:node '"campus/server.mjs"' $app
  for ($i = 0; $i -lt 30; $i++) { if (Test-Campus "http://127.0.0.1:$port") { return }; Start-Sleep 1 }
  $why = Get-Content (Join-Path $root 'campus.log') -Raw -ErrorAction SilentlyContinue
  if ($why -match 'EADDRINUSE') { throw "Another program uses port $port. Close it and start again." }
  throw "The university did not start. $why"
}
function Open-Tunnel {
  Stop-Kept tunnel; Start-Kept tunnel $script:cloudflared "tunnel --no-autoupdate --url http://127.0.0.1:$port" $root; $found = $null
  for ($i = 0; $i -lt 40 -and -not $found; $i++) {
    Start-Sleep 1; $text = Get-Content (Join-Path $root 'tunnel.log') -Raw -ErrorAction SilentlyContinue
    if ($text -match 'https://[a-z0-9-]+\.trycloudflare\.com') { $found = $Matches[0] }
  }
  if (-not $found) { throw 'No public address was given' }
  for ($i = 0; $i -lt 30; $i++) { if (Test-Campus $found) { $script:address = $found; return }; Start-Sleep 2 }
  throw 'The public address does not answer'
}
function Connect-XRay {
  $key = (Get-Content "$app\campus\data\keys.json" -Raw | ConvertFrom-Json).monitor
  # The part after # never leaves the browser. The monitor key can only read.
  $link = "$xray#connect=$($script:address)&key=$key"; Set-Content (Join-Path $root 'xray-link.txt') $link
  if (-not $once) { Start-Process $link }; Say "X-RAY is connected. The link is in $root\xray-link.txt"
}

if ($Stop) { if (Test-Path $startup) { Remove-Item $startup }; Stop-Kept tunnel; Stop-Kept campus; Say "Stopped. Your data is still in $root"; return }
$script:address = "http://127.0.0.1:$port"
Say '1/5 Node.js'; $script:node = Find-Node; if (-not $script:node) { Again 'Node.js' { Install-Node }; $script:node = Find-Node }
Say '2/5 University'; Stop-Kept tunnel; Stop-Kept campus
try { Again 'University' { Install-App } } catch { if (-not (Test-Path "$app\campus\server.mjs")) { throw }; Say 'No new version reachable, using the one here' }
Say '3/5 Start'; Start-Campus
if (-not $Local) {
  Say '4/5 Safe address'; $c = Get-Command cloudflared -ErrorAction SilentlyContinue; $script:cloudflared = if ($c) { $c.Source } else { Join-Path $tools 'cloudflared.exe' }
  # Cloudflare has no build of its own for Windows on ARM; Windows runs the 64-bit one.
  if (-not (Test-Path $script:cloudflared)) { Again 'Tunnel program' { $t = New-Temp; Get-File 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe' "$t\c.exe"; Move-Item "$t\c.exe" $script:cloudflared } }
  Again 'Safe address' { Open-Tunnel }; Say '5/5 X-RAY'; Connect-XRay
} else { Say "Ready: $($script:address)"; if (-not $once) { Start-Process $script:address } }
if ($Always) {
  $choice = if ($Local) { ' -Local' } else { '' }
  Set-Content $startup "@start `"FaranLMS`" /min powershell -NoProfile -ExecutionPolicy Bypass -File `"$app\install.ps1`"$choice" -Encoding ASCII; Say 'Starts by itself after each sign-in'
}
if ($once) { return }
Say 'Watching. Leave this window open; Ctrl+C stops everything.'
$bad = 0
try {
  while ($true) {
    Start-Sleep 15
    try {
      if (-not (Test-Campus "http://127.0.0.1:$port")) { Say 'The university stopped, starting it again'; Start-Campus }
      if (-not $Local) {
        if (Test-Campus $script:address) { $bad = 0 } else { $bad++ }
        if ($bad -ge 3) { Say 'The address is gone, opening a new one'; Open-Tunnel; Connect-XRay; $bad = 0 }
      }
    } catch { Say $_.Exception.Message; Start-Sleep 30 }
  }
} finally { Stop-Kept tunnel; Stop-Kept campus }
