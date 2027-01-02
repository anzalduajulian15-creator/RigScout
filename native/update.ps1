# Updates for Windows, drivers and apps. Everything comes from Microsoft: Windows Update for Windows and drivers, and winget for apps.
# RigWingman downloads no driver itself, and installs only what the user ticked. Exit codes: 10 done, 11 some failed, 12 done and needs a restart, 13 no internet, 20 did not work.
param([Parameter(Mandatory = $true)][ValidateSet('list', 'install', 'apps', 'app', 'getapp', 'media')][string]$Action, [string]$Data, [string]$Out)
$env:SystemRoot = [IO.Path]::GetDirectoryName([Environment]::SystemDirectory); $env:ProgramFiles = [Environment]::GetFolderPath('ProgramFiles'); $env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
$ErrorActionPreference = 'Stop'; [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$req = $null; if ($Data) { $req = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($Data)) | ConvertFrom-Json }
function Emit($o) { [Console]::Out.WriteLine(($o | ConvertTo-Json -Depth 6 -Compress)) }
function Find { $s = New-Object -ComObject Microsoft.Update.Session; $s.ClientApplicationID = 'RigWingman'; $f = $s.CreateUpdateSearcher(); @{ session = $s; found = $f.Search("IsInstalled=0 and IsHidden=0").Updates } }
# As administrator, only the copy that Windows itself protects is used. The short name in the user's own folder, or one on the PATH, could have been put there by any program.
function Winget {
  if ((New-Object Security.Principal.WindowsPrincipal ([Security.Principal.WindowsIdentity]::GetCurrent())).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    $safe = $env:ProgramFiles + '\WindowsApps\Microsoft.DesktopAppInstaller_'
    return @(Get-AppxPackage -Name Microsoft.DesktopAppInstaller -ErrorAction SilentlyContinue | Where-Object { $_.PublisherId -eq '8wekyb3d8bbwe' -and "$($_.InstallLocation)".StartsWith($safe, [StringComparison]::OrdinalIgnoreCase) -and "$($_.InstallLocation)" -notmatch '\.\.' } | ForEach-Object { $_.InstallLocation + '\winget.exe' } | Where-Object { Test-Path -LiteralPath $_ })[0]
  }
  $w = Get-Command winget.exe -ErrorAction SilentlyContinue; if ($w) { return $w.Source }; $p = Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsApps\winget.exe'; if (Test-Path -LiteralPath $p) { return $p }; $null
}
$offline = -2145107952, -2145107924, -2145107940, -2145123272, -2147012889, -2147012867, -2145107951
switch ($Action) {
  'list' {
    try {
      $f = Find; $l = @(); foreach ($u in $f.found) {
        $driver = ([int]$u.Type -eq 2); $cats = @($u.Categories | ForEach-Object { [string]$_.Name })
        $l += [ordered]@{ id = [string]$u.Identity.UpdateID; rev = [int]$u.Identity.RevisionNumber; title = [string]$u.Title; about = [string]$u.Description; driver = $driver; cls = $(if ($driver) { [string]$u.DriverClass } else { $null }); model = $(if ($driver) { [string]$u.DriverModel } else { $null }); maker = $(if ($driver) { [string]$u.DriverManufacturer } else { $null }); date = $(if ($driver -and $u.DriverVerDate) { ([datetime]$u.DriverVerDate).ToString('yyyy-MM-dd') } else { ([datetime]$u.LastDeploymentChangeTime).ToString('yyyy-MM-dd') }); mb = [math]::Round([double]$u.MaxDownloadSize / 1MB); severity = [string]$u.MsrcSeverity; optional = [bool]$u.BrowseOnly; restart = [int]$u.InstallationBehavior.RebootBehavior; cats = $cats; ready = [bool]$u.IsDownloaded }
      }
      $r = $false; try { $r = [bool](New-Object -ComObject Microsoft.Update.SystemInfo).RebootRequired } catch { }
      Emit ([ordered]@{ updates = $l; restart = $r })
    } catch { $c = $_.Exception.HResult; if ($_.Exception.InnerException) { $c = $_.Exception.InnerException.HResult }; Emit @{ error = $(if ($c -in $offline) { 'offline' } else { 'failed' }); code = ('0x{0:X8}' -f $c) } }
  }
  'install' {
    # Runs with the administrator approval Windows asked for. Ids must be ones Windows Update offers this PC right now.
    try {
      $want = @($req.ids | ForEach-Object { [string]$_ }); $f = Find; $pick = New-Object -ComObject Microsoft.Update.UpdateColl
      foreach ($u in $f.found) { if ($want -contains [string]$u.Identity.UpdateID) { if (-not $u.EulaAccepted) { $u.AcceptEula() }; [void]$pick.Add($u) } }
      if (-not $pick.Count) { exit 20 }
      $d = $f.session.CreateUpdateDownloader(); $d.Updates = $pick; [void]$d.Download()
      $go = New-Object -ComObject Microsoft.Update.UpdateColl; foreach ($u in $pick) { if ($u.IsDownloaded) { [void]$go.Add($u) } }; if (-not $go.Count) { exit 13 }
      $i = $f.session.CreateUpdateInstaller(); $i.Updates = $go; $r = $i.Install(); if ([int]$r.ResultCode -eq 2 -and $go.Count -eq $pick.Count) { if ($r.RebootRequired) { exit 12 }; exit 10 }; if ([int]$r.ResultCode -in 2, 3) { exit 11 }; exit 20
    } catch { $c = $_.Exception.HResult; if ($_.Exception.InnerException) { $c = $_.Exception.InnerException.HResult }; if ($c -in $offline) { exit 13 }; exit 20 }
  }
  'apps' {
    $w = Winget; if (-not $w) { Emit @{ error = 'nowinget' }; exit }
    $raw = @(& $w upgrade --source winget --disable-interactivity --accept-source-agreements 2>$null | ForEach-Object { [string]$_ }); Emit ([ordered]@{ text = ($raw -join "`n") })
  }
  'app' {
    # The id was read from winget's own list and is checked again here.
    if ([string]$req.id -notmatch '^[A-Za-z0-9][\w.+-]{1,120}$') { exit 20 }; $w = Winget; if (-not $w) { exit 20 }
    & $w upgrade --id ([string]$req.id) --exact --source winget --silent --disable-interactivity --accept-package-agreements --accept-source-agreements *> $null; if ($LASTEXITCODE -eq 0) { exit 10 }; if ($LASTEXITCODE -eq -1978335189) { exit 10 }; exit 20
  }
  'getapp' {
    # Gets one of the game launchers RigWingman knows. The list is fixed here, so no other program can be asked for.
    $ok = 'Valve.Steam', 'EpicGames.EpicGamesLauncher', 'GOG.Galaxy', 'ElectronicArts.EADesktop', 'Ubisoft.Connect', 'PlayStation.PSRemotePlay', 'PlayStation.PSPlus'; $want = @($ok | Where-Object { $_ -ceq [string]$req.id })[0]; if (-not $want) { exit 20 }; $w = Winget; if (-not $w) { exit 21 }
    & $w install --id $want --exact --source winget --disable-interactivity --accept-package-agreements --accept-source-agreements *> $null; if ($LASTEXITCODE -in 0, -1978335189, -1978335135) { exit 10 }; exit 20
  }
  'media' {
    # Every camera and microphone, also ones that are unplugged or switched off, with the driver each one uses.
    $l = @(); foreach ($d in @(Get-PnpDevice -Class 'Camera', 'Image', 'AudioEndpoint', 'MEDIA' -ErrorAction SilentlyContinue)) {
      $c = [string]$d.Class; if ($c -eq 'AudioEndpoint' -and $d.InstanceId -notmatch '\{0\.0\.1\.') { continue }
      $p = @{}; foreach ($x in @(Get-PnpDeviceProperty -InstanceId $d.InstanceId -KeyName 'DEVPKEY_Device_DriverVersion', 'DEVPKEY_Device_DriverDate', 'DEVPKEY_Device_DriverProvider', 'DEVPKEY_Device_Manufacturer', 'DEVPKEY_Device_Parent', 'DEVPKEY_Device_LocationInfo' -ErrorAction SilentlyContinue)) { if ($x.Type -ne 'Empty') { $p[$x.KeyName] = $x.Data } }
      $l += [ordered]@{ name = [string]$d.FriendlyName; cls = $c; here = [bool]$d.Present; code = [int]$d.ConfigManagerErrorCode; hw = ($d.InstanceId -replace '\\[^\\]*$', ''); version = [string]$p['DEVPKEY_Device_DriverVersion']; date = $(if ($p['DEVPKEY_Device_DriverDate']) { ([datetime]$p['DEVPKEY_Device_DriverDate']).ToString('yyyy-MM-dd') } else { $null }); by = [string]$p['DEVPKEY_Device_DriverProvider']; maker = [string]$p['DEVPKEY_Device_Manufacturer']; usb = [bool]($d.InstanceId -match '^USB|^BTH' -or [string]$p['DEVPKEY_Device_Parent'] -match '^USB|^BTH') }
    }
    # Who is using the camera or microphone, and may apps use them at all? Windows keeps this for its own privacy page.
    $priv = @{}; foreach ($k in 'webcam', 'microphone') { $o = [ordered]@{ allowed = $true; desktop = $true; now = @() }
      foreach ($r in 'HKLM:', 'HKCU:') { $b = "$r\SOFTWARE\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\$k"; $v = (Get-ItemProperty -LiteralPath $b -ErrorAction SilentlyContinue).Value; if ($v -eq 'Deny') { $o.allowed = $false }; $v = (Get-ItemProperty -LiteralPath "$b\NonPackaged" -ErrorAction SilentlyContinue).Value; if ($v -eq 'Deny') { $o.desktop = $false }
        foreach ($s in @(Get-ChildItem -LiteralPath $b -Recurse -ErrorAction SilentlyContinue)) { $t = Get-ItemProperty -LiteralPath $s.PSPath -ErrorAction SilentlyContinue; if ($t.LastUsedTimeStart -gt 0 -and $t.LastUsedTimeStop -eq 0) { $o.now += (($s.PSChildName -split '#')[-1] -split '_')[0] } } }
      $priv[$k] = $o }
    Emit ([ordered]@{ list = $l; camera = $priv['webcam']; microphone = $priv['microphone'] })
  }
}
