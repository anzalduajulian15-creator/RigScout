# Fan control through LibreHardwareMonitor. The PC's own automatic control comes back whenever this script ends: when RigWingman
# closes or crashes, when a temperature cannot be read, or when you switch it off. Hot parts always win: at 85 C every fan goes to full.
param([Parameter(Mandatory = $true)][ValidateSet('list', 'run', 'math')][string]$Action, [int]$ParentPid, [string]$Data)
$env:SystemRoot = [IO.Path]::GetDirectoryName([Environment]::SystemDirectory); $env:ProgramFiles = [Environment]::GetFolderPath('ProgramFiles'); $env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
$ErrorActionPreference = 'Stop'; [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
function Emit($o) { [Console]::Out.WriteLine(($o | ConvertTo-Json -Depth 6 -Compress)); [Console]::Out.Flush() }
$FLOOR = 30; $HOT = 85; $COOL = 78
# Straight lines between the points, never below the floor. Points are [temperature, percent].
function CurveAt($points, [double]$t) {
  $p = @($points | ForEach-Object { , @([double]$_[0], [double]$_[1]) } | Sort-Object { $_[0] })
  if (-not $p.Count) { return 100 }
  $v = $p[$p.Count - 1][1]
  if ($t -le $p[0][0]) { $v = $p[0][1] } else { for ($i = 1; $i -lt $p.Count; $i++) { if ($t -le $p[$i][0]) { $w = $p[$i][0] - $p[$i - 1][0]; $v = if ($w -le 0) { $p[$i][1] } else { $p[$i - 1][1] + ($p[$i][1] - $p[$i - 1][1]) * ($t - $p[$i - 1][0]) / $w }; break } } }
  [math]::Round([math]::Min(100, [math]::Max($FLOOR, $v)))
}
# What should this fan do now? $null means: hand it back to the PC.
function Want($fan, $cpu, $gpu, [bool]$hot) {
  if (-not $fan -or $fan.mode -eq 'auto') { return $null }
  if ($hot) { return 100 }
  if ($fan.mode -eq 'fixed') { if ($null -eq $cpu -and $null -eq $gpu) { return $null }; return [math]::Round([math]::Min(100, [math]::Max($FLOOR, [double]$fan.pct))) }
  $t = switch ($fan.source) { 'cpu' { $cpu } 'gpu' { $gpu } default { $a = @(@($cpu, $gpu) | Where-Object { $null -ne $_ }); if ($a.Count) { ($a | Measure-Object -Maximum).Maximum } else { $null } } }
  if ($null -eq $t) { return $null }
  CurveAt $fan.points $t
}
if ($Action -eq 'math') { $d = ConvertFrom-Json ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($Data))); Emit @{ want = @($d | ForEach-Object { Want $_.fan $_.cpu $_.gpu ([bool]$_.hot) }) }; exit }
$private = $null; $pc = $null; $touched = @{}
$me = New-Object Security.Principal.WindowsPrincipal ([Security.Principal.WindowsIdentity]::GetCurrent()); $admin = $me.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
function Back { foreach ($c in @($touched.Values)) { try { $c.SetDefault() } catch { } }; $touched.Clear() }
try {
  if (-not $admin) { Emit @{ admin = $false; fans = @() }; exit }
  # Add-Type compiles in the temp folder. As administrator, use one that ordinary programs cannot write to.
  $acl = New-Object Security.AccessControl.DirectorySecurity; $acl.SetAccessRuleProtection($true, $false)
  foreach ($sid in 'S-1-5-32-544', 'S-1-5-18') { $acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule (New-Object Security.Principal.SecurityIdentifier $sid), 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow')) }
  $private = Join-Path $env:SystemRoot ('Temp\rigscout-' + [guid]::NewGuid().ToString('N')); [void][IO.Directory]::CreateDirectory($private, $acl); $env:TEMP = $private; $env:TMP = $private
  Add-Type -TypeDefinition @'
using System; using System.IO; using System.Reflection;
public static class RigLoader {
  static string dir;
  public static Assembly Start(string folder) { dir = folder; AppDomain.CurrentDomain.AssemblyResolve += Find; return Assembly.UnsafeLoadFrom(Path.Combine(dir, "LibreHardwareMonitorLib.dll")); }
  static Assembly Find(object sender, ResolveEventArgs e) { string p = Path.Combine(dir, new AssemblyName(e.Name).Name + ".dll"); return File.Exists(p) ? Assembly.UnsafeLoadFrom(p) : null; }
}
'@
  $asm = [RigLoader]::Start($PSScriptRoot); $pc = [Activator]::CreateInstance($asm.GetType('LibreHardwareMonitor.Hardware.Computer'))
  $pc.IsCpuEnabled = $true; $pc.IsGpuEnabled = $true; $pc.IsMotherboardEnabled = $true; $pc.Open()
  try { [IO.Directory]::Delete($private, $true) } catch { }
  $driver = $null; try { $driver = [bool]$asm.GetType('LibreHardwareMonitor.PawnIo.PawnIo').GetProperty('IsInstalled').GetValue($null, $null) } catch { }
  function All { foreach ($hw in $pc.Hardware) { $hw.Update(); $hw; foreach ($s in $hw.SubHardware) { $s.Update(); $s } } }
  function Temp($hws, $kind, $names) { foreach ($hw in $hws) { if ([string]$hw.HardwareType -notmatch $kind) { continue }; foreach ($n in $names) { foreach ($s in $hw.Sensors) { if ([string]$s.SensorType -eq 'Temperature' -and $s.Name -match $n -and $null -ne $s.Value) { $v = [double]$s.Value; if ($v -gt 5 -and $v -lt 125) { return $v } } } } }; $null }
  # Pumps are never offered. A slow pump can overheat a processor in seconds.
  function Controls($hws) { foreach ($hw in $hws) { foreach ($s in $hw.Sensors) { if ($null -eq $s.Control -or [string]$s.SensorType -ne 'Control' -or $s.Name -match 'pump|aio') { continue }
    $rpm = $hw.Sensors | Where-Object { [string]$_.SensorType -eq 'Fan' -and ($_.Index -eq $s.Index -or $_.Name -eq $s.Name) } | Select-Object -First 1; if ($rpm -and $rpm.Name -match 'pump|aio') { continue }
    [pscustomobject]@{ id = [string]$s.Identifier; name = if ($rpm -and $rpm.Name) { $rpm.Name } else { $s.Name }; gpu = ([string]$hw.HardwareType -match '^Gpu'); part = $hw.Name; rpm = if ($rpm -and $null -ne $rpm.Value) { [math]::Round([double]$rpm.Value) } else { $null }; pct = if ($null -ne $s.Value) { [math]::Round([double]$s.Value) } else { $null }; control = $s.Control } } } }
  function Show($list, $cpu, $gpu, $hot) { Emit ([ordered]@{ admin = $true; driver = $driver; cpu = $cpu; gpu = $gpu; hot = $hot; fans = @($list | ForEach-Object { [ordered]@{ id = $_.id; name = $_.name; gpu = $_.gpu; part = $_.part; rpm = $_.rpm; pct = $_.pct; held = $touched.ContainsKey($_.id) } }) }) }
  $hws = @(All); Start-Sleep -Milliseconds 400; $hws = @(All)
  $cpu = Temp $hws '^Cpu' @('^CPU Package', 'Tctl|Tdie', '^Core Max', 'Core'); $gpu = Temp $hws '^Gpu' @('^GPU Core', 'Core')
  if ($Action -eq 'list') { Show @(Controls $hws) $cpu $gpu $false; exit }
  $plan = @{}; $line = [Console]::In.ReadLineAsync(); $hot = $false; $blind = 0
  while ($true) {
    while ($line.Wait(0)) {
      if ($null -eq $line.Result) { return }
      try { $j = ConvertFrom-Json $line.Result; $next = @{}; foreach ($x in $j.PSObject.Properties) { $next[$x.Name] = $x.Value }; $plan = $next } catch { }
      $line = [Console]::In.ReadLineAsync()
    }
    if (-not (Get-Process -Id $ParentPid -ErrorAction SilentlyContinue)) { return }
    $hws = @(All); $cpu = Temp $hws '^Cpu' @('^CPU Package', 'Tctl|Tdie', '^Core Max', 'Core'); $gpu = Temp $hws '^Gpu' @('^GPU Core', 'Core')
    $top = (@(@($cpu, $gpu) | Where-Object { $null -ne $_ }) | Measure-Object -Maximum).Maximum
    if ($null -eq $top) { if (++$blind -ge 2) { Back; Emit @{ stopped = 'blind' }; return } } else { $blind = 0; if ($top -ge $HOT) { $hot = $true } elseif ($top -le $COOL) { $hot = $false } }
    $list = @(Controls $hws)
    foreach ($c in $list) {
      $w = Want $plan[$c.id] $cpu $gpu $hot
      if ($null -eq $w) { if ($touched.ContainsKey($c.id)) { try { $c.control.SetDefault() } catch { }; $touched.Remove($c.id) } }
      else { $touched[$c.id] = $c.control; $c.control.SetSoftware([float][math]::Min($c.control.MaxSoftwareValue, [math]::Max($c.control.MinSoftwareValue, $w))) }
    }
    Show $list $cpu $gpu $hot
    for ($i = 0; $i -lt 8 -and -not $line.IsCompleted; $i++) { Start-Sleep -Milliseconds 250 }
  }
} catch { $e = $_.Exception; while ($e.InnerException) { $e = $e.InnerException }; Emit @{ error = $e.Message; admin = $admin } }
finally { Back; if ($pc) { try { $pc.Close() } catch { } }; if ($private) { Remove-Item -LiteralPath $private -Recurse -Force -ErrorAction SilentlyContinue } }
