# Installs the Microsoft Store package the way a customer's PC would, then opens every page in it.
# The Store signs the real one. Here a throwaway certificate stands in, on a copy, and only on this test machine.
$ErrorActionPreference = 'Stop'
function Check($ok, $what) { if (-not $ok) { throw "FAILED: $what" } else { "ok  $what" } }
$cfg = (Get-Content -Raw (Join-Path $PSScriptRoot '..\package.json') | ConvertFrom-Json); $id = $cfg.build.appx
$pkg = (Resolve-Path (Join-Path $PSScriptRoot '..\dist\RigWingman-Store.appx')).Path
Add-Type -AssemblyName System.IO.Compression.FileSystem; $z = [IO.Compression.ZipFile]::OpenRead($pkg)
try { $e = $z.GetEntry('AppxManifest.xml'); $rd = New-Object IO.StreamReader($e.Open()); [xml]$m = $rd.ReadToEnd(); $rd.Close(); $names = @($z.Entries | ForEach-Object { $_.FullName }) } finally { $z.Dispose() }
"$($m.Package.Identity.OuterXml)"
Check ($m.Package.Identity.Name -eq $id.identityName -and $m.Package.Identity.Publisher -eq $id.publisher) 'the package carries the names Microsoft gave RigWingman'
Check ($m.Package.Properties.PublisherDisplayName -eq $id.publisherDisplayName) 'the shop name matches'
Check ($m.Package.Identity.Version -eq "$($cfg.version).0") "the version is $($cfg.version).0"
Check (-not ($names -match 'SampleAppx')) 'uses RigWingman pictures, not samples'
$tmp = Join-Path $env:TEMP 'store-test.appx'; Copy-Item $pkg $tmp -Force
$cert = New-SelfSignedCertificate -Type Custom -Subject $id.publisher -KeyUsage DigitalSignature -CertStoreLocation Cert:\CurrentUser\My -TextExtension @('2.5.29.37={text}1.3.6.1.5.5.7.3.3', '2.5.29.19={text}')
Export-Certificate -Cert $cert -FilePath "$env:TEMP\t.cer" | Out-Null; Import-Certificate -FilePath "$env:TEMP\t.cer" -CertStoreLocation Cert:\LocalMachine\TrustedPeople | Out-Null
$sign = Get-ChildItem 'C:\Program Files (x86)\Windows Kits\10\bin\*\x64\signtool.exe' | Sort-Object FullName | Select-Object -Last 1
& $sign.FullName sign /fd SHA256 /sha1 $cert.Thumbprint $tmp | Out-Null; Check ($LASTEXITCODE -eq 0) 'the test copy is signed'
try {
  Add-AppxPackage -Path $tmp; $app = Get-AppxPackage -Name $id.identityName; Check ([bool]$app) 'Windows installs it'; $exe = Join-Path $app.InstallLocation 'app\RigWingman.exe'; Check (Test-Path $exe) 'the app is in place'
  $places = @("$env:APPDATA\RigScout\self-test.json", "$env:LOCALAPPDATA\Packages\$($app.PackageFamilyName)\LocalCache\Roaming\RigScout\self-test.json"); $places | ForEach-Object { Remove-Item $_ -ErrorAction SilentlyContinue }
  Invoke-CommandInDesktopPackage -PackageFamilyName $app.PackageFamilyName -AppId $id.applicationId -Command $exe -Args '--self-test'
  $hit = $null; for ($i = 0; $i -lt 100 -and -not $hit; $i++) { Start-Sleep 3; $hit = $places | Where-Object { Test-Path $_ } | Select-Object -First 1 }
  Check ([bool]$hit) 'the Store app starts and finishes its tour'; Start-Sleep 1; $r = Get-Content -Raw -Encoding UTF8 $hit | ConvertFrom-Json
  Check (@($r.errors).Count -eq 0) "no errors on any page ($($r.errors -join '; '))"; $n = @($r.pages.PSObject.Properties).Count; Check ($n -gt 20) "opens every page ($n)"
  Check (($r.pages | ConvertTo-Json -Depth 3) -notmatch 'Ko-fi') 'the Store version never mentions Ko-fi'
  "Overview says: $(($r.pages.Overview -replace '\s+', ' ').Substring(0, 160))"
} finally { Get-Process RigWingman -ErrorAction SilentlyContinue | Stop-Process -Force; Get-AppxPackage -Name $id.identityName | Remove-AppxPackage; Get-ChildItem Cert:\LocalMachine\TrustedPeople, Cert:\CurrentUser\My | Where-Object { $_.Subject -eq $id.publisher } | Remove-Item; Remove-Item $tmp }
Check (-not (Get-AppxPackage -Name $id.identityName)) 'and uninstalls cleanly'
