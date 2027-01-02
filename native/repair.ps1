# One repair at a time, from a fixed list. Each is a tool that ships with Windows. The answer is the exit code.
# 0 nothing was wrong, 10 fixed, 11 found but not fixed, 12 done and needs a restart, 13 needs the internet, 20 did not work.
param([Parameter(Mandatory = $true)][ValidateSet('files', 'image', 'drive', 'network', 'dns', 'shaders', 'sound', 'update', 'explorer', 'printer', 'bluetooth', 'search', 'devices', 'store')][string]$Action)
$env:SystemRoot = [IO.Path]::GetDirectoryName([Environment]::SystemDirectory); $env:ProgramFiles = [Environment]::GetFolderPath('ProgramFiles'); $env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
$ErrorActionPreference = 'Stop'; $sys = Join-Path $env:SystemRoot 'System32'
function Run([string]$exe, [string[]]$list, [Text.Encoding]$enc) {
  $i = New-Object Diagnostics.ProcessStartInfo (Join-Path $sys $exe), ($list -join ' '); $i.UseShellExecute = $false; $i.CreateNoWindow = $true; $i.RedirectStandardOutput = $true; if ($enc) { $i.StandardOutputEncoding = $enc }
  $p = [Diagnostics.Process]::Start($i); $t = $p.StandardOutput.ReadToEnd(); $p.WaitForExit(); @{ code = $p.ExitCode; text = $t.Replace("`0", '') }
}
# Asks Windows for a restore point before a bigger repair. Windows allows one a day, and none when System Protection is off.
function Point { try { Checkpoint-Computer -Description 'Before a RigWingman repair' -RestorePointType MODIFY_SETTINGS -WarningAction SilentlyContinue } catch { } }
# Starts a service again and says whether it stayed up.
function Again([string]$name) {
  $s = Get-Service -Name $name -ErrorAction SilentlyContinue; if (-not $s) { exit 11 }
  if ($s.StartType -eq 'Disabled') { Set-Service -Name $name -StartupType Manual }
  if ($s.Status -eq 'Running') { Restart-Service -Name $name -Force } else { Start-Service -Name $name }
  Start-Sleep 2; if ((Get-Service -Name $name).Status -ne 'Running') { exit 11 }
}
try {
  switch ($Action) {
    'files' {
      # Windows writes what it repaired to its own log. Reading that works in every language.
      $from = Get-Date; $r = Run 'sfc.exe' @('/scannow') ([Text.Encoding]::Unicode); $log = Join-Path $env:SystemRoot 'Logs\CBS\CBS.log'; $lines = @()
      try { $s = New-Object IO.StreamReader ([IO.File]::Open($log, 'Open', 'Read', 'ReadWrite')); while ($null -ne ($l = $s.ReadLine())) { if ($l -match '\[SR\]' -and $l.Length -gt 19) { $at = [datetime]::MinValue; if ([datetime]::TryParse($l.Substring(0, 19), [ref]$at) -and $at -ge $from.AddMinutes(-1)) { $lines += $l } } }; $s.Close() } catch { }
      if (-not $lines.Count) { if ($r.code -eq 0) { exit 0 } else { exit 20 } }
      if ($lines -match 'Cannot repair member file') { exit 11 }; if ($lines -match 'Repairing (?!0 components)|Repaired file') { exit 10 }; exit 0
    }
    'image' {
      $c = Repair-WindowsImage -Online -CheckHealth; if ($c.ImageHealthState -eq 'Healthy') { $c = Repair-WindowsImage -Online -ScanHealth }; if ($c.ImageHealthState -eq 'Healthy') { exit 0 }
      try { $r = Repair-WindowsImage -Online -RestoreHealth } catch { if ($_.Exception.HResult -in -2146498529, -2146498283, -2147012889) { exit 13 }; exit 11 }
      if ($r.RestartNeeded) { exit 12 }; if ($r.ImageHealthState -eq 'Healthy') { exit 10 }; exit 11
    }
    'drive' { $r = Repair-Volume -DriveLetter $env:SystemDrive[0] -Scan; if ("$r" -match 'NoErrorsFound|^0$') { exit 0 }; exit 11 }
    'network' { Point; [void](Run 'netsh.exe' @('winsock', 'reset')); [void](Run 'netsh.exe' @('int', 'ip', 'reset')); [void](Run 'ipconfig.exe' @('/flushdns')); exit 12 }
    'dns' { $r = Run 'ipconfig.exe' @('/flushdns'); if ($r.code -eq 0) { exit 10 }; exit 20 }
    'sound' { Restart-Service -Name 'Audiosrv' -Force; exit 10 }
    'search' { Again 'WSearch'; exit 10 }
    'bluetooth' { Again 'bthserv'; exit 10 }
    'devices' { $r = Run 'pnputil.exe' @('/scan-devices'); if ($r.code -ne 0) { exit 20 }; Start-Sleep 4; if (@(Get-CimInstance Win32_PnPEntity -Filter 'ConfigManagerErrorCode<>0' | Where-Object { $_.ConfigManagerErrorCode -notin 22, 24, 45 }).Count) { exit 11 }; exit 10 }
    'printer' {
      # Only files that Windows itself put in its print queue folder.
      Stop-Service -Name 'Spooler' -Force; $q = Join-Path $sys 'spool\PRINTERS'
      Get-ChildItem -LiteralPath $q -File -Force -ErrorAction SilentlyContinue | Where-Object { $_.Extension -in '.spl', '.shd' } | ForEach-Object { try { $_.Delete() } catch { } }
      Start-Service -Name 'Spooler'; Start-Sleep 1; if ((Get-Service -Name 'Spooler').Status -ne 'Running') { exit 11 }; exit 10
    }
    'update' {
      Point; $dir = Join-Path $env:SystemRoot 'SoftwareDistribution'; $old = Join-Path $env:SystemRoot 'SoftwareDistribution.before'
      foreach ($s in 'wuauserv', 'bits', 'UsoSvc') { try { Stop-Service -Name $s -Force -ErrorAction Stop } catch { } }
      $d = Get-Item -LiteralPath $dir -Force -ErrorAction SilentlyContinue; if ($d -and ($d.Attributes -band [IO.FileAttributes]::ReparsePoint)) { exit 20 }
      if (Test-Path -LiteralPath $old) { Remove-Item -LiteralPath $old -Recurse -Force -ErrorAction SilentlyContinue }; $ok = $false
      foreach ($n in 1..5) { try { if (Test-Path -LiteralPath $dir) { [IO.Directory]::Move($dir, $old) }; $ok = $true; break } catch { Start-Sleep 2; try { Stop-Service -Name 'wuauserv' -Force -ErrorAction Stop } catch { } } }
      foreach ($s in 'bits', 'wuauserv') { try { Start-Service -Name $s } catch { } }; if ($ok) { exit 10 }; exit 11
    }
    'explorer' {
      # Runs as the person, never as administrator, so the new desktop has normal rights.
      $me = [Diagnostics.Process]::GetCurrentProcess().SessionId; Get-Process -Name 'explorer', 'StartMenuExperienceHost' -ErrorAction SilentlyContinue | Where-Object SessionId -eq $me | Stop-Process -Force -ErrorAction SilentlyContinue
      Start-Sleep 3; if (-not (Get-Process -Name 'explorer' -ErrorAction SilentlyContinue | Where-Object SessionId -eq $me)) { Start-Process (Join-Path $env:SystemRoot 'explorer.exe'); Start-Sleep 2 }
      if (Get-Process -Name 'explorer' -ErrorAction SilentlyContinue | Where-Object SessionId -eq $me) { exit 10 }; exit 11
    }
    'store' { $x = Join-Path $sys 'WSReset.exe'; if (-not (Test-Path -LiteralPath $x)) { exit 11 }; $p = Start-Process $x -PassThru -WindowStyle Hidden; [void]$p.WaitForExit(90000); exit 10 }
    'shaders' {
      # Only these cache folders, never through a link. Games and drivers rebuild them.
      $root = [Environment]::GetFolderPath('LocalApplicationData'); $n = 0
      foreach ($d in 'D3DSCache', 'NVIDIA\DXCache', 'NVIDIA\GLCache', 'AMD\DxCache', 'AMD\DxcCache', 'AMD\VkCache', 'Intel\ShaderCache') {
        $p = Join-Path $root $d; if (-not (Test-Path -LiteralPath $p)) { continue }; $dir = Get-Item -LiteralPath $p -Force; if ($dir.Attributes -band [IO.FileAttributes]::ReparsePoint) { continue }
        $todo = New-Object Collections.Stack; $todo.Push($dir)
        while ($todo.Count) { foreach ($k in $todo.Pop().GetFileSystemInfos()) { if ($k.Attributes -band [IO.FileAttributes]::ReparsePoint) { continue }; if ($k -is [IO.DirectoryInfo]) { $todo.Push($k) } else { try { $k.Delete(); $n++ } catch { } } } }
      }
      if ($n) { exit 10 }; exit 0
    }
  }
} catch { exit 20 }
