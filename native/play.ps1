# Watches for games being opened and closed. Reads a list of game folders and only ever reports a game's number.
param([int]$ParentPid, [string]$List, [int]$Every = 6)
$env:SystemRoot = [IO.Path]::GetDirectoryName([Environment]::SystemDirectory); $env:ProgramFiles = [Environment]::GetFolderPath('ProgramFiles'); $env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
$ErrorActionPreference = 'Stop'
$skip = 'unins|setup|install|redist|crash|report|helper|launcher|updater|bootstrap|webhelper|overlay|easyanticheat|eac|battleye|beservice|benchmark|config|editor|server|cefprocess|subprocess|dotnet|vc_?red|dxsetup|gamelaunch'
$games = @([IO.File]::ReadAllText($List) | ConvertFrom-Json | ForEach-Object { $_ })
$names = @{}
foreach ($g in $games) {
  # A game added by hand is watched as one file, never as a whole folder.
  if ($g.dir -match '\.exe$') { continue }
  $g.dir = $g.dir.Replace('/', '\').TrimEnd('\') + '\'
  # Some protected games hide their folder from other programs, so their file names are a second way to spot them.
  try { Get-ChildItem -LiteralPath $g.dir -Filter '*.exe' -Recurse -Depth 4 -ErrorAction SilentlyContinue | Select-Object -First 60 | Where-Object { $_.BaseName -notmatch $skip } | ForEach-Object { $k = $_.BaseName.ToLower(); if ($names.ContainsKey($k) -and $names[$k] -ne $g.n) { $names[$k] = -1 } else { $names[$k] = $g.n } } } catch { }
}
$last = -1; $lastPid = 0; [Console]::Out.WriteLine('ready')
while ($true) {
  if (-not (Get-Process -Id $ParentPid -ErrorAction SilentlyContinue)) { break }
  $now = -1; $size = 0; $id = 0
  foreach ($p in Get-Process) {
    if ($p.Id -le 4 -or $p.ProcessName -match $skip) { continue }
    $hit = -1; $path = $null; try { $path = $p.Path } catch { }
    if ($path) { foreach ($g in $games) { if ($path.StartsWith($g.dir, [StringComparison]::OrdinalIgnoreCase) -and ($path.Length -eq $g.dir.Length -or $g.dir.EndsWith('\'))) { $hit = $g.n; break } } }
    else { $k = $p.ProcessName.ToLower(); if ($names.ContainsKey($k)) { $hit = $names[$k] } }
    if ($hit -ge 0 -and $p.WorkingSet64 -gt $size) { $now = $hit; $size = $p.WorkingSet64; $id = $p.Id }
  }
  if ($now -ne $last) { [Console]::Out.WriteLine("game $now $id"); $last = $now; $lastPid = $id }
  elseif ($now -ge 0 -and $id -ne $lastPid) { [Console]::Out.WriteLine("pid $id"); $lastPid = $id }
  Start-Sleep -Seconds $Every
}
