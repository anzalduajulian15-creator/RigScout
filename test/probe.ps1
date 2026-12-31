$ErrorActionPreference = 'Continue'; $d = 'C:\probe'; New-Item -ItemType Directory -Force $d | Out-Null; $pm = (Resolve-Path native\PresentMon.exe).Path
"session: $((Get-Process -Id $PID).SessionId)  dwm: $(@(Get-Process dwm -ErrorAction SilentlyContinue).Count)"; & $pm --help 2>&1 | Out-String -Width 200
foreach ($eff in 3) {
  $src = (Get-Content -Raw test\game.cs) -replace 'Effect = 3', "Effect = $eff"; $exe = "$d\g$eff.exe"
  Add-Type -OutputAssembly $exe -OutputType WindowsApplication -ReferencedAssemblies System.Windows.Forms, System.Drawing -TypeDefinition ($src -replace 'static class P', "static class P$eff")
  $g = Start-Process $exe -PassThru; Start-Sleep 3; $g.Refresh(); "== effect $eff exited=$($g.HasExited) title=$($g.MainWindowTitle)"
  $base = "--process_id $($g.Id) --output_stdout --no_console_stats --no_track_input"; $sets = [ordered]@{ nodisplay = "$base --no_track_display"; nogpu = "$base --no_track_gpu"; exact = "$base --no_track_display --terminate_on_proc_exit" }
  foreach ($k in $sets.Keys) {
    $o = "$d\$k$eff.txt"; $e = "$d\$k$eff.err"; $p = Start-Process $pm -ArgumentList "$($sets[$k]) --session_name RigScout --stop_existing_session --timed 3 --terminate_after_timed" -RedirectStandardOutput $o -RedirectStandardError $e -PassThru -WindowStyle Hidden; $null = $p.Handle
    if (-not $p.WaitForExit(12000)) { "  still running"; $p.Kill() }; if ($k -eq 'file') { $o = "$d\f$eff.csv" }
    $l = @(Get-Content $o -ErrorAction SilentlyContinue); "-- $k code=$($p.ExitCode) lines=$($l.Count)"; $l | Select-Object -First 2; Get-Content $e -ErrorAction SilentlyContinue | Select-Object -First 6
    if ($k -eq 'all') { $l | ForEach-Object { ($_ -split ',')[0] } | Group-Object | ForEach-Object { "   $($_.Name) $($_.Count)" } }
  }
  $g.Refresh(); "title now: $($g.MainWindowTitle)"; Stop-Process -Id $g.Id -Force -ErrorAction SilentlyContinue
}
exit 0
