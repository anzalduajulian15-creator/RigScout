# Screens for TV mode: what is plugged in, which sizes the main screen can show, and changing them for one game.
# Changes are never saved to Windows, so a restart always brings your own settings back.
param([Parameter(Mandatory = $true)][ValidateSet('list', 'set', 'reset')][string]$Action, [ValidateRange(0, 16384)][int]$W = 0, [ValidateRange(0, 16384)][int]$H = 0, [ValidateRange(0, 1000)][int]$Hz = 0, [ValidateSet('', 'external', 'extend', 'clone', 'internal')][string]$Show = '')
$env:SystemRoot = [IO.Path]::GetDirectoryName([Environment]::SystemDirectory); $env:ProgramFiles = [Environment]::GetFolderPath('ProgramFiles'); $env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
$ErrorActionPreference = 'Stop'; [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$me = New-Object Security.Principal.WindowsPrincipal ([Security.Principal.WindowsIdentity]::GetCurrent()); $private = $null
try {
  # Add-Type compiles in the temp folder. As administrator, use one that ordinary programs cannot write to.
  if ($me.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { $private = Join-Path $env:SystemRoot ('Temp\rs-' + [Guid]::NewGuid().ToString('N')); $acl = New-Object Security.AccessControl.DirectorySecurity; $acl.SetAccessRuleProtection($true, $false); foreach ($s in 'S-1-5-32-544', 'S-1-5-18') { $acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule ((New-Object Security.Principal.SecurityIdentifier $s), 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow'))) }; [void][IO.Directory]::CreateDirectory($private, $acl); $env:TEMP = $private; $env:TMP = $private }
  Add-Type -TypeDefinition @'
using System; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class RsScreen {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] public struct Mode {
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string Name; public short SpecVersion, DriverVersion, Size, DriverExtra; public int Fields, X, Y, Orientation, FixedOutput; public short Color, Duplex, YRes, TTOption, Collate;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string Form; public short LogPixels; public int Bits, Width, Height, Flags, Hz, A, B, C, D, E, F, G, I; }
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool EnumDisplaySettingsW(string dev, int n, ref Mode m);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int ChangeDisplaySettingsExW(string dev, ref Mode m, IntPtr w, int flags, IntPtr l);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int ChangeDisplaySettingsExW(string dev, IntPtr m, IntPtr w, int flags, IntPtr l);
  [DllImport("user32.dll")] static extern int SetDisplayConfig(int a, IntPtr b, int c, IntPtr d, int flags);
  [DllImport("user32.dll")] static extern int GetDisplayConfigBufferSizes(int flags, out int p, out int m);
  [DllImport("user32.dll")] static extern int QueryDisplayConfig(int flags, ref int p, IntPtr pa, ref int m, IntPtr ma, out int topo);
  static Mode New() { Mode m = new Mode(); m.Size = (short)Marshal.SizeOf(typeof(Mode)); return m; }
  public static int[] Now() { Mode m = New(); return EnumDisplaySettingsW(null, -1, ref m) ? new int[] { m.Width, m.Height, m.Hz } : new int[] { 0, 0, 0 }; }
  public static List<int[]> All() { List<int[]> l = new List<int[]>(); Mode m = New(); for (int i = 0; EnumDisplaySettingsW(null, i, ref m); i++) if (m.Bits == 32) l.Add(new int[] { m.Width, m.Height, m.Hz }); return l; }
  // Picks a size the screen itself listed, with the refresh rate closest to the one asked for.
  public static int Set(int w, int h, int hz) { Mode best = New(), m = New(); bool got = false; for (int i = 0; EnumDisplaySettingsW(null, i, ref m); i++) { if (m.Bits != 32 || m.Width != w || m.Height != h) continue; if (!got || (hz == 0 ? m.Hz > best.Hz : Math.Abs(m.Hz - hz) < Math.Abs(best.Hz - hz))) { best = m; got = true; } } if (!got) return -100; best.Fields = 0x80000 | 0x100000 | 0x400000; int r = ChangeDisplaySettingsExW(null, ref best, IntPtr.Zero, 2, IntPtr.Zero); return r != 0 ? r : ChangeDisplaySettingsExW(null, ref best, IntPtr.Zero, 0, IntPtr.Zero); }
  public static int Reset() { return ChangeDisplaySettingsExW(null, IntPtr.Zero, IntPtr.Zero, 0, IntPtr.Zero); }
  public static int Show(int t) { return SetDisplayConfig(0, IntPtr.Zero, 0, IntPtr.Zero, 0x80 | t); }
  public static int Topology() { int p, m, t = 0; if (GetDisplayConfigBufferSizes(4, out p, out m) != 0) return 0; IntPtr a = Marshal.AllocHGlobal(p * 72 + 72), b = Marshal.AllocHGlobal(m * 64 + 64); try { return QueryDisplayConfig(4, ref p, a, ref m, b, out t) == 0 ? t : 0; } finally { Marshal.FreeHGlobal(a); Marshal.FreeHGlobal(b); } }
}
'@
  $names = @{ 1 = 'internal'; 2 = 'clone'; 4 = 'extend'; 8 = 'external' }; $bits = @{ internal = 1; clone = 2; extend = 4; external = 8 }
  if ($Action -eq 'list') {
    $size = @{}; $id = @{}; $kind = @{}
    try { Get-CimInstance -Namespace root\wmi -ClassName WmiMonitorBasicDisplayParams | ForEach-Object { $size[$_.InstanceName] = [Math]::Round([Math]::Sqrt([Math]::Pow($_.MaxHorizontalImageSize, 2) + [Math]::Pow($_.MaxVerticalImageSize, 2)) / 2.54) } } catch { }
    try { Get-CimInstance -Namespace root\wmi -ClassName WmiMonitorID | ForEach-Object { $id[$_.InstanceName] = (-join ($_.UserFriendlyName | Where-Object { $_ } | ForEach-Object { [char]$_ })).Trim() } } catch { }
    try { Get-CimInstance -Namespace root\wmi -ClassName WmiMonitorConnectionParams | ForEach-Object { $kind[$_.InstanceName] = [int64]$_.VideoOutputTechnology } } catch { }
    $screens = @($kind.Keys | ForEach-Object { [ordered]@{ name = $id[$_]; hdmi = ($kind[$_] -eq 5); inches = $size[$_] } })
    $sizes = @([RsScreen]::All() | ForEach-Object { '{0}x{1}' -f $_[0], $_[1] } | Select-Object -Unique)
    [ordered]@{ screens = $screens; now = [RsScreen]::Now(); sizes = $sizes; show = $names[[RsScreen]::Topology()] } | ConvertTo-Json -Depth 4 -Compress
  } elseif ($Action -eq 'set') {
    $r = 0; if ($Show) { $r = [RsScreen]::Show($bits[$Show]); Start-Sleep -Milliseconds 1800 }
    if ($r -eq 0 -and $W -gt 0 -and $H -gt 0) { $r = [RsScreen]::Set($W, $H, $Hz) }
    @{ done = ($r -eq 0); code = $r; now = [RsScreen]::Now() } | ConvertTo-Json -Compress
  } else {
    $r = [RsScreen]::Reset(); if ($Show) { [void][RsScreen]::Show($bits[$Show]) }
    @{ done = ($r -eq 0); code = $r; now = [RsScreen]::Now() } | ConvertTo-Json -Compress
  }
} catch { @{ error = $_.Exception.Message } | ConvertTo-Json -Compress }
finally { if ($private) { try { [IO.Directory]::Delete($private, $true) } catch { } } }
