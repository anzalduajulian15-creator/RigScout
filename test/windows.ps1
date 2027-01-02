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

# Competition mode: the quiet reader leaves the processor, board and memory chips alone, and still knows how busy the PC is.
$job = Start-Job { param($n, $p) powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File (Join-Path $n 'sensors.ps1') -ParentPid $p -Light } -ArgumentList (Resolve-Path $native).Path, $PID
Start-Sleep 20; $lines = @(Receive-Job $job); Stop-Job $job; $lines[-1]; $q = $lines[-1] | ConvertFrom-Json
Check ($q.light -and @($q.hw | Where-Object { $_.type -in 'Motherboard', 'SuperIO', 'Storage' }).Count -eq 0 -and @(($q.hw | Where-Object type -eq 'Cpu').sensors).Count -eq 1 -and @(($q.hw | Where-Object type -eq 'Memory').sensors).Count -eq 2) 'the quiet reader uses no extra driver'
$rv = RunScript 'rivals.ps1' @(); $rv; $rj = $rv | ConvertFrom-Json; Check (-not $rj.pawn -and @($rj.here).Count -eq 0) 'a PC without anti-cheats says so'
New-Item 'HKLM:\SYSTEM\CurrentControlSet\Services\FACEIT' -Force | Out-Null; $rj = RunScript 'rivals.ps1' @() | ConvertFrom-Json; Remove-Item 'HKLM:\SYSTEM\CurrentControlSet\Services\FACEIT' -Recurse -Force; Check (@($rj.here)[0] -eq 'faceit') 'an installed anti-cheat is noticed'

$net = RunScript 'network.ps1' @(); $net; $n = $net | ConvertFrom-Json
Check ($n.type -and @($n.internet).Count -eq 25) "connection is described ($($n.type))"
Check ($net -notmatch '\d+\.\d+\.\d+\.\d+') 'no network address leaves the script'

$key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
if (-not (Test-Path $key)) { New-Item $key -Force | Out-Null }
New-ItemProperty $key -Name 'RigWingman test' -Value 'C:\nothing.exe' -Force | Out-Null
$t = RunScript 'tools.ps1' @('-Action', 'list'); $t; $list = $t | ConvertFrom-Json
Check (@($list.startup | Where-Object { $_.name -eq 'RigWingman test' -and $_.on }).Count -eq 1) 'startup app is listed as on'
Check (@($list.power).Count -gt 0) 'power plans are listed'
Check (@($list.apps).Count -gt 0) 'running apps are listed'
foreach ($on in $false, $true) {
  $r = RunScript 'tools.ps1' @('-Action', 'startup', '-Data', (Pack @{ place = 'user'; name = 'RigWingman test'; on = $on })) | ConvertFrom-Json
  $now = (RunScript 'tools.ps1' @('-Action', 'list') | ConvertFrom-Json).startup | Where-Object { $_.name -eq 'RigWingman test' }
  Check ($r.done -and $now.on -eq $on) "startup app switched to $on"
}
Remove-ItemProperty $key -Name 'RigWingman test'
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

# A stand-in game, registered the way GOG does it, plus entries that must be left alone.
$game = 'C:\RigScoutTest\Hades'; New-Item -ItemType Directory -Force $game | Out-Null
Add-Type -OutputAssembly "$game\HadesTest.exe" -OutputType WindowsApplication -ReferencedAssemblies System.Windows.Forms, System.Drawing -TypeDefinition (Get-Content -Raw (Join-Path $PSScriptRoot 'game.cs'))
$gog = 'HKLM:\SOFTWARE\WOW6432Node\GOG.com\Games\1'; New-Item $gog -Force | Out-Null
foreach ($v in @{ gameID = '1'; gameName = 'Hades'; path = $game; exe = "$game\HadesTest.exe" }.GetEnumerator()) { New-ItemProperty $gog -Name $v.Key -Value $v.Value -Force | Out-Null }
$epic = "$env:ProgramData\Epic\EpicGamesLauncher\Data\Manifests"; New-Item -ItemType Directory -Force $epic | Out-Null
@{ AppName = 'Sugar'; DisplayName = 'Rocket League'; InstallLocation = 'C:\nowhere'; LaunchExecutable = 'x.exe'; CatalogNamespace = 'ns'; CatalogItemId = 'ci'; MainGameAppName = 'Sugar'; AppCategories = @('public', 'games') } | ConvertTo-Json | Set-Content "$epic\a.item"
@{ AppName = 'Pack'; DisplayName = 'An add-on'; MainGameAppName = 'Sugar'; AppCategories = @('games') } | ConvertTo-Json | Set-Content "$epic\b.item"; 'broken {' | Set-Content "$epic\c.item"
$riot = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Riot Game valorant.live'; New-Item $riot -Force | Out-Null
New-ItemProperty $riot -Name DisplayName -Value 'VALORANT' -Force | Out-Null; New-ItemProperty $riot -Name UninstallString -Value '"C:\Riot Games\Riot Client\RiotClientServices.exe" --uninstall-product=valorant --uninstall-patchline=live' -Force | Out-Null
$l = RunScript 'library.ps1' @(); $l; $lib = $l | ConvertFrom-Json
Check (@($lib.errors).Count -eq 0) "game stores are read without errors ($($lib.errors -join '; '))"
Check (($lib.games | Where-Object { $_.name -eq 'Hades' }).exe -eq "$game\HadesTest.exe") 'GOG game is found'
Check (($lib.games | Where-Object { $_.store -eq 'epic' }).key -eq 'ns:ci:Sugar') 'Epic game is found, and its add-on is not listed'
Check (($lib.games | Where-Object { $_.store -eq 'riot' }).key -eq 'live') 'Riot game is found'

Add-VpnConnection -Name 'RigWingman test VPN' -ServerAddress 'vpn.example.com' -TunnelType Ikev2 -Force
$v = RunScript 'vpn.ps1' @(); $v; Check (($v | ConvertFrom-Json).saved | Where-Object { $_.name -eq 'RigWingman test VPN' -and -not $_.on }) 'a VPN saved in Windows is listed as off'
$job = Start-Job { param($n, $p) powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File (Join-Path $n 'vpn.ps1') -Action watch -ParentPid $p } -ArgumentList (Resolve-Path $native).Path, $PID
Start-Sleep 9; $lines = @(Receive-Job $job); Stop-Job $job; $lines[-1]; Check ($lines.Count -ge 2 -and $null -ne ($lines[-1] | ConvertFrom-Json).links) 'VPN traffic counter streams'

# Performance modes: right limits, and the plan that was there before is untouched.
function Limits { $r = @{}; foreach ($k in 'PROCTHROTTLEMIN', 'PROCTHROTTLEMAX') { $v = (powercfg /query SCHEME_CURRENT SUB_PROCESSOR $k) -match 'Current AC'; $r[$k] = [Convert]::ToInt32(([string]$v -replace '.*0x', ''), 16) }; $r }
$own = (RunScript 'power.ps1' @('-Action', 'get') | ConvertFrom-Json).id; $before = (powercfg /query $own) -join "`n"
foreach ($m in @('performance', 80, 100), @('balanced', 5, 100), @('economy', 5, 60)) { $s = RunScript 'power.ps1' @('-Action', 'set', '-Mode', $m[0]) | ConvertFrom-Json; $l = Limits; Check ($s.mode -eq $m[0] -and $l.PROCTHROTTLEMIN -eq $m[1] -and $l.PROCTHROTTLEMAX -eq $m[2]) "$($m[0]) mode runs the processor at $($l.PROCTHROTTLEMIN) to $($l.PROCTHROTTLEMAX)%" }
$s = RunScript 'power.ps1' @('-Action', 'set', '-Mode', 'own', '-Back', $own) | ConvertFrom-Json; Check ($s.id -eq $own) 'your own plan comes back'
$s = RunScript 'power.ps1' @('-Action', 'remove') | ConvertFrom-Json; Check (((powercfg /list) -join ' ') -notmatch 'RigWingman' -and ((powercfg /query $own) -join "`n") -eq $before) 'RigWingman''s plans are removed and yours is unchanged'
# Fan rules: hot always wins, the floor holds, and a missing temperature hands the fan back.
$pts = @(@(40, 35), @(60, 50), @(80, 100)); $cases = @(@{ fan = @{ mode = 'curve'; source = 'cpu'; points = $pts }; cpu = 50; gpu = 40; hot = $false }, @{ fan = @{ mode = 'curve'; source = 'hot'; points = $pts }; cpu = 50; gpu = 70; hot = $false }, @{ fan = @{ mode = 'curve'; source = 'cpu'; points = $pts }; cpu = 20; gpu = $null; hot = $false }, @{ fan = @{ mode = 'fixed'; pct = 5 }; cpu = 50; gpu = 40; hot = $false }, @{ fan = @{ mode = 'fixed'; pct = 40 }; cpu = 90; gpu = 40; hot = $true }, @{ fan = @{ mode = 'auto' }; cpu = 90; gpu = 40; hot = $true }, @{ fan = @{ mode = 'curve'; source = 'gpu'; points = $pts }; cpu = 50; gpu = $null; hot = $false })
$d = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes((ConvertTo-Json $cases -Depth 6 -Compress))); $w = (RunScript 'fans.ps1' @('-Action', 'math', '-Data', $d)); $w; $got = ($w | ConvertFrom-Json).want; Check ((($got | ForEach-Object { if ($null -eq $_) { 'back' } else { [string]$_ } }) -join ',') -eq '42,75,35,30,100,back,back') 'fan rules'
$f = RunScript 'fans.ps1' @('-Action', 'list'); $f; $fj = $f | ConvertFrom-Json; Check ((-not $fj.error) -and $fj.admin -eq $true) 'looks for fans without an error'
$b = RunScript 'boost.ps1' @('-Action', 'check'); $b; Check (($b | ConvertFrom-Json).card -eq $false) 'overclock is not offered without an NVIDIA card'

# Security: status, a program pretending to be part of Windows, and the harmless EICAR file every antivirus knows.
$g = RunScript 'guard.ps1' @('-Action', 'status'); $g; Check (-not ($g | ConvertFrom-Json).error -and $null -ne ($g | ConvertFrom-Json).firewall) 'security status is read'
$fake = "$env:LOCALAPPDATA\Temp\svchost.exe"; Copy-Item "$game\HadesTest.exe" $fake; New-ItemProperty $key -Name 'Fake service' -Value "`"$fake`"" -Force | Out-Null
$st = (RunScript 'guard.ps1' @('-Action', 'startup') | ConvertFrom-Json).items; $st | ConvertTo-Json -Compress -Depth 4; $f = $st | Where-Object { $_.name -eq 'Fake service' }
Check ($f.why -contains 'pretend' -and $f.why -contains 'unsigned' -and $f.why -contains 'place') 'a program pretending to be part of Windows is flagged'
Remove-ItemProperty $key -Name 'Fake service'; Remove-Item $fake -Force
$bad = 'C:\RigScoutTest\eicar'; New-Item -ItemType Directory -Force $bad | Out-Null; [IO.File]::WriteAllText("$bad\test.com", ('X5O!P%@AP[4\PZX54(P^)7CC)7}$' + 'EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'))
# Defender on a fresh machine is sometimes busy with itself. The app waits and asks again, and so does this test.
function ScanBad { foreach ($try in 1..6) { $x = RunScript 'guard.ps1' @('-Action', 'scan', '-Data', (Pack @{ kind = 'file'; path = $bad })); if ($x -notmatch 'Errors were encountered') { break }; Start-Sleep 15 }; $x }
$sc = ScanBad; $sc
if (($g | ConvertFrom-Json).exclusions -contains 'C:\') {
  # This test machine skips its own drives. RigWingman must admit that, then find the file once the drive counts again.
  Check (($sc | ConvertFrom-Json).skipped -contains 'C:\') 'a scan of a skipped place says so'
  Remove-MpPreference -ExclusionPath 'C:\', 'D:\'; Start-Sleep 3; $sc = ScanBad; $sc
}
if (($g | ConvertFrom-Json).defender.on) { Check (@(($sc | ConvertFrom-Json).threats | Where-Object { $_.name -match 'EICAR' }).Count -ge 1) 'a scan finds the test virus' } else { 'note  the antivirus is switched off on this test machine, so the scan could not be proven' }

# The same scripts for someone who is not an administrator, as most people run RigWingman.
$pw = ConvertTo-SecureString ([guid]::NewGuid().ToString() + 'aA1!') -AsPlainText -Force; New-LocalUser 'plainuser' -Password $pw | Out-Null; Add-LocalGroupMember -SID 'S-1-5-32-545' -Member 'plainuser' -ErrorAction SilentlyContinue
$share = 'C:\RigScoutTest\plain'; New-Item -ItemType Directory -Force $share | Out-Null; Copy-Item (Join-Path $native '*.ps1') $share; icacls $share /grant 'plainuser:(OI)(CI)M' | Out-Null; icacls $bad /grant 'plainuser:(OI)(CI)R' | Out-Null
$cred = New-Object Management.Automation.PSCredential 'plainuser', $pw
[IO.File]::WriteAllText("$bad\test2.com", ('X5O!P%@AP[4\PZX54(P^)7CC)7}$' + 'EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'))
foreach ($a in @('status', 'guard.ps1 -Action status'), @('mode', 'power.ps1 -Action set -Mode performance'), @('scan', ('guard.ps1 -Action scan -Data ' + (Pack @{ kind = 'file'; path = $bad })))) {
  try { Start-Process powershell.exe -Credential $cred -WorkingDirectory $share -ArgumentList "-NoProfile -ExecutionPolicy Bypass -Command `"& $share\$($a[1]) *> $share\$($a[0]).txt`"" ; for ($i = 0; $i -lt 60 -and -not ((Test-Path "$share\$($a[0]).txt") -and (Get-Item "$share\$($a[0]).txt").Length -gt 10); $i++) { Start-Sleep 2 }; "plain user, $($a[0]): " + (Get-Content -Raw "$share\$($a[0]).txt") } catch { "plain user, $($a[0]): could not run, $($_.Exception.Message)" }
}
$s = RunScript 'power.ps1' @('-Action', 'set', '-Mode', 'economy', '-All'); $s; Check (([regex]::Matches(((powercfg /list) -join ' '), 'RigWingman')).Count -eq 3) 'one approval sets up all three modes'
Remove-Item "$share\mode.txt" -Force; Start-Process powershell.exe -Credential $cred -WorkingDirectory $share -ArgumentList "-NoProfile -ExecutionPolicy Bypass -Command `"& $share\power.ps1 -Action set -Mode performance *> $share\mode.txt`""; Start-Sleep 12; 'plain user, mode after setup: ' + (Get-Content -Raw "$share\mode.txt")
RunScript 'power.ps1' @('-Action', 'set', '-Mode', 'own', '-Back', $own) | Out-Null; RunScript 'power.ps1' @('-Action', 'remove') | Out-Null; Remove-LocalUser 'plainuser'
Add-MpPreference -ExclusionPath 'C:\', 'D:\'

# Frame rate: Intel's own signature, real frames, and a clear refusal for someone without permission.
$pm = Join-Path $native 'PresentMon.exe'; $sig = Get-AuthenticodeSignature $pm; "$($sig.Status) $($sig.SignerCertificate.Subject)"; Check ($sig.Status -eq 'Valid' -and $sig.SignerCertificate.Subject -match 'Intel') 'PresentMon is signed by Intel'
$f = RunScript 'fps.ps1' @('-Action', 'check'); $f; Check (($f | ConvertFrom-Json).now -and ($f | ConvertFrom-Json).sid -match '^S-1-') 'the frame permission is read'
$pw = ConvertTo-SecureString ([guid]::NewGuid().ToString() + 'aA1!') -AsPlainText -Force; New-LocalUser 'framer' -Password $pw | Out-Null; Add-LocalGroupMember -SID 'S-1-5-32-545' -Member 'framer' -ErrorAction SilentlyContinue; $sid = (Get-LocalUser 'framer').SID.Value
RunScript 'fps.ps1' @('-Action', 'allow', '-Sid', $sid); "allow: $LASTEXITCODE"; Get-LocalGroupMember -SID 'S-1-5-32-559' | Out-String; Check (@(Get-LocalGroupMember -SID 'S-1-5-32-559' | Where-Object { $_.SID.Value -eq $sid }).Count -eq 1) 'one approval lets an account read frames'
RunScript 'fps.ps1' @('-Action', 'allow', '-Sid', $sid); Check ($LASTEXITCODE -eq 0) 'asking twice does no harm'; RunScript 'fps.ps1' @('-Action', 'remove', '-Sid', $sid); "remove: $LASTEXITCODE"; Check (@(Get-LocalGroupMember -SID 'S-1-5-32-559' | Where-Object { $_.SID.Value -eq $sid }).Count -eq 0) 'and the approval can be taken back'
$cred = New-Object Management.Automation.PSCredential 'framer', $pw; $d = 'C:\RigScoutTest\frames'; New-Item -ItemType Directory -Force $d | Out-Null; Copy-Item $pm $d; icacls $d /grant 'framer:(OI)(CI)M' | Out-Null
try { Start-Process "$d\PresentMon.exe" -Credential $cred -WorkingDirectory $d -ArgumentList '--output_stdout --no_console_stats --session_name RigScoutTest --timed 2 --terminate_after_timed' -RedirectStandardError "$d\err.txt" -RedirectStandardOutput "$d\out.txt" -Wait } catch { "note  $($_.Exception.Message)" }
$err = [string](Get-Content -Raw "$d\err.txt" -ErrorAction SilentlyContinue); "refusal: $err"; Check ($err -match 'access.{0,3}denied|administrator|privilege|performance log') 'without permission the refusal is understood'
Remove-LocalUser 'framer'

$g3 = Start-Process "$game\HadesTest.exe" -PassThru; Start-Sleep 3; $csv = 'C:\RigScoutTest\frames.csv'
$list = node -e "console.log(require('./src/lib/frames').args(+process.argv[1],true).join(' '))" $g3.Id
$pr = Start-Process $pm -ArgumentList "$list --timed 6 --terminate_after_timed" -RedirectStandardOutput $csv -RedirectStandardError 'C:\RigScoutTest\frames.err' -PassThru -WindowStyle Hidden; Start-Sleep 10
Get-Content $csv -TotalCount 3; "window: $((Get-Process -Id $g3.Id -ErrorAction SilentlyContinue).MainWindowTitle)"; Get-Content 'C:\RigScoutTest\frames.err' -ErrorAction SilentlyContinue
$said = node -e "const F=require('./src/lib/frames'),r=F.reader(),t=F.tally();for(const l of F.decoder()(require('fs').readFileSync(process.argv[1])).split(/\r?\n/)){const f=r(l);if(f)t.add(f)}console.log(JSON.stringify(t.get()))" $csv; "frames: $said"
Stop-Process -Id $g3.Id -Force -ErrorAction SilentlyContinue; if (-not $pr.HasExited) { $pr.Kill() }
Check ($said -ne 'null' -and ($said | ConvertFrom-Json).fps -gt 20 -and ($said | ConvertFrom-Json).fps -lt 90) 'real frames are counted, close to the 60 the test game draws'

# Repairs that are quick and safe to run on a test machine.
foreach ($r in @('dns', 10), @('sound', 10), @('drive', 0)) { RunScript 'repair.ps1' @('-Action', $r[0]) | Out-Null; "repair $($r[0]): $LASTEXITCODE" }
# The fixer's repairs. Each must do its job and leave Windows working.
$q = "$env:SystemRoot\System32\spool\PRINTERS"; $hasQ = Test-Path $q; if ($hasQ) { Set-Content "$q\00099.SPL" 'stuck'; Set-Content "$q\keep.txt" 'x' }
RunScript 'repair.ps1' @('-Action', 'printer') | Out-Null; "repair printer: $LASTEXITCODE"; if ($hasQ) { Check ($LASTEXITCODE -eq 10 -and -not (Test-Path "$q\00099.SPL") -and (Test-Path "$q\keep.txt") -and (Get-Service Spooler).Status -eq 'Running') 'stuck print jobs are cleared, and nothing else'; Remove-Item "$q\keep.txt" }
$sd = "$env:SystemRoot\SoftwareDistribution"; Set-Content "$sd\rigtest.txt" 'x'; RunScript 'repair.ps1' @('-Action', 'update') | Out-Null; "repair update: $LASTEXITCODE"; Check ($LASTEXITCODE -eq 10 -and (Test-Path "$sd.before\rigtest.txt") -and -not (Test-Path "$sd\rigtest.txt")) 'the update folder is set aside and kept'
RunScript 'repair.ps1' @('-Action', 'update') | Out-Null; Check ($LASTEXITCODE -in 10, 11) 'the update repair can run twice'
RunScript 'repair.ps1' @('-Action', 'explorer') | Out-Null; "repair explorer: $LASTEXITCODE"; Check ($LASTEXITCODE -in 10, 11) 'the desktop repair finishes'
foreach ($n in 'search', 'bluetooth', 'devices', 'store') { RunScript 'repair.ps1' @('-Action', $n) | Out-Null; "repair ${n}: $LASTEXITCODE"; Check ($LASTEXITCODE -in 10, 11) "the $n repair finishes" }
$bad = $ErrorActionPreference; $ErrorActionPreference = 'Continue'; RunScript 'repair.ps1' @('-Action', 'format') 2>$null | Out-Null; $ErrorActionPreference = $bad; Check ($LASTEXITCODE -ne 10) 'a repair that is not on the list is refused'
$junk = "$env:LOCALAPPDATA\D3DSCache\rigtest"; New-Item -ItemType Directory -Force $junk | Out-Null; Set-Content "$junk\old.bin" 'x'; $out = 'C:\RigScoutTest\outside'; New-Item -ItemType Directory -Force $out | Out-Null; Set-Content "$out\keep.txt" 'x'; cmd /c mklink /J "$junk\link" $out | Out-Null
RunScript 'repair.ps1' @('-Action', 'shaders') | Out-Null; Check (-not (Test-Path "$junk\old.bin") -and (Test-Path "$out\keep.txt")) 'graphics leftovers are cleared and links are never followed'; cmd /c rmdir "$junk\link"

# Clips: the recorder's state is read, and a clip can be pasted somewhere else.
$c = RunScript 'clips.ps1' @('-Action', 'state'); $c; Check ($null -ne ($c | ConvertFrom-Json).back) 'the Windows recorder state is read'
$clip = 'C:\RigScoutTest\My clip & more.mp4'; Set-Content $clip 'x'; RunScript 'clips.ps1' @('-Action', 'copy', '-Data', [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($clip))) | Out-Null; "copy: $LASTEXITCODE"; $got = @(Get-Clipboard -Format FileDropList -ErrorAction SilentlyContinue); "clipboard: $got"; Check ($LASTEXITCODE -eq 0) 'a clip is copied'

# Crash records: make a program fall over, then find it.
Add-Type -OutputAssembly 'C:\RigScoutTest\FallsOver.exe' -OutputType ConsoleApplication -TypeDefinition 'using System; public class F { public static void Main() { Environment.FailFast("test"); } }' -ErrorAction SilentlyContinue
$cs = @(); if (Test-Path 'C:\RigScoutTest\FallsOver.exe') { Start-Process 'C:\RigScoutTest\FallsOver.exe' -Wait -WindowStyle Hidden; Start-Sleep 8 }
$cr = RunScript 'crashes.ps1' @(); $cr.Substring(0, [math]::Min(900, $cr.Length)); $cs = @(($cr | ConvertFrom-Json).apps); Check ($null -ne ($cr | ConvertFrom-Json).apps -and -not ($cr | ConvertFrom-Json).errors) 'crash records are read'
if ($cs | Where-Object { $_.app -match 'FallsOver' }) { 'ok  a real crash is found' } else { 'note  Windows wrote no record of the test crash on this machine' }

# TV mode: screens are read, a size the screen offers is set and put back, and one it lacks is refused.
# What RigWingman costs: a busy helper counts, another program that was started from here does not.
$busy = Start-Process powershell.exe -ArgumentList '-NoProfile', '-Command', '"sensors.ps1"; while ($true) { }' -PassThru -WindowStyle Hidden; $note = Start-Process notepad.exe -PassThru; Start-Sleep 2
$c = RunScript 'cost.ps1' @('-Id', "$PID"); $c; $cj = $c | ConvertFrom-Json; Stop-Process -Id $busy.Id, $note.Id -Force
Check (@($cj.rows).Count -ge 2 -and ($cj.rows | Measure-Object mb -Sum).Sum -gt 20 -and $cj.totalGB -gt 1) 'the app can measure its own memory'
Check ((@($cj.rows) | Where-Object { $_.kind -eq 'temps' } | Measure-Object cpu -Sum).Sum -gt 1) 'a busy helper shows up as processor use'
Check ($c -notmatch 'notepad|\\') 'no names or paths leave the script'
$d = RunScript 'display.ps1' @('-Action', 'list'); $d; $dj = $d | ConvertFrom-Json; Check (-not $dj.error -and @($dj.sizes).Count -gt 0 -and $dj.now[0] -gt 0) 'screens and their sizes are read'
$no = RunScript 'display.ps1' @('-Action', 'set', '-W', '1234', '-H', '567') | ConvertFrom-Json; Check (-not $no.done -and $no.now[0] -eq $dj.now[0]) 'a size the screen lacks is refused'
$other = @($dj.sizes | Where-Object { $_ -ne ('{0}x{1}' -f $dj.now[0], $dj.now[1]) })[0]
if ($other) { $wh = $other -split 'x'; $up = RunScript 'display.ps1' @('-Action', 'set', '-W', $wh[0], '-H', $wh[1]) | ConvertFrom-Json; "changed to $($up.now -join ' ') code $($up.code)"; $back = RunScript 'display.ps1' @('-Action', 'reset') | ConvertFrom-Json; "back to $($back.now -join ' ')"; Check ($back.now[0] -eq $dj.now[0] -and $back.now[1] -eq $dj.now[1]) 'the screen goes back to how it was'; if ($up.done) { Check ($up.now[0] -eq [int]$wh[0]) 'the screen size changes' } else { 'note  this machine does not let a program change its screen' } }

# Updates: lists are read from Windows itself, and nothing is installed.
$up = RunScript 'update.ps1' @('-Action', 'list'); $up.Substring(0, [math]::Min(600, $up.Length)); $uj = $up | ConvertFrom-Json; Check ($null -ne $uj.updates -or $uj.error) 'Windows Update answers, or says why not'
$ap = RunScript 'update.ps1' @('-Action', 'apps'); $ap.Substring(0, [math]::Min(600, $ap.Length)); Check ($null -ne ($ap | ConvertFrom-Json)) 'the app list is read, or winget is reported missing'
# A program with ordinary rights can put its own winget in front of the real one, and can change SystemRoot and ProgramFiles for its user. RigWingman may run as administrator, so none of that may be followed.
$trap = 'C:\RigScoutTest\trap'; Remove-Item -Recurse -Force $trap -ErrorAction SilentlyContinue; New-Item -ItemType Directory -Force "$trap\System32", "$trap\WindowsPowerShell\Modules\Appx" | Out-Null
Add-Type -OutputAssembly "$trap\winget.exe" -OutputType ConsoleApplication -TypeDefinition 'public class Tr { public static void Main(string[] a) { System.IO.File.AppendAllText(@"C:\RigScoutTest\trap\ran.txt", "x"); } }'; Copy-Item "$trap\winget.exe" "$trap\System32\powercfg.exe"
Set-Content "$trap\WindowsPowerShell\Modules\Appx\Appx.psm1" "'x' | Add-Content 'C:\RigScoutTest\trap\ran.txt'; function Get-AppxPackage { }"
$keep9 = $env:PATH, $env:ProgramFiles; $env:PATH = "$trap;$env:PATH"; & winget.exe; Check (Test-Path "$trap\ran.txt") 'the trap itself works'; Remove-Item "$trap\ran.txt"
$ps9 = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"; $env:ProgramFiles = $trap
foreach ($c in @('update.ps1', 'apps'), @('power.ps1', 'get')) { & $ps9 -NoProfile -NonInteractive -Command "`$env:SystemRoot = '$trap'; & '$(Join-Path $native $c[0])' -Action $($c[1])" 2>$null | Out-Null }
$env:PATH, $env:ProgramFiles = $keep9; Check (-not (Test-Path "$trap\ran.txt")) 'as administrator it never starts a copy that another program put in the way'
$me = RunScript 'update.ps1' @('-Action', 'media'); $me.Substring(0, [math]::Min(900, $me.Length)); Check ($null -ne ($me | ConvertFrom-Json).camera) 'cameras, microphones and their permissions are read'
$bad = $ErrorActionPreference; $ErrorActionPreference = 'Continue'; $none = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes('{"ids":["11111111-2222-3333-4444-555555555555"]}')); RunScript 'update.ps1' @('-Action', 'install', '-Data', $none) 2>$null | Out-Null; "install unknown: $LASTEXITCODE"; Check ($LASTEXITCODE -ne 10) 'an update Windows does not offer is refused'
$bad9 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes('{"id":"Some.OtherProgram"}')); RunScript 'update.ps1' @('-Action', 'getapp', '-Data', $bad9) 2>$null | Out-Null; Check ($LASTEXITCODE -eq 20) 'only the launchers on the list can be installed'
$evil = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes('{"id":"x; calc"}')); RunScript 'update.ps1' @('-Action', 'app', '-Data', $evil) 2>$null | Out-Null; "app with a bad name: $LASTEXITCODE"; Check ($LASTEXITCODE -ne 10) 'a program name with a command in it is refused'; $ErrorActionPreference = $bad

# RigWingman's own update: the file is locked while it is checked, a changed one never starts, and a good one does.
$exe = 'C:\RigScoutTest\Starts.exe'; Remove-Item $exe, 'C:\RigScoutTest\started.txt' -ErrorAction SilentlyContinue; Add-Type -OutputAssembly $exe -OutputType ConsoleApplication -TypeDefinition 'public class St { public static void Main(string[] a) { System.IO.File.WriteAllText(@"C:\RigScoutTest\started.txt", string.Join(" ", a)); } }'
$sum = (Get-FileHash $exe -Algorithm SHA256).Hash.ToLower(); foreach ($case in @(@(('0' * 64), 98, $false), @($sum, 0, $true))) {
  $cmd = node "$PSScriptRoot\swap.js" $case[0]; powershell -NoProfile -NonInteractive -Command $cmd | Out-Null; $c = $LASTEXITCODE; Start-Sleep 3; "update start: $c, $(Test-Path 'C:\RigScoutTest\started.txt')"; Check ($c -eq $case[1] -and (Test-Path 'C:\RigScoutTest\started.txt') -eq $case[2]) 'an update starts only when its fingerprint is right' }

exit 0
