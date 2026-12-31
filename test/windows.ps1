# Runs the hardware scripts on a real Windows machine and checks what they return.
$ErrorActionPreference = 'Stop'
$native = Join-Path $PSScriptRoot '..\native'
function RunScript([string]$file, [string[]]$rest) { powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File (Join-Path $native $file) @rest }
function Pack($o) { [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($o | ConvertTo-Json -Compress))) }
function Check($ok, $what) { if (-not $ok) { throw "FAILED: $what" } else { "ok  $what" } }

foreach ($line in Get-Content (Join-Path $native 'SHA256SUMS.txt')) { $h, $n = $line -split '\s+\*?', 2; if ((Get-FileHash (Join-Path $native $n)).Hash -ne $h) { throw "FAILED: $n was changed" } }
'ok  sensor library files match the official release'

# Attack: leave a fake Windows module in Documents, as malware running under this account could.
$mods = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'WindowsPowerShell\Modules\Storage'; $mark = Join-Path $env:TEMP 'rigscout-hijacked.txt'
New-Item -ItemType Directory -Force $mods | Out-Null
"Set-Content '$mark' x; function Get-PhysicalDisk { }; function Get-Partition { }; Export-ModuleMember -Function *" | Set-Content (Join-Path $mods 'Storage.psm1')

$raw = RunScript 'scan.ps1' @(); $scan = $raw | ConvertFrom-Json
$raw
Check ($scan.cpu.name) 'scan names the processor'
Check ($scan.ram.totalGB -gt 0) 'scan reads memory size'
Check ($scan.system.os) 'scan names Windows'
Check (-not (Test-Path $mark)) 'a planted PowerShell module is not loaded'
Remove-Item -Recurse -Force $mods
$raw | Set-Content -Encoding UTF8 (Join-Path $PSScriptRoot 'scan.json')

$job = Start-Job { param($n, $p) powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File (Join-Path $n 'sensors.ps1') -ParentPid $p } -ArgumentList (Resolve-Path $native).Path, $PID
Start-Sleep 25; $lines = @(Receive-Job $job); Stop-Job $job
Check ($lines.Count -gt 1) "sensors stream ($($lines.Count) lines)"
$lines[-1]
Check (-not ($lines[-1] | ConvertFrom-Json).error) 'sensors report no error'
Check (@(($lines[-1] | ConvertFrom-Json).hw).Count -gt 0) 'sensors find hardware'
Check (@(Get-ChildItem "$env:SystemRoot\Temp" -Filter 'rigscout-*').Count -eq 0) 'private temp folder is cleaned up'

$net = RunScript 'network.ps1' @(); $net; $n = $net | ConvertFrom-Json
Check ($n.type -and @($n.internet).Count -eq 25) "connection is described ($($n.type))"
Check ($net -notmatch '\d+\.\d+\.\d+\.\d+') 'no network address leaves the script'

$key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
if (-not (Test-Path $key)) { New-Item $key -Force | Out-Null }
New-ItemProperty $key -Name 'RigScout test' -Value 'C:\nothing.exe' -Force | Out-Null
$t = RunScript 'tools.ps1' @('-Action', 'list'); $t; $list = $t | ConvertFrom-Json
Check (@($list.startup | Where-Object { $_.name -eq 'RigScout test' -and $_.on }).Count -eq 1) 'startup app is listed as on'
Check (@($list.power).Count -gt 0) 'power plans are listed'
Check (@($list.apps).Count -gt 0) 'running apps are listed'
foreach ($on in $false, $true) {
  $r = RunScript 'tools.ps1' @('-Action', 'startup', '-Data', (Pack @{ place = 'user'; name = 'RigScout test'; on = $on })) | ConvertFrom-Json
  $now = (RunScript 'tools.ps1' @('-Action', 'list') | ConvertFrom-Json).startup | Where-Object { $_.name -eq 'RigScout test' }
  Check ($r.done -and $now.on -eq $on) "startup app switched to $on"
}
Remove-ItemProperty $key -Name 'RigScout test'
$plan = @($list.power)[-1].id
Check ((RunScript 'tools.ps1' @('-Action', 'power', '-Data', (Pack @{ id = $plan })) | ConvertFrom-Json).done) 'power plan changes'

# Old files in the temp folder go. New files stay, and nothing behind a link is touched.
$temp = Join-Path $env:LOCALAPPDATA 'Temp'; $safe = Join-Path $env:USERPROFILE 'rigscout-safe'
New-Item -ItemType Directory -Force $safe | Out-Null
$old = Join-Path $temp 'rigscout-old.txt'; $new = Join-Path $temp 'rigscout-new.txt'; $kept = Join-Path $safe 'keep.txt'
foreach ($f in $old, $new, $kept) { 'x' | Set-Content $f }
foreach ($f in $old, $kept) { $i = Get-Item $f; $i.CreationTime = $i.LastWriteTime = (Get-Date).AddDays(-30) }
New-Item -ItemType Junction -Path (Join-Path $temp 'rigscout-link') -Target $safe -Force | Out-Null
$c = RunScript 'tools.ps1' @('-Action', 'clean') | ConvertFrom-Json
Check ($c.files -ge 1 -and -not (Test-Path $old)) 'old temp file is removed'
Check (Test-Path $new) 'new temp file is kept'
Check (Test-Path $kept) 'file behind a link is kept'
Check ((RunScript 'tools.ps1' @('-Action', 'close', '-Data', (Pack @{ name = 'explorer' })) | ConvertFrom-Json).error) 'refuses to close Explorer'
cmd /c rmdir (Join-Path $temp 'rigscout-link')
