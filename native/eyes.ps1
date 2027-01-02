# Reads the words in one picture with the text reader that is part of Windows. The picture stays on this PC: nothing is sent, and nothing is kept.
param([Parameter(Mandatory = $true)][string]$File, [switch]$Show)
$env:SystemRoot = [IO.Path]::GetDirectoryName([Environment]::SystemDirectory); $env:ProgramFiles = [Environment]::GetFolderPath('ProgramFiles'); $env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.SoftwareBitmap, Windows.Graphics, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapTransform, Windows.Graphics, ContentType = WindowsRuntime]
$null = [Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.IRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.PixelDataProvider, Windows.Graphics, ContentType = WindowsRuntime]
Add-Type -TypeDefinition @'
using System; using System.Collections.Generic;
public static class RwEyes {
  // Finds small flat bars that stand alone, which is what an underscore is, and paints the background over them. The bar of a T or an E touches its letter, so letters stay whole.
  public static int Rub(byte[] p, int w, int h) {
    int n = w * h, T = 16, tw = (w + T - 1) / T, th = (h + T - 1) / T, count = 0; byte[] g = new byte[n]; sbyte[] ink = new sbyte[n];
    for (int i = 0; i < n; i++) g[i] = (byte)((p[i * 4] * 29 + p[i * 4 + 1] * 150 + p[i * 4 + 2] * 77) >> 8);
    byte[] lo = new byte[tw * th], hi = new byte[tw * th]; for (int i = 0; i < lo.Length; i++) lo[i] = 255;
    for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) { int t = y / T * tw + x / T; byte v = g[y * w + x]; if (v < lo[t]) lo[t] = v; if (v > hi[t]) hi[t] = v; }
    for (int ty = 0; ty < th; ty++) for (int tx = 0; tx < tw; tx++) {
      int a = 255, b = 0; for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) { int X = tx + dx, Y = ty + dy; if (X < 0 || Y < 0 || X >= tw || Y >= th) continue; a = Math.Min(a, lo[Y * tw + X]); b = Math.Max(b, hi[Y * tw + X]); }
      if (b - a < 48) continue; int mid = (a + b) / 2; for (int y = ty * T; y < Math.Min(h, ty * T + T); y++) for (int x = tx * T; x < Math.Min(w, tx * T + T); x++) ink[y * w + x] = (sbyte)(g[y * w + x] > mid ? 1 : -1);
    }
    bool[] done = new bool[n]; int[] stack = new int[n]; int top, wide = Math.Max(60, w / 12);
    for (int s = 0; s < n; s++) {
      if (done[s] || ink[s] == 0) continue; sbyte c = ink[s]; top = 0; stack[top++] = s; done[s] = true; int x0 = w, x1 = 0, y0 = h, y1 = 0, size = 0;
      while (top > 0) { int q = stack[--top], x = q % w, y = q / w; size++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) { int X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; int k = Y * w + X; if (!done[k] && ink[k] == c) { done[k] = true; stack[top++] = k; } } }
      int bw = x1 - x0 + 1, bh = y1 - y0 + 1; if (bw < 4 || bw > wide || bh > 12 || bw < bh * 2 || size < bw * bh * 0.55) continue;
      // Nothing of its own colour may be around it.
      int near = 2, same = 0, sum0 = 0, sum1 = 0, sum2 = 0, ring = 0; for (int x = x0 - near; x <= x1 + near; x++) for (int side = 0; side < 2; side++) { int y = side == 0 ? y0 - near : y1 + near; if (x < 0 || y < 0 || x >= w || y >= h) continue; int k = y * w + x; if (ink[k] == c) same++; else { sum0 += p[k * 4]; sum1 += p[k * 4 + 1]; sum2 += p[k * 4 + 2]; ring++; } }
      if (ring < bw || same > ring / 8) continue; byte b0 = (byte)(sum0 / ring), b1 = (byte)(sum1 / ring), b2 = (byte)(sum2 / ring);
      for (int y = Math.Max(0, y0 - 1); y <= Math.Min(h - 1, y1 + 1); y++) for (int x = Math.Max(0, x0 - 1); x <= Math.Min(w - 1, x1 + 1); x++) { int k = y * w + x; if (x < x0 || x > x1) { if (ink[k] == c) continue; } p[k * 4] = b0; p[k * 4 + 1] = b1; p[k * 4 + 2] = b2; } count++;
    }
    return count;
  }
}
'@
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
  # The reader skips words that hang together with underscores, and almost every stop code is such a word. So the picture is also read once more with the underscores rubbed out.
  $seen = New-Object System.Collections.Generic.HashSet[string]; $lines = New-Object System.Collections.Generic.List[string]; $w = $pic.PixelWidth; $h = $pic.PixelHeight
  $bgra = [Windows.Graphics.Imaging.BitmapPixelFormat]::Bgra8; $flat = [Windows.Graphics.Imaging.BitmapAlphaMode]::Ignore; $turn = [Windows.Graphics.Imaging.ExifOrientationMode]::IgnoreExifOrientation; $color = [Windows.Graphics.Imaging.ColorManagementMode]::DoNotColorManage
  foreach ($pass in @(1, $false), @(1, $true), @(2, $true), @(2, $false), @(1.5, $false)) {
    $by = $pass[0]; $nw = [int][Math]::Round($w * $by); $nh = [int][Math]::Round($h * $by); if ([Math]::Max($nw, $nh) -gt [Math]::Min($max, 4800) -or [Math]::Min($nw, $nh) -lt 40) { continue }
    $fit = New-Object Windows.Graphics.Imaging.BitmapTransform; $fit.ScaledWidth = [uint32]$nw; $fit.ScaledHeight = [uint32]$nh; $fit.InterpolationMode = [Windows.Graphics.Imaging.BitmapInterpolationMode]::Cubic
    if ($pass[1]) {
      $raw = (Get-Done ($pic.GetPixelDataAsync($bgra, $flat, $fit, $turn, $color)) ([Windows.Graphics.Imaging.PixelDataProvider])).DetachPixelData(); $gone = [RwEyes]::Rub($raw, $nw, $nh); if (-not $gone) { if ($Show) { [Console]::Error.WriteLine("x$by rubbed: nothing to rub out") }; continue }
      $bits = [Windows.Graphics.Imaging.SoftwareBitmap]::CreateCopyFromBuffer([System.Runtime.InteropServices.WindowsRuntime.WindowsRuntimeBufferExtensions]::AsBuffer($raw), $bgra, $nw, $nh, $flat)
    } else { $gone = 0; $bits = Get-Done ($pic.GetSoftwareBitmapAsync($bgra, $flat, $fit, $turn, $color)) ([Windows.Graphics.Imaging.SoftwareBitmap]) }
    $said = Get-Done ($reader.RecognizeAsync($bits)) ([Windows.Media.Ocr.OcrResult]); $bits.Dispose()
    foreach ($l in $said.Lines) { $t = [string]$l.Text; if ($t.Length -gt 300) { $t = $t.Substring(0, 300) }; if ($lines.Count -lt 400 -and $seen.Add($t)) { $lines.Add($t) } }
    if ($Show) { [Console]::Error.WriteLine("x$by$(if ($gone) { " rubbed $gone" }): " + (@($said.Lines | ForEach-Object { $_.Text }) -join ' / ')) }
  }
  [ordered]@{ ok = $true; lang = $reader.RecognizerLanguage.LanguageTag; lines = @($lines) } | ConvertTo-Json -Depth 3 -Compress
} finally { $open.Dispose() }
