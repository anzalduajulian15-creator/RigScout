# Reads hardware details from Windows and prints one JSON object. Changes nothing.
# Only load modules that ship with Windows, never ones another program left in the user's Documents.
$env:SystemRoot = [IO.Path]::GetDirectoryName([Environment]::SystemDirectory); $env:ProgramFiles = [Environment]::GetFolderPath('ProgramFiles'); $env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$out = [ordered]@{ errors = @() }
function Section([string]$name, [scriptblock]$body) {
  try { $out[$name] = & $body } catch { $out[$name] = $null; $out.errors += ($name + ': ' + $_.Exception.Message) }
}
function IsoDate($d) { if ($d) { ([datetime]$d).ToString('yyyy-MM-dd') } else { $null } }

Section 'admin' {
  $p = New-Object Security.Principal.WindowsPrincipal ([Security.Principal.WindowsIdentity]::GetCurrent())
  $p.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}
Section 'system' {
  $s = Get-CimInstance Win32_ComputerSystem
  $o = Get-CimInstance Win32_OperatingSystem
  $chassis = @((Get-CimInstance Win32_SystemEnclosure).ChassisTypes)
  $battery = @(Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue).Count -gt 0
  $lapTypes = 8, 9, 10, 11, 12, 14, 30, 31, 32
  [ordered]@{
    maker = $s.Manufacturer; model = $s.Model; os = $o.Caption; build = $o.BuildNumber
    uptimeHours = [math]::Round(((Get-Date) - $o.LastBootUpTime).TotalHours, 1)
    laptop = [bool](@($chassis | Where-Object { $lapTypes -contains $_ }).Count -gt 0 -or ($battery -and $s.PCSystemType -eq 2))
  }
}
Section 'cpu' {
  $c = @(Get-CimInstance Win32_Processor)[0]
  [ordered]@{ name = ([string]$c.Name).Trim(); cores = $c.NumberOfCores; threads = $c.NumberOfLogicalProcessors; clockMHz = $c.MaxClockSpeed; socket = $c.SocketDesignation }
}
Section 'board' {
  $b = @(Get-CimInstance Win32_BaseBoard)[0]
  $f = @(Get-CimInstance Win32_BIOS)[0]
  [ordered]@{ maker = $b.Manufacturer; model = $b.Product; bios = $f.SMBIOSBIOSVersion; biosDate = (IsoDate $f.ReleaseDate) }
}
Section 'gpus' {
  # Win32_VideoController caps memory at 4 GB, so read the real size from the driver's registry key.
  $sizes = @{}
  $base = 'HKLM:\SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}'
  foreach ($k in @(Get-ChildItem $base -ErrorAction SilentlyContinue)) {
    try {
      $r = Get-ItemProperty -LiteralPath $k.PSPath -ErrorAction Stop
      $v = $r.'HardwareInformation.qwMemorySize'
      if ($r.DriverDesc -and $v) { $sizes[[string]$r.DriverDesc] = [double]$v }
    } catch { }
  }
  , @(Get-CimInstance Win32_VideoController | Where-Object { $_.PNPDeviceID -like 'PCI*' } | ForEach-Object {
    $n = [string]$_.Name
    $bytes = if ($sizes.ContainsKey($n)) { $sizes[$n] } else { [double]$_.AdapterRAM }
    [ordered]@{ name = $n; vramGB = [math]::Round($bytes / 1GB, 1); driver = $_.DriverVersion; driverDate = (IsoDate $_.DriverDate)
      width = $_.CurrentHorizontalResolution; height = $_.CurrentVerticalResolution; hz = $_.CurrentRefreshRate }
  })
}
Section 'ram' {
  $m = @(Get-CimInstance Win32_PhysicalMemory)
  $slots = (Get-CimInstance Win32_PhysicalMemoryArray | Measure-Object MemoryDevices -Sum).Sum
  [ordered]@{
    totalGB = [math]::Round(($m | Measure-Object Capacity -Sum).Sum / 1GB); slots = $slots
    sticks = @($m | ForEach-Object { [ordered]@{ gb = [math]::Round($_.Capacity / 1GB); rated = $_.Speed; running = $_.ConfiguredClockSpeed
      type = $_.SMBIOSMemoryType; maker = ([string]$_.Manufacturer).Trim(); part = ([string]$_.PartNumber).Trim(); slot = $_.DeviceLocator } })
  }
}
Section 'disks' {
  , @(Get-PhysicalDisk | ForEach-Object {
    $d = $_
    $w = $null
    try { $w = ($d | Get-StorageReliabilityCounter -ErrorAction Stop).Wear } catch { }
    [ordered]@{ id = [string]$d.DeviceId; name = $d.FriendlyName; media = [string]$d.MediaType; bus = [string]$d.BusType; sizeGB = [math]::Round($d.Size / 1e9); health = [string]$d.HealthStatus; wear = $w }
  })
}
Section 'volumes' {
  $sys = $env:SystemDrive
  , @(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | Where-Object { $_.Size } | ForEach-Object {
    $id = $_.DeviceID; $disk = $null
    try { $disk = [string](Get-Partition -DriveLetter $id[0] -ErrorAction Stop).DiskNumber } catch { }
    [ordered]@{ id = $id; label = $_.VolumeName; sizeGB = [math]::Round($_.Size / 1GB); freeGB = [math]::Round($_.FreeSpace / 1GB); system = ($id -eq $sys); disk = $disk }
  })
}
Section 'badDevices' {
  # 22 means a person switched the device off, and 45 means it is unplugged. Neither is a fault.
  , @(Get-CimInstance Win32_PnPEntity -Filter 'ConfigManagerErrorCode<>0' | Where-Object { $_.ConfigManagerErrorCode -notin 22, 45 } | ForEach-Object { [ordered]@{ name = $_.Name; code = $_.ConfigManagerErrorCode } })
}
# A port that can take an external graphics card: Thunderbolt or USB4.
Section 'fastPort' {
  [bool](@(Get-CimInstance Win32_PnPEntity -Filter "Name LIKE '%Thunderbolt%' OR Name LIKE '%USB4%'" | Where-Object { $_.DeviceID -match '^(PCI|USB4)\\' }).Count -gt 0)
}
Section 'events' {
  $since = (Get-Date).AddDays(-30)
  function CountEvents($filter) {
    $filter.LogName = 'System'; $filter.StartTime = $since
    try { @(Get-WinEvent -FilterHashtable $filter -MaxEvents 500 -ErrorAction Stop).Count } catch {
      if ($_.FullyQualifiedErrorId -like 'NoMatchingEventsFound*') { 0 } else { $null }
    }
  }
  [ordered]@{
    crashes = CountEvents @{ ProviderName = 'Microsoft-Windows-Kernel-Power'; Id = 41 }
    hardware = CountEvents @{ ProviderName = 'Microsoft-Windows-WHEA-Logger'; Level = 1, 2, 3 }
    disk = CountEvents @{ ProviderName = 'disk'; Id = 7, 51, 153 }
    gpuReset = CountEvents @{ ProviderName = 'Display'; Id = 4101 }
  }
}
Section 'steamPath' { try { (Get-ItemProperty 'HKCU:\Software\Valve\Steam' -ErrorAction Stop).SteamPath } catch { $null } }
$out | ConvertTo-Json -Depth 6 -Compress
