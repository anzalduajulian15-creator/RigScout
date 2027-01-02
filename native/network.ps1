# Describes the connection in use and pings the router and the internet. Never reads the network's name or address.
$env:SystemRoot = [IO.Path]::GetDirectoryName([Environment]::SystemDirectory); $env:ProgramFiles = [Environment]::GetFolderPath('ProgramFiles'); $env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$out = [ordered]@{ type = $null; linkMbps = $null; vpn = $false; signal = $null; band = $null; wifiHidden = $false; router = @(); internet = @(); error = $null }
$gate = $null
try {
  $route = Get-NetRoute -DestinationPrefix '0.0.0.0/0' | Sort-Object { $_.RouteMetric + $_.InterfaceMetric } | Select-Object -First 1
  if ($route) {
    if ($route.NextHop -ne '0.0.0.0') { $gate = $route.NextHop }
    $a = Get-NetAdapter -InterfaceIndex $route.InterfaceIndex
    $kind = [string]$a.PhysicalMediaType + ' ' + [string]$a.MediaType + ' ' + [string]$a.InterfaceDescription
    $out.type = if ($kind -match '802\.11|Wi-?Fi|Wireless') { 'Wi-Fi' } elseif ($kind -match 'VPN|WireGuard|TAP-|Tunnel|Wintun') { 'VPN' } else { 'Cable' }
    $out.vpn = $out.type -eq 'VPN'
    if ($a.ReceiveLinkSpeed) { $out.linkMbps = [math]::Round($a.ReceiveLinkSpeed / 1e6) }
  }
} catch { $out.error = $_.Exception.Message }
if ($out.type -eq 'Wi-Fi') {
  try {
    $text = (netsh wlan show interfaces) -join "`n"
    if ($text -match ':\s*(\d{1,3})%') { $out.signal = [int]$Matches[1] }
    if ($text -match '(2[.,]4|5|6) GHz') { $out.band = $Matches[1].Replace(',', '.') + ' GHz' }
    # Windows 11 hides this from every program while location is off.
    if ($null -eq $out.signal) { $out.wifiHidden = $true }
  } catch { $out.wifiHidden = $true }
}
$ping = New-Object Net.NetworkInformation.Ping
function Once($to) { try { $r = $ping.Send($to, 900); if ($r.Status -eq 'Success') { [double]$r.RoundtripTime } else { -1 } } catch { -1 } }
for ($i = 0; $i -lt 25; $i++) {
  if ($gate) { $out.router += Once $gate }
  $out.internet += Once '1.1.1.1'
  Start-Sleep -Milliseconds 70
}
$out | ConvertTo-Json -Depth 4 -Compress
