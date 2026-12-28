# .\campus\campus.ps1 start | serve | tunnel | tailscale | keys | stop
param([ValidateSet('start','serve','tunnel','tailscale','keys','stop')][string]$Do = 'start')
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot; $data = Join-Path $here 'data'; $pidFile = Join-Path $data 'campus.pid'; $url = 'http://127.0.0.1:4600'
function Need($name, $hint) { if (-not (Get-Command $name -ErrorAction SilentlyContinue)) { throw "$name is not installed. $hint" } }
function Test-Up { try { (Invoke-RestMethod "$url/api/health" -TimeoutSec 2).name -eq 'faran-campus' } catch { $false } }
function Start-Campus {
  if (Test-Up) { return }
  Need node 'Get it from https://nodejs.org (version 20 or newer).'
  New-Item -ItemType Directory -Force $data | Out-Null
  $p = Start-Process node -ArgumentList "`"$(Join-Path $here 'server.mjs')`"" -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $data 'out.log') -RedirectStandardError (Join-Path $data 'error.log')
  $p.Id | Set-Content $pidFile
  for ($i = 0; $i -lt 20 -and -not (Test-Up); $i++) { Start-Sleep -Milliseconds 500 }
  if (-not (Test-Up)) { throw "The campus did not start. See $(Join-Path $data 'error.log')" }
}
switch ($Do) {
  'start'     { Start-Campus; Start-Process $url; "Campus: $url" }
  'serve'     { Start-Campus; "Campus: $url" }
  'tunnel'    { Need cloudflared 'winget install Cloudflare.cloudflared'; Start-Campus; 'Give Sievert the https address below and the monitor key. Ctrl+C closes the tunnel.'; cloudflared tunnel --url $url }
  'tailscale' { Need tailscale 'https://tailscale.com/download'; Start-Campus; tailscale serve --bg 4600; tailscale serve status }
  'keys'      { Start-Campus; $k = Get-Content (Join-Path $data 'keys.json') -Raw | ConvertFrom-Json; "admin   (yours, never share): $($k.admin)"; "monitor (for the evaluator):  $($k.monitor)" }
  'stop'      { if (Test-Path $pidFile) { $p = Get-Process -Id (Get-Content $pidFile) -ErrorAction SilentlyContinue; if ($p -and $p.ProcessName -eq 'node') { Stop-Process $p }; Remove-Item $pidFile }; 'Stopped.' }
}
