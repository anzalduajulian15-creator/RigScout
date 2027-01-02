# Reads the words in one picture with the text reader that is part of Windows. The picture stays on this PC: nothing is sent, and nothing is kept.
param([Parameter(Mandatory = $true)][string]$File)
$env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]
$null = [Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.IRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]
$task = @([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Get-Done($op, [type]$type) { $t = $task.MakeGenericMethod($type).Invoke($null, @($op)); if (-not $t.Wait(20000)) { throw 'The text reader took too long.' }; $t.Result }
# English first, because stop codes and most game errors are written in it. If Windows has no English reader, the one of the person's own language does it.
$reader = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage((New-Object Windows.Globalization.Language 'en-US'))
if (-not $reader) { $reader = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages() }
if (-not $reader) { [ordered]@{ ok = $false; why = 'none'; lines = @() } | ConvertTo-Json -Compress; exit 0 }
$at = Get-Done ([Windows.Storage.StorageFile]::GetFileFromPathAsync((Resolve-Path -LiteralPath $File).ProviderPath)) ([Windows.Storage.StorageFile])
$open = Get-Done ($at.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
try {
  $pic = Get-Done ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($open)) ([Windows.Graphics.Imaging.BitmapDecoder])
  $max = [Windows.Media.Ocr.OcrEngine]::MaxImageDimension; if ($pic.PixelWidth -gt $max -or $pic.PixelHeight -gt $max) { throw 'The picture is too large.' }
  $bits = Get-Done ($pic.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
  $said = Get-Done ($reader.RecognizeAsync($bits)) ([Windows.Media.Ocr.OcrResult])
  [ordered]@{ ok = $true; lang = $reader.RecognizerLanguage.LanguageTag; lines = @($said.Lines | Select-Object -First 80 | ForEach-Object { $t = [string]$_.Text; if ($t.Length -gt 300) { $t.Substring(0, 300) } else { $t } }) } | ConvertTo-Json -Depth 3 -Compress
} finally { $open.Dispose() }
