# What RigWingman itself uses right now: this app and the small helpers it started, and nothing else. Only numbers and the helpers' kinds leave this script.
param([Parameter(Mandatory = $true)][int]$Id)
$env:SystemRoot = [IO.Path]::GetDirectoryName([Environment]::SystemDirectory); $env:ProgramFiles = [Environment]::GetFolderPath('ProgramFiles'); $env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
function Mine {
  $all = @(Get-CimInstance Win32_Process -Property ProcessId, ParentProcessId, Name, CommandLine, CreationDate, WorkingSetSize, KernelModeTime, UserModeTime)
  $keep = @{}; $root = $all | Where-Object { $_.ProcessId -eq $Id } | Select-Object -First 1; if (-not $root) { return @{} }
  $todo = New-Object System.Collections.Queue; $todo.Enqueue($root)
  while ($todo.Count) { $p = $todo.Dequeue(); $keep[[int]$p.ProcessId] = $p; foreach ($c in $all) { if ($c.ParentProcessId -eq $p.ProcessId -and -not $keep.ContainsKey([int]$c.ProcessId) -and $c.CreationDate -ge $p.CreationDate) { $todo.Enqueue($c) } } }
  # This measuring script is gone in a second, so it does not count. Games and launchers that were started from here are not ours either.
  $keep.Remove([int]$PID); foreach ($k in @($keep.Keys)) { if ($k -ne $Id -and $keep[$k].Name -ne $root.Name -and $keep[$k].Name -notin 'powershell.exe', 'conhost.exe', 'PresentMon.exe') { $keep.Remove($k) } }
  $keep
}
$a = Mine; $t = [Diagnostics.Stopwatch]::StartNew(); Start-Sleep -Milliseconds 2500; $b = Mine; $secs = $t.Elapsed.TotalSeconds
# The same number Task Manager shows: memory that belongs to this process alone.
$own = @{}; try { $f = (@($b.Keys) | ForEach-Object { "IDProcess=$_" }) -join ' OR '; foreach ($x in Get-CimInstance -Query "SELECT IDProcess, WorkingSetPrivate FROM Win32_PerfRawData_PerfProc_Process WHERE $f") { $own[[int]$x.IDProcess] = [double]$x.WorkingSetPrivate } } catch { }
$cores = [Environment]::ProcessorCount; $rows = @()
foreach ($k in $b.Keys) {
  $p = $b[$k]; $mem = if ($own[$k]) { $own[$k] } else { [double]$p.WorkingSetSize }; $cpu = 0
  if ($a.ContainsKey($k)) { $cpu = (([double]$p.KernelModeTime + [double]$p.UserModeTime) - ([double]$a[$k].KernelModeTime + [double]$a[$k].UserModeTime)) / 1e7 / $secs / $cores * 100 }
  $line = [string]$p.CommandLine
  $kind = if ($p.Name -eq 'PresentMon.exe') { 'fps' } elseif ($line -match 'sensors\.ps1') { 'temps' } elseif ($line -match 'play\.ps1') { 'games' } elseif ($line -match 'fans\.ps1') { 'fans' } elseif ($line -match 'vpn\.ps1') { 'vpn' } elseif ($p.Name -in 'powershell.exe', 'conhost.exe') { 'helper' } elseif ($line -match '--utility-sub-type=node') { 'brain' } else { 'app' }
  $rows += [ordered]@{ kind = $kind; mb = [Math]::Round($mem / 1MB, 1); cpu = [Math]::Round([Math]::Max(0, $cpu), 2) }
}
[ordered]@{ rows = @($rows); totalGB = [Math]::Round((Get-CimInstance Win32_ComputerSystem -Property TotalPhysicalMemory).TotalPhysicalMemory / 1GB, 1) } | ConvertTo-Json -Depth 4 -Compress
