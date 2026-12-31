# Installs version 2, then this build over it, and tries the ways an installed copy could be abused.
$ErrorActionPreference = 'Stop'
function Check($ok, $what) { if (-not $ok) { throw "FAILED: $what" } else { "ok  $what" } }
$setup = (Resolve-Path (Join-Path $PSScriptRoot '..\dist\RigWingman-Setup.exe')).Path
gh release download v2.0.0 --repo anzalduajulian15-creator/RigScout --pattern RigScout-Setup.exe --dir old
Start-Process -Wait old\RigScout-Setup.exe -ArgumentList '/S'
Check (Test-Path "$env:LOCALAPPDATA\Programs\RigScout\RigScout.exe") 'version 2 is installed'
Start-Process -Wait $setup -ArgumentList '/S'
$dir = "$env:ProgramFiles\RigWingman"; $exe = "$dir\RigWingman.exe"
Check (Test-Path $exe) 'the new version installs into Program Files'
Check (-not (Test-Path "$env:LOCALAPPDATA\Programs\RigScout\RigScout.exe")) 'the old copy is gone'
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

# A debugging port would let another program drive the app.
$p = Start-Process -PassThru $exe -ArgumentList '--remote-debugging-port=9555'; Start-Sleep 8
$open = $false; try { $open = [bool](Invoke-WebRequest -UseBasicParsing http://127.0.0.1:9555/json -TimeoutSec 3) } catch { }
Check ($p.HasExited -and -not $open) 'refuses to run with a debugging port'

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
