# Reports how well this PC is protected, and asks the antivirus built into Windows to scan. Never turns a protection off.
param([Parameter(Mandatory = $true)][ValidateSet('status', 'startup', 'scan', 'cancel', 'update', 'remove')][string]$Action, [string]$Data)
$env:SystemRoot = [IO.Path]::GetDirectoryName([Environment]::SystemDirectory); $env:ProgramFiles = [Environment]::GetFolderPath('ProgramFiles'); $env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$req = $null; if ($Data) { $req = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($Data)) | ConvertFrom-Json }
function Reply($o) { $o | ConvertTo-Json -Depth 5 -Compress }
function Reg($path, $name) { try { (Get-ItemProperty -LiteralPath $path -Name $name -ErrorAction Stop).$name } catch { $null } }
function Threats([datetime]$since) {
  $names = @{}; try { foreach ($t in Get-MpThreat) { $names[[string]$t.ThreatID] = $t } } catch { }
  foreach ($d in Get-MpThreatDetection | Where-Object { $_.InitialDetectionTime -ge $since } | Sort-Object InitialDetectionTime -Descending | Select-Object -First 30) {
    $t = $names[[string]$d.ThreatID]
    # 0 to 5 is how serious Windows rates it. A cleaned, quarantined or removed item is one of these states.
    [ordered]@{ name = if ($t) { [string]$t.ThreatName } else { 'Threat ' + $d.ThreatID }; level = if ($t) { [int]$t.SeverityID } else { 0 }; active = [bool]($t -and $t.IsActive); handled = (@(2, 3, 4, 5, 106) -contains [int]$d.ThreatStatusID) -or ($t -and -not $t.IsActive); at = ([DateTimeOffset]$d.InitialDetectionTime).ToUnixTimeMilliseconds(); files = @($d.Resources | Select-Object -First 3 | ForEach-Object { ([string]$_) -replace '^[a-z]+:_?', '' }) }
  }
}
try {
  switch ($Action) {
    'status' {
      $r = [ordered]@{ products = @(); defender = $null; firewall = $null; threats = @(); uac = $null; smartscreen = $null; secureBoot = $null; remoteDesktop = $null; guest = $null; exclusions = $null; proxy = $null; updateDays = $null; vbs = $null }
      try { $r.products = @(Get-CimInstance -Namespace root/SecurityCenter2 -ClassName AntiVirusProduct | ForEach-Object { [ordered]@{ name = $_.displayName; on = (([int]$_.productState -shr 12) -band 0xF) -eq 1; fresh = (([int]$_.productState -shr 4) -band 0xF) -eq 0 } }) } catch { }
      try { $m = Get-MpComputerStatus; $r.defender = [ordered]@{ on = [bool]($m.AMServiceEnabled -and $m.AntivirusEnabled); live = [bool]$m.RealTimeProtectionEnabled; mode = [string]$m.AMRunningMode; defsDays = [int]$m.AntivirusSignatureAge; quick = if ($m.QuickScanEndTime) { ([DateTimeOffset]$m.QuickScanEndTime).ToUnixTimeMilliseconds() } else { $null }; full = if ($m.FullScanEndTime) { ([DateTimeOffset]$m.FullScanEndTime).ToUnixTimeMilliseconds() } else { $null }; tamper = [bool]$m.IsTamperProtected } } catch { }
      try { $r.threats = @(Threats (Get-Date).AddDays(-30)) } catch { }
      try { $r.firewall = @(Get-NetFirewallProfile | Where-Object { -not $_.Enabled }).Count -eq 0 } catch { }
      try { $p = Get-MpPreference; if ($p.ExclusionPath -and ([string]$p.ExclusionPath[0]) -notmatch 'administrator') { $r.exclusions = @(@($p.ExclusionPath) + @($p.ExclusionExtension) + @($p.ExclusionProcess) | Where-Object { $_ }) }; $r.pua = [int]$p.PUAProtection -eq 1; $r.ransom = [int]$p.EnableControlledFolderAccess -eq 1 } catch { }
      $v = Reg 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System' 'EnableLUA'; if ($null -ne $v) { $r.uac = $v -ne 0 }
      $v = Reg 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer' 'SmartScreenEnabled'; $r.smartscreen = $v -ne 'Off'
      $v = Reg 'HKLM:\SYSTEM\CurrentControlSet\Control\SecureBoot\State' 'UEFISecureBootEnabled'; if ($null -ne $v) { $r.secureBoot = $v -eq 1 }
      $v = Reg 'HKLM:\SYSTEM\CurrentControlSet\Control\Terminal Server' 'fDenyTSConnections'; if ($null -ne $v) { $r.remoteDesktop = $v -eq 0 }
      try { $g = Get-CimInstance Win32_UserAccount -Filter "LocalAccount=True" | Where-Object { $_.SID -like '*-501' }; if ($g) { $r.guest = -not $g.Disabled } } catch { }
      $r.proxy = (Reg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings' 'ProxyEnable') -eq 1
      try { $h = Get-HotFix | Where-Object { $_.InstalledOn } | Sort-Object InstalledOn | Select-Object -Last 1; if ($h) { $r.updateDays = [int]((Get-Date) - $h.InstalledOn).TotalDays } } catch { }
      Reply $r
    }
    'startup' {
      $rows = New-Object Collections.ArrayList
      foreach ($k in 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run', 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Run', 'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Run') { if (Test-Path -LiteralPath $k) { $i = Get-Item -LiteralPath $k; foreach ($n in $i.GetValueNames()) { if ($n) { [void]$rows.Add(@($n, [string]$i.GetValue($n))) } } } }
      $sh = New-Object -ComObject WScript.Shell
      foreach ($d in 'Startup', 'CommonStartup') { $p = [Environment]::GetFolderPath($d); if ($p) { foreach ($f in Get-ChildItem -LiteralPath $p -File -ErrorAction SilentlyContinue) { if ($f.Name -eq 'desktop.ini') { continue }; $t = $f.FullName; if ($f.Extension -eq '.lnk') { try { $l = $sh.CreateShortcut($f.FullName); $t = '"' + $l.TargetPath + '" ' + $l.Arguments } catch { } } else { $t = '"' + $t + '"' }; [void]$rows.Add(@($f.BaseName, $t)) } } }
      try { foreach ($t in Get-ScheduledTask | Where-Object { $_.TaskPath -notlike '\Microsoft\*' -and [string]$_.State -ne 'Disabled' }) { foreach ($a in $t.Actions) { if ($a.Execute) { [void]$rows.Add(@($t.TaskName, '"' + $a.Execute.Trim('"') + '" ' + $a.Arguments)) } } } } catch { }
      $out = @(); $seen = @{}
      foreach ($x in $rows) {
        $cmd = [Environment]::ExpandEnvironmentVariables($x[1]); $exe = $null
        if ($cmd -match '^\s*"([^"]+)"') { $exe = $Matches[1] } elseif ($cmd -match '^\s*(.+?\.(exe|com|bat|cmd|vbs|js|ps1|scr))(\s|$)') { $exe = $Matches[1] }
        if (-not $exe) { continue }; if ($exe -notmatch '[\\/]') { $c = Get-Command $exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1; if ($c) { $exe = $c.Source } }
        $id = $x[0] + '|' + $cmd; if ($seen[$id]) { continue }; $seen[$id] = $true
        $why = @(); $maker = $null; $leaf = Split-Path $exe -Leaf; $there = [IO.File]::Exists($exe)
        if ($there) { $s = Get-AuthenticodeSignature -LiteralPath $exe; if ($s.Status -eq 'Valid') { if ($s.SignerCertificate.Subject -match 'O="?([^",]+)') { $maker = $Matches[1] } } elseif ($exe -match '\.(exe|com|scr)$') { $why += 'unsigned' } }
        if ($exe -match '\\(Temp|Tmp|Downloads)\\') { $why += 'place' }
        if ($exe -match '\.(vbs|js|scr|bat|cmd|ps1)$' -or ($leaf -match '^(wscript|cscript|mshta|powershell|pwsh|regsvr32|rundll32)\.exe$' -and $cmd -match 'http|-enc|frombase64|javascript:|\\Temp\\|AppData')) { $why += 'script' }
        if ($leaf -match '^(svchost|lsass|csrss|winlogon|services|smss|explorer|taskhostw)\.exe$' -and $exe -notmatch '^[a-z]:\\Windows\\') { $why += 'pretend' }
        $out += [ordered]@{ name = $x[0]; file = $exe; there = $there; maker = $maker; why = @($why) }
      }
      Reply @{ items = @($out) }
    }
    'scan' {
      $from = Get-Date; $kind = [string]$req.kind; $skipped = @()
      # A scan quietly passes over excluded places, so say so instead of calling them clean.
      try { $skipped = @((Get-MpPreference).ExclusionPath | Where-Object { $_ -and $_ -notmatch 'administrator' }); if ($kind -eq 'file') { $skipped = @($skipped | Where-Object { ($req.path.TrimEnd('\') + '\').StartsWith(($_.TrimEnd('\') + '\'), [StringComparison]::OrdinalIgnoreCase) }) } } catch { }
      if ($kind -eq 'file') { if (-not (Test-Path -LiteralPath $req.path)) { throw 'That file or folder is not there any more.' }; Start-MpScan -ScanType CustomScan -ScanPath $req.path }
      elseif ($kind -eq 'full') { Start-MpScan -ScanType FullScan } else { Start-MpScan -ScanType QuickScan }
      Start-Sleep 2; Reply @{ done = $true; skipped = $skipped; threats = @(Threats $from.AddSeconds(-5)); seconds = [int]((Get-Date) - $from).TotalSeconds }
    }
    'cancel' { $e = Join-Path $env:ProgramFiles 'Windows Defender\MpCmdRun.exe'; [void](& $e -Scan -Cancel); Reply @{ done = $LASTEXITCODE -eq 0 } }
    'update' { Update-MpSignature; Reply @{ done = $true } }
    'remove' { Remove-MpThreat; Reply @{ done = $true; threats = @(Threats (Get-Date).AddDays(-30)) } }
  }
} catch { $m = $_.Exception.Message.Trim(); Reply @{ error = $m; admin = ($m -match '0x80070005|access|denied|administrator|privilege') } }
