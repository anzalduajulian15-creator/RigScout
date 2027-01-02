# Checks or changes one thing: whether this account may read frame reports from Windows (the built-in Performance Log Users group).
param([Parameter(Mandatory = $true)][ValidateSet('check', 'allow', 'remove')][string]$Action, [ValidatePattern('^(S-1-[\d-]{5,180})?$')][string]$Sid)
$env:SystemRoot = [IO.Path]::GetDirectoryName([Environment]::SystemDirectory); $env:ProgramFiles = [Environment]::GetFolderPath('ProgramFiles'); $env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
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
# Asks Windows directly by account number, which works in every language and for Microsoft accounts.
try {
  $name = (New-Object Security.Principal.SecurityIdentifier $group).Translate([Security.Principal.NTAccount]).Value.Split('\')[-1]
  $g = [ADSI]"WinNT://$env:COMPUTERNAME/$name,group"
  if ($Action -eq 'allow') { $g.Add("WinNT://$Sid") } else { $g.Remove("WinNT://$Sid") }
} catch {
  # 0x80070562 already a member, 0x80070561 not a member. Either way the wish is granted.
  $e = $_.Exception; while ($e.InnerException) { $e = $e.InnerException }
  if ($e.HResult -notin -2147023518, -2147023519) { [Console]::Error.WriteLine($e.Message); exit 3 }
}
exit 0
