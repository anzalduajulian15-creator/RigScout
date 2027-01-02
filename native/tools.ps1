# Lists and changes a small, fixed set of Windows settings. Every change here is one the user pressed a button for.
param([Parameter(Mandatory = $true)][ValidateSet('list', 'startup', 'power', 'clean', 'close')][string]$Action, [string]$Data)
# Only load modules that ship with Windows, never ones another program left in the user's Documents.
$env:SystemRoot = [IO.Path]::GetDirectoryName([Environment]::SystemDirectory); $env:ProgramFiles = [Environment]::GetFolderPath('ProgramFiles'); $env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$req = $null
if ($Data) { $req = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($Data)) | ConvertFrom-Json }
$approved = 'Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\'
$run = 'Software\Microsoft\Windows\CurrentVersion\Run'
$places = [ordered]@{
  user = @{ hive = 'CurrentUser'; key = $run; flag = 'Run' }
  machine = @{ hive = 'LocalMachine'; key = $run; flag = 'Run' }
  machine32 = @{ hive = 'LocalMachine'; key = 'Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Run'; flag = 'Run32' }
  userFolder = @{ hive = 'CurrentUser'; folder = 'Startup'; flag = 'StartupFolder' }
  machineFolder = @{ hive = 'LocalMachine'; folder = 'CommonStartup'; flag = 'StartupFolder' }
}
function OpenHive($p) { [Microsoft.Win32.RegistryKey]::OpenBaseKey([Microsoft.Win32.RegistryHive]($p.hive), [Microsoft.Win32.RegistryView]::Registry64) }
function StartupList {
  foreach ($id in @($places.Keys)) {
    $p = $places[$id]; $hive = OpenHive $p; $names = @{}
    if ($p.folder) {
      $dir = [Environment]::GetFolderPath($p.folder)
      if ($dir -and (Test-Path -LiteralPath $dir)) { Get-ChildItem -LiteralPath $dir -File | Where-Object { $_.Name -ne 'desktop.ini' } | ForEach-Object { $names[$_.Name] = $_.FullName } }
    } else {
      $k = $hive.OpenSubKey($p.key)
      if ($k) { foreach ($n in $k.GetValueNames()) { if ($n) { $names[$n] = [string]$k.GetValue($n) } } }
    }
    $f = $hive.OpenSubKey($approved + $p.flag)
    foreach ($n in @($names.Keys)) {
      # Windows Security's own entry is left alone.
      if ($n -like 'SecurityHealth*' -or $n -eq 'WindowsDefender') { continue }
      $b = $null; if ($f) { $b = $f.GetValue($n) }
      # An odd first byte tells Windows to skip the entry. Task Manager reads and writes the same mark.
      $off = ($b -is [byte[]]) -and ($b.Length -gt 0) -and (($b[0] -band 1) -eq 1)
      [ordered]@{ place = $id; name = $n; on = (-not $off); everyone = ($p.hive -eq 'LocalMachine') }
    }
  }
}
function PowerPlans {
  foreach ($line in @(powercfg /list)) {
    if ($line -match '([0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12})\s+\((.*)\)\s*(\*?)\s*$') { [ordered]@{ id = $Matches[1]; name = $Matches[2]; on = ($Matches[3] -eq '*') } }
  }
}
# Walks the user's own temp folder by hand and never enters links, so nothing outside it can be touched.
function OldTempFiles {
  $root = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Temp'
  if (-not (Test-Path -LiteralPath $root)) { return }
  $limit = (Get-Date).AddDays(-3)
  $stack = New-Object System.Collections.Stack
  $stack.Push((New-Object IO.DirectoryInfo $root))
  while ($stack.Count) {
    $d = $stack.Pop()
    if ($d.Attributes -band [IO.FileAttributes]::ReparsePoint) { continue }
    try { $kids = $d.GetFileSystemInfos() } catch { continue }
    foreach ($k in $kids) {
      if ($k.Attributes -band [IO.FileAttributes]::ReparsePoint) { continue }
      if ($k -is [IO.DirectoryInfo]) { $stack.Push($k) }
      elseif ($k.LastWriteTime -lt $limit -and $k.CreationTime -lt $limit) { $k }
    }
  }
}
$never = 'explorer', 'RigWingman', 'RigScout', 'electron', 'ApplicationFrameHost', 'TextInputHost', 'ShellExperienceHost', 'SystemSettings'
function RunningApps {
  Get-Process | Group-Object ProcessName | ForEach-Object {
    $w = @($_.Group | Where-Object { $_.MainWindowHandle -ne 0 })
    $label = $null; try { $label = @($_.Group)[0].Description } catch { }
    if (-not $label) { $label = $_.Name }
    New-Object psobject -Property ([ordered]@{ name = $_.Name; label = $label; mb = [math]::Round(($_.Group | Measure-Object WorkingSet64 -Sum).Sum / 1MB); window = ($w.Count -gt 0 -and $never -notcontains $_.Name) })
  } | Sort-Object mb -Descending | Select-Object -First 14
}
function Reply($o) { $o | ConvertTo-Json -Depth 5 -Compress }
try {
  switch ($Action) {
    'list' {
      $r = [ordered]@{ startup = @(); power = @(); apps = @(); temp = $null; errors = @() }
      try { $r.startup = @(StartupList) } catch { $r.errors += 'Startup: ' + $_.Exception.Message }
      try { $r.power = @(PowerPlans) } catch { $r.errors += 'Power: ' + $_.Exception.Message }
      try { $r.apps = @(RunningApps) } catch { $r.errors += 'Apps: ' + $_.Exception.Message }
      $bytes = 0; $n = 0; foreach ($f in OldTempFiles) { $bytes += $f.Length; $n++ }
      $r.temp = [ordered]@{ mb = [math]::Round($bytes / 1MB); files = $n }
      Reply $r
    }
    'startup' {
      $hit = @(StartupList | Where-Object { $_.place -ceq $req.place -and $_.name -ceq $req.name })
      if ($hit.Count -ne 1) { throw 'That startup entry no longer exists.' }
      $p = $places[[string]$req.place]
      try { $k = (OpenHive $p).CreateSubKey($approved + $p.flag) } catch { throw 'This app starts for every user. Restart RigWingman as administrator to change it.' }
      $b = New-Object byte[] 12
      if ($req.on) { $b[0] = 2 } else { $b[0] = 3; [BitConverter]::GetBytes((Get-Date).ToFileTime()).CopyTo($b, 4) }
      $k.SetValue([string]$req.name, $b, [Microsoft.Win32.RegistryValueKind]::Binary); $k.Close()
      Reply @{ done = $true }
    }
    'power' {
      if (@(PowerPlans | Where-Object { $_.id -eq $req.id }).Count -ne 1) { throw 'That power plan was not found.' }
      powercfg /setactive $req.id
      if ($LASTEXITCODE) { throw 'Windows refused to change the power plan.' }
      Reply @{ done = $true }
    }
    'clean' {
      $freed = 0; $n = 0
      foreach ($f in @(OldTempFiles)) {
        # Look again right before deleting, in case the file or its folder became a link since the list was made.
        $f.Refresh(); $f.Directory.Refresh()
        if (-not $f.Exists -or (($f.Attributes -bor $f.Directory.Attributes) -band [IO.FileAttributes]::ReparsePoint)) { continue }
        $len = $f.Length; try { $f.Delete(); $freed += $len; $n++ } catch { }
      }
      Reply @{ mb = [math]::Round($freed / 1MB); files = $n }
    }
    'close' {
      if ($never -contains $req.name) { throw 'RigWingman will not close that.' }
      $sent = 0
      foreach ($q in @(Get-Process | Where-Object { $_.ProcessName -eq $req.name -and $_.MainWindowHandle -ne 0 })) { if ($q.CloseMainWindow()) { $sent++ } }
      if (-not $sent) { throw 'That app has no window to close.' }
      Reply @{ done = $true }
    }
  }
} catch { Reply @{ error = $_.Exception.Message } }
