# Reads whether Windows is keeping the last moments of play, or copies one clip so it can be pasted. Changes no settings.
param([Parameter(Mandatory = $true)][ValidateSet('state', 'copy')][string]$Action, [string]$Data)
$env:SystemRoot = [IO.Path]::GetDirectoryName([Environment]::SystemDirectory); $env:ProgramFiles = [Environment]::GetFolderPath('ProgramFiles'); $env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
$ErrorActionPreference = 'Stop'; [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
if ($Action -eq 'copy') { try { Set-Clipboard -LiteralPath ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($Data))); exit 0 } catch { exit 1 } }
$k = Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\GameDVR' -ErrorAction SilentlyContinue
$folder = $null; try { $folder = (Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders' -ErrorAction Stop).'{EDC0FE71-98D8-4F4A-B920-C8DC133CB165}' } catch { }
if ($folder) { $folder = [Environment]::ExpandEnvironmentVariables($folder) }
@{ back = ($k.HistoricalCaptureEnabled -eq 1); off = ($k.AppCaptureEnabled -eq 0); folder = $folder } | ConvertTo-Json -Compress
