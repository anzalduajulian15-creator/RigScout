# Streams one JSON line of live sensor values every two seconds, or less often while nobody is looking. Reads only; never changes fan or clock settings.
param([Parameter(Mandatory = $true)][int]$ParentPid, [string]$Pace)
# Only load modules that ship with Windows, never ones another program left in the user's Documents.
$env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
function Emit($o) { [Console]::Out.WriteLine(($o | ConvertTo-Json -Depth 6 -Compress)); [Console]::Out.Flush() }
$private = $null
try {
  $me = New-Object Security.Principal.WindowsPrincipal ([Security.Principal.WindowsIdentity]::GetCurrent())
  if ($me.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    # Add-Type compiles in the temp folder. As administrator, use one that ordinary programs cannot write to.
    $acl = New-Object Security.AccessControl.DirectorySecurity
    $acl.SetAccessRuleProtection($true, $false)
    foreach ($sid in 'S-1-5-32-544', 'S-1-5-18') { $acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule (New-Object Security.Principal.SecurityIdentifier $sid), 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow')) }
    $private = Join-Path $env:SystemRoot ('Temp\rigscout-' + [guid]::NewGuid().ToString('N'))
    [void][IO.Directory]::CreateDirectory($private, $acl)
    $env:TEMP = $private; $env:TMP = $private
  }
  # The library was built against slightly different support files than Windows PowerShell loads,
  # so answer those lookups from this folder by file name.
  Add-Type -TypeDefinition @'
using System;
using System.IO;
using System.Reflection;
public static class RigLoader {
  static string dir;
  public static Assembly Start(string folder) {
    dir = folder;
    AppDomain.CurrentDomain.AssemblyResolve += Find;
    return Assembly.UnsafeLoadFrom(Path.Combine(dir, "LibreHardwareMonitorLib.dll"));
  }
  static Assembly Find(object sender, ResolveEventArgs e) {
    string p = Path.Combine(dir, new AssemblyName(e.Name).Name + ".dll");
    return File.Exists(p) ? Assembly.UnsafeLoadFrom(p) : null;
  }
}
'@
  $asm = [RigLoader]::Start($PSScriptRoot)
  $pc = [Activator]::CreateInstance($asm.GetType('LibreHardwareMonitor.Hardware.Computer'))
  $pc.IsCpuEnabled = $true; $pc.IsGpuEnabled = $true; $pc.IsMemoryEnabled = $true
  $pc.IsMotherboardEnabled = $true; $pc.IsStorageEnabled = $true
  $pc.Open()
  if ($private) { try { [IO.Directory]::Delete($private, $true) } catch { } }
} catch {
  $e = $_.Exception; while ($e.InnerException) { $e = $e.InnerException }
  Emit @{ error = $e.Message }; exit 1
}
$driver = $null
try { $driver = [bool]$asm.GetType('LibreHardwareMonitor.PawnIo.PawnIo').GetProperty('IsInstalled').GetValue($null, $null) } catch { }
$want = 'Temperature', 'Load', 'Fan', 'Clock', 'Power', 'SmallData', 'Data', 'Level'
function ReadSensors($hw) {
  foreach ($s in $hw.Sensors) {
    $t = [string]$s.SensorType
    if ($want -notcontains $t -or $null -eq $s.Value) { continue }
    $v = [double]$s.Value
    if ([double]::IsNaN($v) -or [double]::IsInfinity($v)) { continue }
    [ordered]@{ t = $t; n = $s.Name; v = [math]::Round($v, 2) }
  }
}
$i = 0; $drives = [Diagnostics.Stopwatch]::StartNew(); $first = $true
try {
  while (Get-Process -Id $ParentPid -ErrorAction SilentlyContinue) {
    $wake = $first -or $drives.ElapsedMilliseconds -ge 30000; if ($wake) { $drives.Restart(); $first = $false }
    $list = @(foreach ($hw in $pc.Hardware) {
      $type = [string]$hw.HardwareType
      try {
        # Drives change slowly and waking them often is unkind, so read them every 30 seconds.
        if ($type -ne 'Storage' -or $wake) { $hw.Update() }
        $all = @(ReadSensors $hw)
        foreach ($sub in $hw.SubHardware) { $sub.Update(); $all += @(ReadSensors $sub) }
        [ordered]@{ type = $type; name = $hw.Name; sensors = $all }
      } catch { }
    })
    Emit ([ordered]@{ driver = $driver; hw = $list })
    $i++
    $gap = 2000; if ($Pace) { try { $n = 0; if ([int]::TryParse([IO.File]::ReadAllText($Pace).Trim(), [ref]$n)) { $gap = [math]::Min(10000, [math]::Max(2000, $n)) } } catch { } }
    # Short naps, so a change of pace is noticed quickly.
    for ($t = 0; $t -lt $gap; $t += 1000) { Start-Sleep -Milliseconds 1000; if ($Pace -and $gap -gt 2000 -and $t -ge 1000) { try { if ([IO.File]::ReadAllText($Pace).Trim() -eq '2000') { break } } catch { } } }
  }
} finally { $pc.Close() }
