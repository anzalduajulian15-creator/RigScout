# Lists installed games from every store except Steam (Steam's own files are read by the app).
$env:SystemRoot = [IO.Path]::GetDirectoryName([Environment]::SystemDirectory); $env:ProgramFiles = [Environment]::GetFolderPath('ProgramFiles'); $env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$games = New-Object Collections.ArrayList; $errors = New-Object Collections.ArrayList; $stores = New-Object Collections.ArrayList
function Add-Game($store, $id, $name, $dir, $exe, $key) { if ($id -and $name) { [void]$games.Add([ordered]@{ store = $store; id = [string]$id; name = [string]$name; dir = [string]$dir; exe = [string]$exe; key = [string]$key }) } }
function Try-Store($name, [scriptblock]$do) { try { & $do } catch { [void]$errors.Add("${name}: $($_.Exception.Message)") } }
function Keys($path) { if (Test-Path -LiteralPath $path) { Get-ChildItem -LiteralPath $path -ErrorAction SilentlyContinue } }
function Val($key, $name) { $key.GetValue($name) }
$soft = 'HKLM:\SOFTWARE\WOW6432Node', 'HKLM:\SOFTWARE'

Try-Store 'Epic Games' {
  $dir = Join-Path $env:ProgramData 'Epic\EpicGamesLauncher\Data\Manifests'
  if (Test-Path -LiteralPath $dir) {
    [void]$stores.Add('epic')
    foreach ($f in Get-ChildItem -LiteralPath $dir -Filter '*.item') {
      try { $m = [IO.File]::ReadAllText($f.FullName) | ConvertFrom-Json } catch { continue }
      if ($m.bIsIncompleteInstall -or ($m.AppCategories -and $m.AppCategories -notcontains 'games')) { continue }
      # Add-ons point at the game they belong to.
      if ($m.MainGameAppName -and $m.MainGameAppName -ne $m.AppName) { continue }
      Add-Game 'epic' $m.AppName $m.DisplayName $m.InstallLocation $m.LaunchExecutable "$($m.CatalogNamespace):$($m.CatalogItemId):$($m.AppName)"
    }
  }
}
Try-Store 'GOG' {
  if (Test-Path -LiteralPath "$($soft[0])\GOG.com\GalaxyClient") { [void]$stores.Add('gog') }
  foreach ($k in Keys "$($soft[0])\GOG.com\Games") { if (-not (Val $k 'dependsOn')) { Add-Game 'gog' (Val $k 'gameID') (Val $k 'gameName') (Val $k 'path') (Val $k 'exe') $null } }
}
Try-Store 'Ubisoft' {
  if (Test-Path -LiteralPath "$($soft[0])\Ubisoft\Launcher") { [void]$stores.Add('ubisoft') }
  foreach ($k in Keys "$($soft[0])\Ubisoft\Launcher\Installs") { $d = [string](Val $k 'InstallDir'); if ($d) { Add-Game 'ubisoft' $k.PSChildName (Split-Path $d.TrimEnd('/', '\') -Leaf) $d $null $null } }
}
Try-Store 'EA' {
  if ((Test-Path -LiteralPath "$($soft[1])\Electronic Arts\EA Desktop") -or (Test-Path -LiteralPath "$($soft[0])\Electronic Arts\EA Desktop")) { [void]$stores.Add('ea') }
  $seen = @{}
  foreach ($root in $soft) { foreach ($top in 'EA Games', 'EA Sports', 'Origin Games') { foreach ($k in Keys "$root\$top") {
    $d = [string](Val $k 'Install Dir'); $n = Val $k 'DisplayName'; if (-not $d -or $seen[$d] -or -not (Test-Path -LiteralPath $d)) { continue }; $seen[$d] = $true
    $key = $null; $xml = Join-Path $d '__Installer\installerdata.xml'
    if (Test-Path -LiteralPath $xml) { if ([IO.File]::ReadAllText($xml) -match '<contentID>\s*([\w.:-]{1,60})\s*</contentID>') { $key = $Matches[1] } }
    if (-not $n) { $n = Split-Path $d.TrimEnd('\') -Leaf }
    Add-Game 'ea' $k.PSChildName ([string]$n -replace '[\u2122\u00AE]', '') $d $null $key
  } } }
}
Try-Store 'Battle.net and Riot' {
  $riot = $null; $rc = Join-Path $env:ProgramData 'Riot Games\RiotClientInstalls.json'
  if (Test-Path -LiteralPath $rc) { [void]$stores.Add('riot'); $riot = ([IO.File]::ReadAllText($rc) | ConvertFrom-Json).rc_default }
  foreach ($root in 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall', 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall') {
    foreach ($k in Keys $root) {
      $n = [string](Val $k 'DisplayName'); $d = [string](Val $k 'InstallLocation'); $u = [string](Val $k 'UninstallString')
      if ($n -eq 'Battle.net') { [void]$stores.Add('battlenet') }
      elseif ((Val $k 'Publisher') -match 'Blizzard|Activision' -and $u -match '--uid=([a-z0-9_]{2,40})') { Add-Game 'battlenet' $Matches[1] $n $d $null $null }
      elseif ($u -match '--uninstall-product=([a-z_]{2,40}) --uninstall-patchline=([a-z_]{2,20})') { Add-Game 'riot' $Matches[1] $n $d $riot $Matches[2] }
    }
  }
}
Try-Store 'Xbox' {
  if (Get-AppxPackage -Name 'Microsoft.GamingApp') { [void]$stores.Add('xbox') }
  foreach ($p in Get-AppxPackage) {
    if ($p.IsFramework -or $p.IsResourcePackage -or -not $p.InstallLocation -or $p.SignatureKind -eq 'System') { continue }
    $cfg = Join-Path $p.InstallLocation 'MicrosoftGame.config'
    try { if (-not [IO.File]::Exists($cfg)) { continue }; [xml]$x = [IO.File]::ReadAllText($cfg); $m = Get-AppxPackageManifest $p } catch { continue }
    $app = @($m.Package.Applications.Application)[0]; if (-not $app) { continue }
    $n = [string]$x.Game.ShellVisuals.DefaultDisplayName; if (-not $n -or $n -like 'ms-resource:*') { $n = [string]$m.Package.Properties.DisplayName }; if ($n -like 'ms-resource:*') { $n = $p.Name -replace '^[^.]+\.', '' }
    $pic = $null; foreach ($a in 'Square480x480Logo', 'SplashScreenImage', 'Square150x150Logo') { $f = [string]$x.Game.ShellVisuals.$a; if ($f -and $f -match '^[\w .\\/-]+\.png$' -and $f -notmatch '\.\.') { $f = Join-Path $p.InstallLocation $f; if ([IO.File]::Exists($f)) { $pic = $f; break } } }
    Add-Game 'xbox' $p.PackageFamilyName $n $p.InstallLocation $pic "$($p.PackageFamilyName)!$($app.Id)"
  }
}
[ordered]@{ games = @($games); stores = @($stores | Select-Object -Unique); errors = @($errors) } | ConvertTo-Json -Depth 4 -Compress
