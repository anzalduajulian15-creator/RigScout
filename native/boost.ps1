# A small overclock for NVIDIA cards through NVIDIA's own management library. It lasts only while this script runs:
# it is undone when RigWingman closes, when the card gets hot, or when Windows restarts.
param([Parameter(Mandatory = $true)][ValidateSet('check', 'on')][string]$Action, [int]$ParentPid)
$env:SystemRoot = [IO.Path]::GetDirectoryName([Environment]::SystemDirectory); $env:ProgramFiles = [Environment]::GetFolderPath('ProgramFiles'); $env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
$ErrorActionPreference = 'Stop'; [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
function Emit($o) { [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress)); [Console]::Out.Flush() }
$private = $null; $dev = [IntPtr]::Zero; $was = $null; $changed = $false; $started = $false
$me = New-Object Security.Principal.WindowsPrincipal ([Security.Principal.WindowsIdentity]::GetCurrent()); $admin = $me.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
try {
  $dll = Join-Path $env:SystemRoot 'System32\nvml.dll'
  if (-not [IO.File]::Exists($dll)) { Emit @{ card = $false; admin = $admin }; exit }
  if ($admin) {
    # Add-Type compiles in the temp folder. As administrator, use one that ordinary programs cannot write to.
    $acl = New-Object Security.AccessControl.DirectorySecurity; $acl.SetAccessRuleProtection($true, $false)
    foreach ($sid in 'S-1-5-32-544', 'S-1-5-18') { $acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule (New-Object Security.Principal.SecurityIdentifier $sid), 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow')) }
    $private = Join-Path $env:SystemRoot ('Temp\rigscout-' + [guid]::NewGuid().ToString('N')); [void][IO.Directory]::CreateDirectory($private, $acl); $env:TEMP = $private; $env:TMP = $private
  }
  Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices; using System.Text;
[StructLayout(LayoutKind.Sequential)] public struct NvOffset { public uint version; public int type; public int pstate; public int offset; public int min; public int max; }
public static class Nv {
  const string D = "nvml.dll";
  [DefaultDllImportSearchPaths(DllImportSearchPath.System32), DllImport(D)] public static extern int nvmlInit_v2();
  [DefaultDllImportSearchPaths(DllImportSearchPath.System32), DllImport(D)] public static extern int nvmlShutdown();
  [DefaultDllImportSearchPaths(DllImportSearchPath.System32), DllImport(D)] public static extern int nvmlDeviceGetHandleByIndex_v2(uint i, out IntPtr d);
  [DefaultDllImportSearchPaths(DllImportSearchPath.System32), DllImport(D, CharSet = CharSet.Ansi)] public static extern int nvmlDeviceGetName(IntPtr d, StringBuilder s, uint n);
  [DefaultDllImportSearchPaths(DllImportSearchPath.System32), DllImport(D)] public static extern int nvmlDeviceGetTemperature(IntPtr d, int sensor, out uint t);
  [DefaultDllImportSearchPaths(DllImportSearchPath.System32), DllImport(D)] public static extern int nvmlDeviceGetPowerManagementLimit(IntPtr d, out uint mw);
  [DefaultDllImportSearchPaths(DllImportSearchPath.System32), DllImport(D)] public static extern int nvmlDeviceGetPowerManagementLimitConstraints(IntPtr d, out uint min, out uint max);
  [DefaultDllImportSearchPaths(DllImportSearchPath.System32), DllImport(D)] public static extern int nvmlDeviceSetPowerManagementLimit(IntPtr d, uint mw);
  [DefaultDllImportSearchPaths(DllImportSearchPath.System32), DllImport(D)] public static extern int nvmlDeviceGetClockOffsets(IntPtr d, ref NvOffset o);
  [DefaultDllImportSearchPaths(DllImportSearchPath.System32), DllImport(D)] public static extern int nvmlDeviceSetClockOffsets(IntPtr d, ref NvOffset o);
  public static NvOffset Make(int mhz) { NvOffset o = new NvOffset(); o.version = (uint)Marshal.SizeOf(typeof(NvOffset)) | (1u << 24); o.type = 0; o.pstate = 0; o.offset = mhz; return o; }
}
'@
  if ([Nv]::nvmlInit_v2()) { Emit @{ card = $false; admin = $admin }; exit }; $started = $true
  if ([Nv]::nvmlDeviceGetHandleByIndex_v2(0, [ref]$dev)) { Emit @{ card = $false; admin = $admin }; exit }
  $name = New-Object Text.StringBuilder 96; [void][Nv]::nvmlDeviceGetName($dev, $name, 96)
  $o = [Nv]::Make(0); $canClock = $false; try { $canClock = [Nv]::nvmlDeviceGetClockOffsets($dev, [ref]$o) -eq 0 -and $o.max -ge 75 } catch { }
  $now = [uint32]0; $lo = [uint32]0; $hi = [uint32]0; $canPower = ([Nv]::nvmlDeviceGetPowerManagementLimit($dev, [ref]$now) -eq 0) -and ([Nv]::nvmlDeviceGetPowerManagementLimitConstraints($dev, [ref]$lo, [ref]$hi) -eq 0) -and $hi -gt $now
  $info = [ordered]@{ card = $true; name = $name.ToString(); admin = $admin; clock = $canClock; power = $canPower; already = if ($canClock) { $o.offset } else { 0 }; watts = [math]::Round($now / 1000); maxWatts = [math]::Round($hi / 1000) }
  if ($Action -eq 'check') { Emit $info; exit }
  if (-not $admin) { throw 'Overclocking needs administrator access.' }
  if (-not $canClock -and -not $canPower) { throw 'This card or its driver does not allow changes. Update the NVIDIA driver, then try again.' }
  if ($canClock -and $o.offset -ne 0) { throw 'Another program is already overclocking this card. Turn that off first.' }
  $was = @{ mhz = 0; mw = $now }
  # Never above the limit the card's maker set, and never more than a tenth over normal.
  $mw = [uint32][math]::Min([double]$hi, [double]$now * 1.1); $did = @(); $changed = $true
  if ($canPower -and [Nv]::nvmlDeviceSetPowerManagementLimit($dev, $mw) -eq 0) { $did += 'power' } else { $mw = $now }
  if ($canClock) { $n = [Nv]::Make(75); if ([Nv]::nvmlDeviceSetClockOffsets($dev, [ref]$n) -eq 0) { $did += 'clock' } }
  if (-not $did.Count) { throw 'NVIDIA refused the change on this card.' }
  $info.on = $true; $info.mhz = if ($did -contains 'clock') { 75 } else { 0 }; $info.watts = [math]::Round($mw / 1000); Emit $info
  # RigWingman closes this script's input to switch the boost off.
  $line = [Console]::In.ReadLineAsync(); $hot = 0; $why = 'off'
  while ($true) {
    if ($line.Wait(2000)) { break }
    if (-not (Get-Process -Id $ParentPid -ErrorAction SilentlyContinue)) { break }
    $t = [uint32]0; if ([Nv]::nvmlDeviceGetTemperature($dev, 0, [ref]$t) -eq 0 -and $t -ge 83) { $hot++ } else { $hot = 0 }
    if ($hot -ge 3) { $why = 'hot'; break }
  }
  $n = [Nv]::Make(0); if ($canClock) { [void][Nv]::nvmlDeviceSetClockOffsets($dev, [ref]$n) }; if ($canPower) { [void][Nv]::nvmlDeviceSetPowerManagementLimit($dev, $was.mw) }; $changed = $false
  Emit @{ on = $false; why = $why }
} catch { Emit @{ error = $_.Exception.Message; admin = $admin } }
finally {
  if ($changed) { try { $n = [Nv]::Make(0); [void][Nv]::nvmlDeviceSetClockOffsets($dev, [ref]$n) } catch { }; try { if ($was) { [void][Nv]::nvmlDeviceSetPowerManagementLimit($dev, $was.mw) } } catch { } }
  if ($started) { [void][Nv]::nvmlShutdown() }; if ($private) { Remove-Item -LiteralPath $private -Recurse -Force -ErrorAction SilentlyContinue }
}
