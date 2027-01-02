# Draws screens the way people meet them and lets Windows read them: clean screenshots, a small one, and photos that are blurred, tilted and noisy.
$ErrorActionPreference = 'Stop'; Add-Type -AssemblyName System.Drawing; $bad = @()
$dir = Join-Path $env:TEMP 'rw eyes [1]'; New-Item -ItemType Directory -Force $dir | Out-Null
function Draw([string]$name, [int]$w, [int]$h, $back, $ink, $text, [double]$tilt = 0, [int]$shrink = 1, [int]$noise = 0) {
  $b = New-Object System.Drawing.Bitmap $w, $h; $g = [System.Drawing.Graphics]::FromImage($b); $g.Clear([System.Drawing.Color]::FromArgb($back[0], $back[1], $back[2])); $g.TextRenderingHint = 'AntiAlias'; $g.TranslateTransform($w / 2, $h / 2); $g.RotateTransform($tilt); $g.TranslateTransform(-$w / 2, -$h / 2)
  $br = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb($ink[0], $ink[1], $ink[2])); foreach ($t in $text) { $g.DrawString($t[0], (New-Object System.Drawing.Font('Segoe UI', [single]$t[1])), $br, $t[2], $t[3]) }; $g.Dispose()
  if ($shrink -gt 1) { $s = New-Object System.Drawing.Bitmap $b, ([int]($w / $shrink)), ([int]($h / $shrink)); $b.Dispose(); $b = New-Object System.Drawing.Bitmap $s, $w, $h; $s.Dispose() }
  if ($noise) { $r = New-Object Random 7; for ($i = 0; $i -lt $noise; $i++) { $x = $r.Next($w); $y = $r.Next($h); $c = $b.GetPixel($x, $y); $k = $r.Next(-60, 60); $b.SetPixel($x, $y, [System.Drawing.Color]::FromArgb([Math]::Max(0, [Math]::Min(255, $c.R + $k)), [Math]::Max(0, [Math]::Min(255, $c.G + $k)), [Math]::Max(0, [Math]::Min(255, $c.B + $k)))) } }
  $f = Join-Path $dir "$name.png"; $b.Save($f, [System.Drawing.Imaging.ImageFormat]::Png); $b.Dispose(); $f
}
function Blue($code, $file) { , @(@(':(', 90, 150, 60), @('Your PC ran into a problem and needs to restart. We''re just', 24, 160, 260), @('collecting some error info, and then we''ll restart for you.', 24, 160, 305), @('20% complete', 24, 160, 380), @('For more information about this issue and possible fixes, visit', 12, 340, 480), @('https://www.windows.com/stopcode', 12, 340, 505), @("Stop code: $code", 12, 340, 560), @("What failed: $file", 12, 340, 585)) }
$white = 255, 255, 255; $blue = 0, 120, 215; $black = 0, 0, 0
$list = @(
  @('win10', 'stop code VIDEO_TDR_FAILURE|nvlddmkm.sys', (Draw 'win10' 1600 900 $blue $white (Blue 'VIDEO_TDR_FAILURE' 'nvlddmkm.sys'))),
  @('win10 irql', 'stop code DRIVER_IRQL_NOT_LESS_OR_EQUAL|rt640x64.sys', (Draw 'irql' 1920 1080 $blue $white (Blue 'DRIVER_IRQL_NOT_LESS_OR_EQUAL' 'rt640x64.sys'))),
  @('win11 black', 'stop code CRITICAL_PROCESS_DIED|null', (Draw 'black' 1920 1080 $black $white @(@('Your device ran into a problem and needs to restart.', 26, 500, 440), @('40% complete', 22, 850, 520), @('Stop code: CRITICAL_PROCESS_DIED (0xEF)', 13, 720, 940)))),
  @('photo, tilted and soft', 'stop code MEMORY_MANAGEMENT|null', (Draw 'photo' 1600 900 $blue $white (Blue 'MEMORY_MANAGEMENT' '') 2 2 90000)),
  @('photo, close', 'stop code WHEA_UNCORRECTABLE_ERROR|null', (Draw 'close' 1400 500 $blue $white (, @('Stop code: WHEA_UNCORRECTABLE_ERROR', 30, 60, 200)) -2 2 60000)),
  @('update error', 'error 0x800f0922|null', (Draw 'update' 900 300 $white $black @(@('There were problems installing some updates, but we''ll try again later.', 12, 30, 60), @('Error code: (0x800f0922)', 12, 30, 95), @('Retry', 11, 760, 220)))),
  @('missing dll', 'VCRUNTIME140.dll was not found|null', (Draw 'dll' 700 260 $white $black @(@('Game.exe - System Error', 10, 12, 8), @('The code execution cannot proceed because VCRUNTIME140.dll was not', 10, 70, 70), @('found. Reinstalling the program may fix this problem.', 10, 70, 92), @('OK', 10, 600, 200))))
)
foreach ($x in $list) {
  $clock = [Diagnostics.Stopwatch]::StartNew(); $ErrorActionPreference = 'Continue'; $all = powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot '..\native\eyes.ps1') -File $x[2] -Show 2>&1 | ForEach-Object { "$_" }; $ErrorActionPreference = 'Stop'; $all | Where-Object { $_ -like 'x*' } | ForEach-Object { "      $_" }
  $one = $all | Where-Object { $_ -like '{"ok"*' } | Select-Object -Last 1; if (-not $one) { $all; throw 'The reader said nothing.' }; [IO.File]::WriteAllText("$env:TEMP\rw-eyes.json", $one); $got = node -e "const E=require('./src/lib/eyes'),r=E.read(JSON.parse(require('fs').readFileSync(process.env.TEMP+'/rw-eyes.json','utf8')).lines);console.log(r.q+'|'+(r.file&&r.file.name))"
  "$(if ($got -eq $x[1]) { 'ok   ' } else { $bad += $x[0]; 'WRONG' }) $($x[0]): $got  ($([int]$clock.Elapsed.TotalMilliseconds) ms)"
}
Remove-Item -LiteralPath $dir -Recurse -Force; if ($bad.Count) { throw "Not read right: $($bad -join ', ')" }; 'The eyes read every screen.'
