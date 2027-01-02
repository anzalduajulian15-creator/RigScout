# Lists VPN connections saved in Windows, and counts traffic through whichever VPN is on. Reports no addresses.
param([string]$Action = 'list', [int]$ParentPid)
$env:SystemRoot = [IO.Path]::GetDirectoryName([Environment]::SystemDirectory); $env:ProgramFiles = [Environment]::GetFolderPath('ProgramFiles'); $env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
if ($Action -eq 'list') {
  $out = @(); foreach ($all in $false, $true) { try { foreach ($v in Get-VpnConnection -AllUserConnection:$all) { $out += [ordered]@{ name = $v.Name; on = $v.ConnectionStatus -eq 'Connected' } } } catch { } }
  [ordered]@{ saved = @($out) } | ConvertTo-Json -Depth 3 -Compress; exit
}
while (Get-Process -Id $ParentPid -ErrorAction SilentlyContinue) {
  $rows = @()
  foreach ($n in [Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()) {
    if ([string]$n.OperationalStatus -ne 'Up') { continue }
    $kind = "$($n.Name) $($n.Description)"
    if ([string]$n.NetworkInterfaceType -ne 'Ppp' -and $kind -notmatch 'VPN|WARP|WireGuard|Wintun|TAP-|NordLynx|OpenVPN|Tailscale|Proton|Mullvad') { continue }
    if ($kind -match 'Hyper-V|vEthernet|Loopback') { continue }
    try { $s = $n.GetIPStatistics(); $rows += [ordered]@{ name = $n.Name; about = $n.Description; ras = [string]$n.NetworkInterfaceType -eq 'Ppp'; down = $s.BytesReceived; up = $s.BytesSent } } catch { }
  }
  [Console]::Out.WriteLine((ConvertTo-Json -Compress -Depth 3 ([ordered]@{ links = @($rows) })))
  Start-Sleep -Milliseconds 2000
}
