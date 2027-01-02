# Switches between RigWingman's own power plans. The plans you already have are never edited.
param([Parameter(Mandatory = $true)][ValidateSet('get', 'set', 'remove')][string]$Action, [string]$Mode, [string]$Back, [switch]$All)
$env:SystemRoot = [IO.Path]::GetDirectoryName([Environment]::SystemDirectory); $env:ProgramFiles = [Environment]::GetFolderPath('ProgramFiles'); $env:PSModulePath = "$PSHOME\Modules;$env:ProgramFiles\WindowsPowerShell\Modules"
$ErrorActionPreference = 'Continue'; [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$cfg = [IO.Path]::Combine([Environment]::SystemDirectory, 'powercfg.exe'); $balanced = '381b4222-f694-41f0-9685-ff5bb260df2e'
# Name, lowest and highest processor speed in percent, boost style, and how much to favour saving energy.
$plans = [ordered]@{
  performance = @('52696753-636f-7574-5065-72666f726d01', 'RigWingman Performance', 80, 100, 2, 0)
  balanced = @('52696753-636f-7574-4261-6c616e636502', 'RigWingman Balanced', 5, 100, 3, 33)
  economy = @('52696753-636f-7574-4563-6f6e6f6d7903', 'RigWingman Economy', 5, 60, 0, 80)
}
function Build($p) {
  if (-not (Listed $p[0])) { [void](& $cfg /duplicatescheme $balanced $p[0] 2>&1); if (-not (Listed $p[0])) { throw 'NEEDADMIN' }; [void](& $cfg /changename $p[0] $p[1] 'Made by RigWingman. Safe to delete.' 2>&1) }
  foreach ($s in @('PROCTHROTTLEMIN', $p[2]), @('PROCTHROTTLEMAX', $p[3]), @('PERFBOOSTMODE', $p[4]), @('PERFEPP', $p[5])) {
    # On battery the lowest speed stays low, so a laptop does not run itself flat.
    $dc = if ($s[0] -eq 'PROCTHROTTLEMIN') { 5 } else { $s[1] }
    [void](& $cfg /setacvalueindex $p[0] SUB_PROCESSOR $s[0] $s[1] 2>&1); [void](& $cfg /setdcvalueindex $p[0] SUB_PROCESSOR $s[0] $dc 2>&1)
  }
}
function Use($id) { [void](& $cfg /setactive $id 2>&1); if ((Active) -ne $id.ToLower()) { throw 'NEEDADMIN' } }
function Active { if ((& $cfg /getactivescheme) -join ' ' -match '([0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12})') { $Matches[1].ToLower() } }
function Listed($id) { ((& $cfg /list) -join "`n") -match $id }
function State { $a = Active; $m = 'own'; foreach ($k in $plans.Keys) { if ($plans[$k][0] -eq $a) { $m = $k } }; $l = & $cfg /query $a SUB_PROCESSOR PROCTHROTTLEMAX; $h = $null; foreach ($x in $l) { if ($x -match 'AC.*0x([0-9a-f]{8})') { $h = [Convert]::ToInt32($Matches[1], 16) } }; [ordered]@{ mode = $m; id = $a; max = $h } }
try {
  if ($Action -eq 'set') {
    if ($Mode -eq 'own') {
      $to = if ($Back -match '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' -and (Listed $Back)) { $Back } else { $balanced }
      Use $to
    } else {
      $p = $plans[$Mode]; if (-not $p) { throw 'Unknown mode' }
      # With approval, all three plans are made at once, so later switches need no approval.
      if ($All) { foreach ($k in $plans.Keys) { Build $plans[$k] } } else { Build $p }
      Use $p[0]
    }
  }
  if ($Action -eq 'remove') { $a = Active; foreach ($k in $plans.Keys) { if ($plans[$k][0] -eq $a) { & $cfg /setactive $balanced }; if (Listed $plans[$k][0]) { [void](& $cfg /delete $plans[$k][0]) } } }
  State | ConvertTo-Json -Compress
} catch { $m = $_.Exception.Message; @{ error = $m; admin = ($m -eq 'NEEDADMIN') } | ConvertTo-Json -Compress }
