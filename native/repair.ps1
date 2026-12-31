# One repair at a time, from a fixed list. Each is a tool that ships with Windows. The answer is the exit code.
# 0 nothing was wrong, 10 fixed, 11 found but not fixed, 12 done and needs a restart, 13 needs the internet, 20 did not work.
param([Parameter(Mandatory = $true)][ValidateSet('files', 'image', 'drive', 'network', 'dns', 'shaders', 'sound')][string]$Action)
$env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
$ErrorActionPreference = 'Stop'; $sys = Join-Path $env:SystemRoot 'System32'
function Run([string]$exe, [string[]]$list, [Text.Encoding]$enc) {
  $i = New-Object Diagnostics.ProcessStartInfo (Join-Path $sys $exe), ($list -join ' '); $i.UseShellExecute = $false; $i.CreateNoWindow = $true; $i.RedirectStandardOutput = $true; if ($enc) { $i.StandardOutputEncoding = $enc }
  $p = [Diagnostics.Process]::Start($i); $t = $p.StandardOutput.ReadToEnd(); $p.WaitForExit(); @{ code = $p.ExitCode; text = $t.Replace("`0", '') }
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
    'network' { [void](Run 'netsh.exe' @('winsock', 'reset')); [void](Run 'netsh.exe' @('int', 'ip', 'reset')); [void](Run 'ipconfig.exe' @('/flushdns')); exit 12 }
    'dns' { $r = Run 'ipconfig.exe' @('/flushdns'); if ($r.code -eq 0) { exit 10 }; exit 20 }
    'sound' { Restart-Service -Name 'Audiosrv' -Force; exit 10 }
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
