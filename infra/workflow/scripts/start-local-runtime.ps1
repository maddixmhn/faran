$ErrorActionPreference = 'Stop'

$workflowDir = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$repoDir = [IO.Path]::GetFullPath((Join-Path $workflowDir '..\..'))
$logDir = Join-Path $workflowDir 'data\launcher-logs'
$logFile = Join-Path $logDir 'startup.log'
$dockerExe = 'C:\Program Files\Docker\Docker\Docker Desktop.exe'

New-Item -ItemType Directory -Force -Path $logDir | Out-Null
function Write-RunLog([string]$Message) {
  Add-Content -LiteralPath $logFile -Value "$(Get-Date -Format o) $Message"
}

Write-RunLog 'Starting local workflow runtime check.'

if (-not (Get-Process -Name 'Docker Desktop' -ErrorAction SilentlyContinue)) {
  if (-not (Test-Path -LiteralPath $dockerExe)) { throw 'Docker Desktop executable was not found.' }
  Start-Process -FilePath $dockerExe -WindowStyle Hidden | Out-Null
  Write-RunLog 'Started Docker Desktop.'
}

$dockerReady = $false
for ($attempt = 0; $attempt -lt 36; $attempt++) {
  & docker info *> $null
  if ($LASTEXITCODE -eq 0) { $dockerReady = $true; break }
  Start-Sleep -Seconds 5
}
if (-not $dockerReady) { throw 'Docker Engine did not become ready within 180 seconds.' }

Push-Location $workflowDir
try {
  & docker compose --env-file .env -f compose.yaml -f compose.local.yaml up -d n8n n8n-db
  if ($LASTEXITCODE -ne 0) { throw 'Could not start the local n8n/PostgreSQL services.' }
} finally {
  Pop-Location
}
Write-RunLog 'Ensured n8n and PostgreSQL containers are running.'

$campus = Join-Path $repoDir 'campus\campus.ps1'
& $campus serve | Out-Null
Write-RunLog 'The campus is running on http://127.0.0.1:4600. No schedule was activated.'
