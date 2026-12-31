# FaranLMS and X-RAY in one step: fetches Node.js and the university, then start.mjs asks, starts, repairs and connects.
#   powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://faranlms.vercel.app/install.ps1 | iex"
# With a choice: & ([scriptblock]::Create((irm https://faranlms.vercel.app/install.ps1))) --docker     (or --github, --local, --stop)
# Everything stays in %USERPROFILE%\FaranLMS. No administrator is needed. "Bypass" counts for this one window only.
$choice = @($args)
& {
  $ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $root = if ($env:FARAN_HOME) { $env:FARAN_HOME } else { Join-Path $env:USERPROFILE 'FaranLMS' }
  $branch = if ($env:FARAN_BRANCH) { $env:FARAN_BRANCH } else { 'master' }
  $app = Join-Path $root 'app'; $tools = Join-Path $root 'tools'; $version = 'v26.15.1'; $env:FARAN_HOME = $root
  [IO.Directory]::CreateDirectory($tools) | Out-Null
  $arch = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64' -or $env:PROCESSOR_ARCHITEW6432 -eq 'ARM64') { 'arm64' } else { 'x64' }
  function Say($text) { $line = "$([DateTime]::Now.ToString('HH:mm:ss'))  $text"; Write-Host $line; [IO.File]::AppendAllText((Join-Path $root 'install.log'), "$line`r`n") }
  function Again($what, [scriptblock]$do) {
    for ($n = 1; ; $n++) {
      try { & $do; return } catch { Say "$what : $($_.Exception.Message)"; if ($n -ge 4) { throw "$what did not work. The log is $root\install.log" }; Say "Trying again ($n of 3)"; [Threading.Thread]::Sleep(3000 * $n) }
    }
  }
  function Get-File($url, $to) { (New-Object Net.WebClient).DownloadFile($url, $to) }
  function New-Temp { $d = Join-Path ([IO.Path]::GetTempPath()) ('fl' + [guid]::NewGuid().ToString('N').Substring(0, 8)); [IO.Directory]::CreateDirectory($d) | Out-Null; $d }
  function Find-Node {
    $c = Get-Command node -ErrorAction SilentlyContinue
    if ($c) { try { if ([int]((& $c.Source -v) -replace '^v(\d+).*', '$1') -ge 22) { return $c.Source } } catch { } }
    $own = Join-Path $tools 'node\node.exe'; if (Test-Path $own) { return $own }
  }
  $node = Find-Node
  if (-not $node) {
    Say 'Fetching Node.js'
    Again 'Node.js' {
      $t = New-Temp; $name = "node-$version-win-$arch"; Get-File "https://nodejs.org/dist/$version/$name.zip" "$t\n.zip"; Get-File "https://nodejs.org/dist/$version/SHASUMS256.txt" "$t\s.txt"
      $want = [regex]::Match([IO.File]::ReadAllText("$t\s.txt"), '([0-9a-f]{64})\s+' + [regex]::Escape("$name.zip")).Groups[1].Value
      $file = [IO.File]::OpenRead("$t\n.zip"); try { $is = [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($file)).Replace('-', '').ToLower() } finally { $file.Close() }
      if (-not $want -or $is -ne $want) { throw 'The file is damaged' }
      if (Test-Path "$tools\node") { Remove-Item "$tools\node" -Recurse -Force }
      [IO.Compression.ZipFile]::ExtractToDirectory("$t\n.zip", "$t\x"); Move-Item "$t\x\$name" "$tools\node"
    }
    $node = Find-Node
  }
  if ($choice -notcontains '--stop') {
    if (Test-Path "$app\start.mjs") { try { & $node "$app\start.mjs" --stop | Out-Null } catch { } }
    Say 'Fetching the university'
    try {
      Again 'University' {
        $t = New-Temp; Get-File "https://codeload.github.com/maddixmhn/faranlms/zip/refs/heads/$branch" "$t\a.zip"; [IO.Compression.ZipFile]::ExtractToDirectory("$t\a.zip", "$t\x")
        $new = [IO.Directory]::GetDirectories("$t\x")[0]; if (-not (Test-Path "$new\start.mjs")) { throw 'The package is not complete' }
        if (Test-Path "$app\campus\data") { Copy-Item "$app\campus\data" "$new\campus\data" -Recurse -Force }
        if (Test-Path "$app.old") { Remove-Item "$app.old" -Recurse -Force }; if (Test-Path $app) { Move-Item $app "$app.old" }
        Move-Item $new $app
      }
    } catch { if (-not (Test-Path "$app\start.mjs")) { throw }; Say 'No new version reachable, using the one here' }
  }
  $ErrorActionPreference = 'Continue'; & $node "$app\start.mjs" @choice
}
