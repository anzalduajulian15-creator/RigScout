# Reads what Windows wrote down about programs and blue screens that crashed in the last 30 days. Changes nothing.
$env:SystemRoot = [IO.Path]::GetDirectoryName([Environment]::SystemDirectory); $env:ProgramFiles = [Environment]::GetFolderPath('ProgramFiles'); $env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
$ErrorActionPreference = 'Stop'; [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$since = (Get-Date).AddDays(-30); $out = [ordered]@{ apps = @(); blue = @(); errors = @() }
function Events($log, $provider, $id, $max) { try { @(Get-WinEvent -FilterHashtable @{ LogName = $log; ProviderName = $provider; Id = $id; StartTime = $since } -MaxEvents $max -ErrorAction Stop) } catch { if ($_.FullyQualifiedErrorId -notlike 'NoMatchingEventsFound*' -and $_.Exception.Message -notmatch 'provider') { $out.errors += $_.Exception.Message }; @() } }
function Text($v) { ([string]$v -replace '[\x00-\x1f]', '').Trim() }
$apps = @()
foreach ($e in (Events 'Application' 'Application Error' 1000 300)) { $p = @($e.Properties | ForEach-Object { $_.Value }); if ($p.Count -ge 7) { $apps += [ordered]@{ kind = 'crash'; app = Text $p[0]; module = Text $p[3]; code = Text $p[6]; path = $(if ($p.Count -ge 11) { Text $p[10] }); at = [DateTimeOffset]::new($e.TimeCreated).ToUnixTimeMilliseconds() } } }
foreach ($e in (Events 'Application' 'Application Hang' 1002 200)) { $p = @($e.Properties | ForEach-Object { $_.Value }); if ($p.Count -ge 1) { $apps += [ordered]@{ kind = 'freeze'; app = Text $p[0]; module = $null; code = $null; path = $(if ($p.Count -ge 6) { Text $p[5] }); at = [DateTimeOffset]::new($e.TimeCreated).ToUnixTimeMilliseconds() } } }
$out.apps = @($apps)
$out.blue = @(Events 'System' 'Microsoft-Windows-WER-SystemErrorReporting' 1001 30 | ForEach-Object { [ordered]@{ code = Text @($_.Properties | ForEach-Object { $_.Value })[0]; at = [DateTimeOffset]::new($_.TimeCreated).ToUnixTimeMilliseconds() } })
$out | ConvertTo-Json -Depth 4 -Compress
