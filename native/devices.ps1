# Lists the devices people play with, reads sound and mouse settings, and changes only what the user pressed a button for.
param([Parameter(Mandatory = $true)][ValidateSet('list', 'input', 'setinput', 'enable', 'radio', 'bluetooth')][string]$Action, [string]$Data)
$env:SystemRoot = [IO.Path]::GetDirectoryName([Environment]::SystemDirectory); $env:ProgramFiles = [Environment]::GetFolderPath('ProgramFiles'); $env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
$ErrorActionPreference = 'Stop'; [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$req = $null; if ($Data) { $req = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($Data)) | ConvertFrom-Json }
$native = @'
using System; using System.Runtime.InteropServices;
public static class RsIn {
  [DllImport("user32.dll", SetLastError = true)] public static extern bool SystemParametersInfo(uint a, uint b, ref int c, uint d);
  [DllImport("user32.dll", EntryPoint = "SystemParametersInfo", SetLastError = true)] public static extern bool SetValue(uint a, uint b, IntPtr c, uint d);
  [DllImport("user32.dll", EntryPoint = "SystemParametersInfo", SetLastError = true)] public static extern bool Ints(uint a, uint b, [In, Out] int[] c, uint d);
  [DllImport("user32.dll")] public static extern int GetSystemMetrics(int i);
  public static int Get(uint a) { int v = 0; if (!SystemParametersInfo(a, 0, ref v, 0)) throw new Exception("Windows did not answer"); return v; }
}
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMEnum { }
[InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("A95664D2-9614-4F35-A746-DE8DB63617E6")] interface IEnum { int NotImpl1(); [PreserveSig] int GetDefaultAudioEndpoint(int flow, int role, out IDev dev); }
[InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("D666063F-1587-4E43-81F1-B948E807363F")] interface IDev { [PreserveSig] int Activate(ref Guid id, int ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
[InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("5CDF2C82-841E-4546-9722-0CF74078229A")] interface IVol {
  int a(); int b(); int c(); int d(); [PreserveSig] int SetMasterVolumeLevelScalar(float f, ref Guid g); int f(); [PreserveSig] int GetMasterVolumeLevelScalar(out float f); int h(); int i(); int j(); int k(); [PreserveSig] int SetMute(bool m, ref Guid g); [PreserveSig] int GetMute(out bool m); }
public static class RsSound {
  static IVol Vol(int flow) { IDev d; if (((IEnum)new MMEnum()).GetDefaultAudioEndpoint(flow, flow == 1 ? 2 : 0, out d) != 0 || d == null) return null; Guid g = typeof(IVol).GUID; object o; return d.Activate(ref g, 23, IntPtr.Zero, out o) == 0 ? (IVol)o : null; }
  public static int[] Read(int flow) { IVol v = Vol(flow); if (v == null) return null; float f; bool m; v.GetMasterVolumeLevelScalar(out f); v.GetMute(out m); return new[] { (int)Math.Round(f * 100), m ? 1 : 0 }; }
  public static void Set(int flow, int pct) { IVol v = Vol(flow); if (v == null) throw new Exception("No such sound device"); Guid g = Guid.Empty; v.SetMasterVolumeLevelScalar(pct / 100f, ref g); v.SetMute(false, ref g); }
}
'@
function RadioList {
  # Bluetooth and Wi-Fi switches, as Windows Settings shows them.
  try {
    Add-Type -AssemblyName System.Runtime.WindowsRuntime; [void][Windows.Devices.Radios.Radio, Windows.System.Devices, ContentType = WindowsRuntime]
    $script:asTask = ([WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
    $t = $asTask.MakeGenericMethod([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]]).Invoke($null, @([Windows.Devices.Radios.Radio]::GetRadiosAsync())); if (-not $t.Wait(6000)) { return @() }; return @($t.Result)
  } catch { return @() }
}
switch ($Action) {
  'list' {
    $kinds = 'Bluetooth', 'HIDClass', 'Mouse', 'Keyboard', 'AudioEndpoint', 'Camera', 'Image', 'XnaComposite', 'XboxComposite', 'Net', 'MEDIA', 'USB', 'System', 'SoftwareComponent', 'Display'
    $all = @(Get-PnpDevice -PresentOnly -ErrorAction SilentlyContinue); $bt = @(Get-PnpDevice -Class Bluetooth -ErrorAction SilentlyContinue); $out = [ordered]@{ devices = @(); bluetooth = @(); bad = @(); radios = @(); adapter = $null; service = $null }
    $keys = '{83DA6326-97A6-4088-9453-A1923F573B29} 15', '{104EA319-6EE2-4701-BD47-8DDBF425BBE5} 2', 'DEVPKEY_Bluetooth_LastConnectedTime', '{83DA6326-97A6-4088-9453-A1923F573B29} 102'
    # Hands-free parts of a headset carry the battery level, so look there as well.
    $battery = @{}; foreach ($d in $all | Where-Object { $_.InstanceId -match '^(BTHENUM|BTHLE|BTHHFENUM|BTHLEDEVICE)' }) { try { $b = Get-PnpDeviceProperty -InstanceId $d.InstanceId -KeyName $keys[1] -ErrorAction Stop; if ($b.Type -ne 'Empty' -and $null -ne $b.Data -and $d.InstanceId -match '([0-9A-F]{12})(?![0-9A-F])') { $battery[$Matches[1]] = [int]$b.Data } } catch { } }
    foreach ($d in $bt) {
      if ($d.InstanceId -notmatch '^(BTHENUM\\DEV_|BTHLE\\DEV_)([0-9A-F]{12})') { continue }; $mac = $Matches[2]; $p = @{}
      foreach ($x in @(Get-PnpDeviceProperty -InstanceId $d.InstanceId -KeyName $keys -ErrorAction SilentlyContinue)) { if ($x.Type -ne 'Empty') { $p[$x.KeyName] = $x.Data } }
      $on = $p[$keys[0]]; $seen = $p[$keys[2]]; if (-not $seen) { $seen = $p['DEVPKEY_Device_LastArrivalDate'] }; if (-not $seen) { $seen = $p[$keys[3]] }
      $sha = [Security.Cryptography.SHA256]::Create(); $id = -join ($sha.ComputeHash([Text.Encoding]::ASCII.GetBytes("rigscout$mac"))[0..5] | ForEach-Object { $_.ToString('x2') })
      $kids = @($all | Where-Object { $_.InstanceId -match $mac } | ForEach-Object { [string]$_.Class } | Select-Object -Unique); $hw = ''; foreach ($k in $all) { if ($k.InstanceId -match $mac -and $k.InstanceId -match 'VID[&_][0-9A-F]+[&_]+PID[&_][0-9A-F]+') { $hw = $Matches[0]; break } }
      $out.bluetooth += [ordered]@{ id = $id; name = [string]$d.FriendlyName; on = [bool]$on; battery = $(if ($battery.ContainsKey($mac)) { $battery[$mac] } else { $p[$keys[1]] }); seen = $(if ($seen -is [datetime]) { $seen.ToUniversalTime().ToString('o') } else { $null }); kinds = $kids; hw = $hw; le = $d.InstanceId -like 'BTHLE*' }
    }
    foreach ($d in $all) {
      $c = [string]$d.Class; $code = [int]$d.ConfigManagerErrorCode
      if ($code -ne 0 -and $code -ne 45) { $out.bad += [ordered]@{ name = [string]$d.FriendlyName; class = $c; code = $code; hw = ($d.InstanceId -replace '\\[^\\]*$', ''); id = $d.InstanceId } }
      if ($c -in 'Mouse', 'Keyboard', 'AudioEndpoint', 'Camera', 'Image', 'XnaComposite', 'XboxComposite' -or ($c -eq 'HIDClass' -and $d.InstanceId -match '^(HID|USB|BTH)')) { $out.devices += [ordered]@{ name = [string]$d.FriendlyName; class = $c; hw = ($d.InstanceId -replace '\\[^\\]*$', ''); mic = $d.InstanceId -match '\{0\.0\.1\.' } }
    }
    $a = $bt | Where-Object { $_.InstanceId -match '^(USB|PCI|ACPI|SWD)\\' -and $_.Present } | Select-Object -First 1; if ($a) { $out.adapter = [ordered]@{ name = [string]$a.FriendlyName; code = [int]$a.ConfigManagerErrorCode; hw = ($a.InstanceId -replace '\\[^\\]*$', ''); id = $a.InstanceId } }
    $s = Get-Service bthserv -ErrorAction SilentlyContinue; if ($s) { $out.service = [string]$s.Status }
    foreach ($r in RadioList) { $out.radios += [ordered]@{ kind = [string]$r.Kind; state = [string]$r.State } }
    $out | ConvertTo-Json -Depth 5 -Compress
  }
  'input' {
    Add-Type -TypeDefinition $native; $m = New-Object int[] 3; [void][RsIn]::Ints(3, 0, $m, 0); $sk = (Get-ItemProperty 'HKCU:\Control Panel\Accessibility\StickyKeys' -ErrorAction SilentlyContinue).Flags
    $o = [ordered]@{ speed = [RsIn]::Get(0x70); accel = $m[2] -ne 0; lines = [RsIn]::Get(0x68); double = [int](Get-ItemProperty 'HKCU:\Control Panel\Mouse').DoubleClickSpeed; swap = [RsIn]::GetSystemMetrics(23) -ne 0; repeat = [RsIn]::Get(0x0A); delay = [RsIn]::Get(0x16); sticky = [bool]([int]$sk -band 4); mic = $null; sound = $null; micAllowed = $true }
    try { $v = [RsSound]::Read(1); if ($v) { $o.mic = [ordered]@{ level = $v[0]; muted = $v[1] -eq 1 } } } catch { }; try { $v = [RsSound]::Read(0); if ($v) { $o.sound = [ordered]@{ level = $v[0]; muted = $v[1] -eq 1 } } } catch { }
    foreach ($k in 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\microphone', 'HKCU:\Software\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\microphone', 'HKCU:\Software\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\microphone\NonPackaged') { if ((Get-ItemProperty $k -ErrorAction SilentlyContinue).Value -eq 'Deny') { $o.micAllowed = $false } }
    $o | ConvertTo-Json -Depth 4 -Compress
  }
  'setinput' {
    # 3 saves the change for the next sign-in and tells other programs about it.
    Add-Type -TypeDefinition $native; function Num($v, $lo, $hi) { $n = [int]$v; if ($n -lt $lo -or $n -gt $hi) { throw 'Out of range' }; $n }
    if ($null -ne $req.speed) { [void][RsIn]::SetValue(0x71, 0, [IntPtr](Num $req.speed 1 20), 3) }
    if ($null -ne $req.accel) { [void][RsIn]::Ints(4, 0, $(if ($req.accel) { [int[]](6, 10, 1) } else { [int[]](0, 0, 0) }), 3) }
    if ($null -ne $req.lines) { [void][RsIn]::SetValue(0x69, (Num $req.lines 1 20), [IntPtr]::Zero, 3) }
    if ($null -ne $req.double) { [void][RsIn]::SetValue(0x20, (Num $req.double 200 900), [IntPtr]::Zero, 3) }
    if ($null -ne $req.swap) { [void][RsIn]::SetValue(0x21, [uint32][bool]$req.swap, [IntPtr]::Zero, 3) }
    if ($null -ne $req.repeat) { [void][RsIn]::SetValue(0x0B, (Num $req.repeat 0 31), [IntPtr]::Zero, 3) }
    if ($null -ne $req.delay) { [void][RsIn]::SetValue(0x17, (Num $req.delay 0 3), [IntPtr]::Zero, 3) }
    if ($null -ne $req.sticky) {
      # Only the "press Shift five times" shortcut changes. Someone who uses Sticky Keys keeps it.
      $k = 'HKCU:\Control Panel\Accessibility\StickyKeys'; $f = [int](Get-ItemProperty $k).Flags; $f = if ($req.sticky) { $f -bor 4 } else { $f -band (-bnot 4) }; Set-ItemProperty $k Flags ([string]$f)
    }
    if ($null -ne $req.mic) { [RsSound]::Set(1, (Num $req.mic 0 100)) }; 'ok'
  }
  'enable' { $id = [string]$req.id; if (-not (Get-PnpDevice -InstanceId $id -ErrorAction SilentlyContinue)) { exit 11 }; Enable-PnpDevice -InstanceId $id -Confirm:$false; Start-Sleep 2; if ((Get-PnpDevice -InstanceId $id).ConfigManagerErrorCode -eq 0) { exit 10 }; exit 11 }
  'radio' {
    $kind = [string]$req.kind; if ($kind -notin 'Bluetooth', 'WiFi') { exit 20 }; $r = RadioList | Where-Object { [string]$_.Kind -eq $kind } | Select-Object -First 1; if (-not $r) { exit 11 }
    $t = $asTask.MakeGenericMethod([Windows.Devices.Radios.RadioAccessStatus]).Invoke($null, @($r.SetStateAsync('On'))); [void]$t.Wait(8000); Start-Sleep 1; if ([string]$r.State -eq 'On') { exit 10 }; exit 11
  }
  'bluetooth' { Set-Service bthserv -StartupType Manual; Restart-Service bthserv -Force; exit 10 }
}
