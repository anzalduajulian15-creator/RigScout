# Checks or changes one thing: whether this account may read frame reports from Windows (the built-in Performance Log Users group).
param([Parameter(Mandatory = $true)][ValidateSet('check', 'allow', 'remove')][string]$Action, [ValidatePattern('^(S-1-[\d-]{5,180})?$')][string]$Sid)
$env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
$ErrorActionPreference = 'Stop'; $group = 'S-1-5-32-559'
$me = [Security.Principal.WindowsIdentity]::GetCurrent()
if ($Action -eq 'check') {
  $admin = (New-Object Security.Principal.WindowsPrincipal $me).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  $live = @($me.Groups | Where-Object { $_.Value -eq $group }).Count -gt 0
  # Windows only hands out a new right at the next sign-in, so say when that is still to come.
  $member = $live; if (-not $live) { try { $member = @(Get-LocalGroupMember -SID $group | Where-Object { $_.SID.Value -eq $me.User.Value }).Count -gt 0 } catch { } }
  @{ admin = $admin; now = ($admin -or $live); member = $member; sid = $me.User.Value } | ConvertTo-Json -Compress; exit 0
}
if (-not $Sid) { exit 2 }
try { if ($Action -eq 'allow') { Add-LocalGroupMember -SID $group -Member (New-Object Security.Principal.SecurityIdentifier $Sid) } else { Remove-LocalGroupMember -SID $group -Member (New-Object Security.Principal.SecurityIdentifier $Sid) } } catch { if ($_.FullyQualifiedErrorId -notmatch 'MemberExists|MemberNotFound') { exit 3 } }
exit 0
