# Which anti-cheats live on this PC, and is the PawnIO driver here? It only looks at the list of Windows services. It changes nothing and never touches an anti-cheat.
$env:SystemRoot = [IO.Path]::GetDirectoryName([Environment]::SystemDirectory); $env:ProgramFiles = [Environment]::GetFolderPath('ProgramFiles'); $env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$at = 'HKLM:\SYSTEM\CurrentControlSet\Services\'
$known = [ordered]@{ vanguard = 'vgk', 'vgc'; faceit = 'FACEIT', 'FACEITService'; javelin = 'EAAntiCheat', 'EAAntiCheatService'; eac = 'EasyAntiCheat', 'EasyAntiCheat_EOS', 'EasyAntiCheatSys'; battleye = 'BEService', 'BEDaisy' }
$here = @(foreach ($k in $known.Keys) { foreach ($n in $known[$k]) { if (Test-Path -LiteralPath ($at + $n)) { $k; break } } })
$pawn = (Test-Path -LiteralPath ($at + 'PawnIO')) -or (Test-Path -LiteralPath 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\PawnIO')
$live = $false; try { $d = Get-CimInstance Win32_SystemDriver -Filter "Name='PawnIO'"; $live = [bool]($d -and $d.State -eq 'Running') } catch { }
[ordered]@{ here = @($here); pawn = [bool]$pawn; live = $live } | ConvertTo-Json -Depth 3 -Compress
