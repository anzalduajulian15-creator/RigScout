# Installs version 2, then this build over it, and tries the ways an installed copy could be abused.
$ErrorActionPreference = 'Stop'
function Check($ok, $what) { if (-not $ok) { throw "FAILED: $what" } else { "ok  $what" } }
$setup = (Resolve-Path (Join-Path $PSScriptRoot '..\dist\RigWingman-Setup.exe')).Path
gh release download v2.0.0 --repo anzalduajulian15-creator/RigScout --pattern RigScout-Setup.exe --dir old
Start-Process -Wait old\RigScout-Setup.exe -ArgumentList '/S'
Check (Test-Path "$env:LOCALAPPDATA\Programs\RigScout\RigScout.exe") 'version 2 is installed'
# Version 7.0, the last one called RigScout, goes over it, and then this build. That is the road most people take.
gh release download v7.0.0 --repo anzalduajulian15-creator/RigScout --pattern RigScout-Setup.exe --dir seven
Start-Process -Wait seven\RigScout-Setup.exe -ArgumentList '/S'
Check (Test-Path "$env:ProgramFiles\RigScout\RigScout.exe") 'version 7.0 is installed'
Check (-not (Test-Path "$env:LOCALAPPDATA\Programs\RigScout\RigScout.exe")) 'the version 2 copy is gone'
New-Item -ItemType Directory -Force "$env:APPDATA\RigScout" | Out-Null; Set-Content "$env:APPDATA\RigScout\keep-me.txt" 'mine'
Start-Process -Wait $setup -ArgumentList '/S'
$exe = @("$env:ProgramFiles\RigWingman\RigWingman.exe", "$env:ProgramFiles\RigScout\RigWingman.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
Check $exe 'RigWingman installs into Program Files'; $dir = Split-Path $exe; "installed in $dir"
Check (-not (Test-Path "$env:ProgramFiles\RigScout\RigScout.exe")) 'RigScout itself is gone'
$links = @(Get-ChildItem "$env:ProgramData\Microsoft\Windows\Start Menu", "$env:APPDATA\Microsoft\Windows\Start Menu", "$env:PUBLIC\Desktop", "$env:USERPROFILE\Desktop" -Recurse -Filter 'Rig*.lnk' -ErrorAction SilentlyContinue | ForEach-Object Name)
Check (($links -contains 'RigWingman.lnk') -and -not ($links -contains 'RigScout.lnk')) "shortcuts carry the new name ($($links -join ', '))"
$apps = @(Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*' -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -like 'Rig*' } | ForEach-Object DisplayName)
Check ($apps.Count -eq 1 -and $apps[0] -like 'RigWingman*') "Windows lists the app once ($($apps -join ', '))"
Check (Test-Path "$env:APPDATA\RigScout\keep-me.txt") 'settings are kept'
$want = (Get-Content -Raw (Join-Path $PSScriptRoot '..\package.json') | ConvertFrom-Json).version
Check ((Get-Item $exe).VersionInfo.ProductVersion -like "$want*") "version $want is in place"

# Ordinary programs must not be able to change files that may later run as administrator.
$users = 'BUILTIN\\Users|Everyone|Authenticated Users|INTERACTIVE'
foreach ($f in $dir, $exe, "$dir\resources\app.asar", "$dir\resources\native\scan.ps1", "$dir\resources\native\LibreHardwareMonitorLib.dll") {
  $w = (Get-Acl $f).Access | Where-Object { $_.AccessControlType -eq 'Allow' -and $_.IdentityReference -match $users -and ($_.FileSystemRights -band [Security.AccessControl.FileSystemRights]'WriteData, AppendData, Delete, ChangePermissions, TakeOwnership') }
  Check (-not $w) "ordinary users cannot change $(Split-Path $f -Leaf)"
}

$p = Start-Process -PassThru -Wait $exe -ArgumentList '--self-test'
$r = Get-Content -Raw -Encoding UTF8 "$env:APPDATA\RigScout\self-test.json" | ConvertFrom-Json
Check ($p.ExitCode -eq 0) "installed app opens every page (exit $($p.ExitCode), errors: $($r.errors -join '; '))"
@($r.pages.PSObject.Properties | ForEach-Object { $_.Name }) -join ', '

# The full brain: get the real model, check it, start it in its own process, and ask it something.
Remove-Item "$env:APPDATA\RigScout\self-test.json"; $p = Start-Process -PassThru $exe -ArgumentList '--self-test', '--brain'; if (-not $p.WaitForExit(1500000)) { Stop-Process -Id $p.Id -Force; Get-ChildItem "$env:LOCALAPPDATA\RigWingman\brain" -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Name) $($_.Length)" }; throw 'FAILED: the full brain took more than 25 minutes' }
$r = Get-Content -Raw -Encoding UTF8 "$env:APPDATA\RigScout\self-test.json" | ConvertFrom-Json; $b = $r.brain; $b | ConvertTo-Json -Depth 5
Check ($p.ExitCode -eq 0 -and $b.said.Count -eq 2) "the full brain runs in the installed app (errors: $($r.errors -join '; '))"
Check ($b.said[0].ai -and $b.said[0].a.Length -gt 40) 'it writes an answer of its own'
Check ($b.said[1].a -match '(?i)\b(no|not|never)\b') 'it says no to opening a power supply'
Check (-not (Get-ChildItem "$env:LOCALAPPDATA\RigWingman\brain" -ErrorAction SilentlyContinue)) 'removing the brain frees the space'
Check (-not (Get-Process RigWingman -ErrorAction SilentlyContinue)) 'nothing keeps running afterward'

# What the whole app keeps in memory on a real Windows PC, helpers included: after visiting every page, while a game runs, and just opened again.
Remove-Item "$env:APPDATA\RigScout\self-test.json" -ErrorAction SilentlyContinue; $p = Start-Process -PassThru -Wait $exe -ArgumentList '--self-test', '--ram'
$r = Get-Content -Raw -Encoding UTF8 "$env:APPDATA\RigScout\self-test.json" | ConvertFrom-Json
foreach ($k in 'browsed', 'game', 'opened') { $x = $r.ram.$k; "COST $k $($x.mb) MB, $($x.cpu)% of the processor: " + (($x.list | ForEach-Object { "$($_.kind) $($_.mb)" }) -join ', ') }
Check ($p.ExitCode -eq 0 -and $r.slept -and $r.woke) "the window sleeps during a game and wakes where it was (errors: $($r.errors -join '; '))"
Check ($r.ram.game.mb -gt 20 -and $r.ram.game.mb -lt 350 -and $r.ram.game.mb -lt $r.ram.browsed.mb) "a game gets the memory back ($($r.ram.browsed.mb) MB to $($r.ram.game.mb) MB)"
Start-Sleep 4; Check (-not (Get-Process PresentMon -ErrorAction SilentlyContinue)) 'its helpers end with it'

# A debugging port would let another program drive the app.
$p = Start-Process -PassThru $exe -ArgumentList '--remote-debugging-port=9555'; Start-Sleep 8
$open = $false; try { $open = [bool](Invoke-WebRequest -UseBasicParsing http://127.0.0.1:9555/json -TimeoutSec 3) } catch { }
Check ($p.HasExited -and -not $open) 'refuses to run with a debugging port'

# A folder outside Program Files can be changed by every program, and RigWingman may run as administrator. So it does not go there, not even if it is told to.
$own = 'C:\RigScoutTest\open'; New-Item -ItemType Directory -Force $own | Out-Null; Start-Process -Wait $setup -ArgumentList '/S', "/D=$own\RigWingman"
Check (-not (Test-Path "$own\RigWingman")) 'it refuses a folder that other programs can change'
Check (Test-Path $exe) 'and stays in Program Files'

# Without the protections, these would turn RigWingman.exe into a general script runner.
$mark = "$env:TEMP\rigscout-node.txt"; $js = "$env:TEMP\evil.js"; "require('fs').writeFileSync(process.env.MARK, 'x')" | Set-Content $js; $env:MARK = $mark
$env:ELECTRON_RUN_AS_NODE = '1'; $p = Start-Process -PassThru $exe -ArgumentList $js; Start-Sleep 8; Remove-Item Env:ELECTRON_RUN_AS_NODE
if (-not $p.HasExited) { Stop-Process -Id $p.Id -Force; Start-Sleep 2 }
Check (-not (Test-Path $mark)) 'cannot be used to run other scripts'
$env:NODE_OPTIONS = "--require $js"; $p = Start-Process -PassThru $exe; Start-Sleep 8; Remove-Item Env:NODE_OPTIONS
if (-not $p.HasExited) { Stop-Process -Id $p.Id -Force; Start-Sleep 2 }
Check (-not (Test-Path $mark)) 'ignores code slipped in through NODE_OPTIONS'

# Changing the app's code must stop it from starting.
$asar = "$dir\resources\app.asar"; $bytes = [IO.File]::ReadAllBytes($asar); $text = [Text.Encoding]::GetEncoding(28591).GetString($bytes)
$at = $text.IndexOf('Only this app'); Check ($at -gt 0) 'found code to tamper with'
$copy = $bytes.Clone(); $copy[$at] = [byte][char]'X'; [IO.File]::WriteAllBytes($asar, $copy)
$p = Start-Process -PassThru $exe -ArgumentList '--self-test'; if (-not $p.WaitForExit(60000)) { Stop-Process -Id $p.Id -Force; throw 'FAILED: a tampered app kept running' }
Check ($p.ExitCode -ne 0) "a tampered app will not start (exit $($p.ExitCode))"
[IO.File]::WriteAllBytes($asar, $bytes)
