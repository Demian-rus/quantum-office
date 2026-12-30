$ErrorActionPreference='Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') { throw 'Hosted Windows CI only' }
$exe=(Resolve-Path 'dist-storage-trial/QuantumOffice-StorageTrial.exe').Path
$trial=Join-Path $env:APPDATA 'com.quantumoffice.storage-trial'
$prod=Join-Path $env:APPDATA 'com.quantumoffice.desktop'
$prodLocal=Join-Path $env:LOCALAPPDATA 'com.quantumoffice.desktop'
if ((Test-Path $trial) -or (Test-Path $prod) -or (Test-Path $prodLocal)) { throw 'Expected disposable empty profile' }
New-Item -ItemType Directory -Path $prod,$prodLocal | Out-Null
# Valid SQLite sentinels, not merely unreadable placeholder files.
foreach ($name in @('bank.sqlite3','materials.sqlite3','drafts.sqlite3')) {
 $file=Join-Path $prod $name
 python -c "import sqlite3,sys; c=sqlite3.connect(sys.argv[1]); c.execute('CREATE TABLE sentinel(x TEXT)'); c.execute('INSERT INTO sentinel VALUES(?)',('synthetic production',)); c.execute('PRAGMA user_version=3'); c.commit(); c.close()" $file
 if ($LASTEXITCODE -ne 0) { throw 'Synthetic SQLite sentinel failed' }
}
Set-Content (Join-Path $prodLocal 'profile-sentinel') 'synthetic production WebView2 sentinel'
function Inventory {
 @(Get-ChildItem -LiteralPath $prod,$prodLocal -Recurse -Force -File | Sort-Object FullName | ForEach-Object { "$($_.FullName):$((Get-FileHash -LiteralPath $_.FullName).Hash)" }) -join "|"
}
$before=Inventory
$evidence=Join-Path (Get-Location) 'evidence/storage-trial'
New-Item -ItemType Directory -Force $evidence | Out-Null
function CanonicalPath([string]$value) {
 if ($value.StartsWith('\\?\UNC\', [StringComparison]::OrdinalIgnoreCase)) { $value='\\'+$value.Substring(8) }
 elseif ($value.StartsWith('\\?\', [StringComparison]::OrdinalIgnoreCase)) { $value=$value.Substring(4) }
 return [IO.Path]::GetFullPath($value).TrimEnd('\')
}
function ProfileArgument([string]$commandLine) {
 $m=[regex]::Match($commandLine,'(?:^|\s)--user-data-dir=(?:"([^"]+)"|([^\s"]+))(?=\s|$)')
 if (!$m.Success) { return $null }
 if ($m.Groups[1].Success) { return $m.Groups[1].Value }
 return $m.Groups[2].Value
}
function ObserveTrial($p,[string]$phase) {
 $p.Refresh()
 $all=@(Get-CimInstance Win32_Process)
 $owned=@([uint32]$p.Id)
 # Walk all generations, not just immediate children. No unrelated process
 # with a matching path may satisfy the assertion.
 do {
  $old=$owned.Count
  $owned+=@($all | Where-Object { $_.ParentProcessId -in $owned -and $_.ProcessId -notin $owned } | ForEach-Object { [uint32]$_.ProcessId })
 } while ($owned.Count -gt $old)
 $webviews=@($all | Where-Object { $_.Name -ieq 'msedgewebview2.exe' } | ForEach-Object {
  [ordered]@{pid=$_.ProcessId;parent=$_.ParentProcessId;created=$_.CreationDate;owned=($_.ProcessId -in $owned);commandLine=$_.CommandLine;profile=(ProfileArgument $_.CommandLine);exe=$_.ExecutablePath}
 })
 $ports=@(Get-NetTCPConnection -LocalPort 9222 -State Listen -ErrorAction SilentlyContinue | Select-Object LocalAddress,OwningProcess,State)
 $cdp=$null;$cdpError=$null
 if ($ports.Count -and !@($ports | Where-Object { $_.LocalAddress -notin @('127.0.0.1','::1') }).Count) {
  try { $cdp=Invoke-RestMethod 'http://127.0.0.1:9222/json/list' -TimeoutSec 2 } catch { $cdpError=$_.Exception.Message }
 }
 $report=[ordered]@{
  at=(Get-Date).ToUniversalTime().ToString('o');phase=$phase;pid=$p.Id;exited=$p.HasExited;title=if($p.HasExited){''}else{$p.MainWindowTitle};
  expectedProfile=(Join-Path $trial 'webview2');trialPath=$trial;productionPaths=@($prod,$prodLocal);
  profileExists=(Test-Path -LiteralPath (Join-Path $trial 'webview2'));descendants=@($all | Where-Object { $_.ProcessId -in $owned } | Select-Object Name,ProcessId,ParentProcessId,CreationDate,CommandLine,ExecutablePath);
  webviews=$webviews;ports=$ports;cdp=$cdp;cdpError=$cdpError
 }
 if ($p.HasExited) { $report.exitCode=$p.ExitCode }
 # Persist every state, including the first failed observation, before cleanup.
 ($report | ConvertTo-Json -Depth 9 -Compress) | Add-Content -LiteralPath (Join-Path $evidence "$phase-processes.jsonl") -Encoding utf8
 return $report
}
function WaitTrialReady($p,[string]$phase) {
 $deadline=(Get-Date).AddSeconds(90)
 $expected=CanonicalPath (Join-Path $trial 'webview2')
 # WebView2 uses EBWebView under the configured UDF for Chromium data.
 $permitted=@($expected,(Join-Path $expected 'EBWebView'))
 do {
  $r=ObserveTrial $p $phase
  if ($r.exited) { throw "Trial exited before readiness: $($r.exitCode)" }
  $ours=@($r.webviews | Where-Object { $_.owned })
  foreach ($w in $ours) {
   if ($w.profile -and (CanonicalPath $w.profile) -notin $permitted) { throw "Trial WebView2 uses unexpected user-data-dir: $($w.profile)" }
  }
  if (@($r.ports | Where-Object { $_.LocalAddress -notin @('127.0.0.1','::1') }).Count) { throw 'Non-loopback CDP' }
  $browser=@($ours | Where-Object { $_.profile -and $_.pid -in @($r.ports | ForEach-Object { $_.OwningProcess }) -and (CanonicalPath $_.profile) -in $permitted })
  $targets=@($r.cdp | Where-Object { $_.type -eq 'page' -and $_.url -match '^(https?://tauri\.localhost(?:/|$)|tauri://localhost(?:/|$))' })
  if ($r.title -like '*Storage Trial*' -and $browser.Count -and $targets.Count -and $r.profileExists) {
   $proof=[ordered]@{trialPid=$p.Id;browser=$browser;expectedProfile=$expected;targets=$targets;ports=$r.ports;observedAt=$r.at}
   $proof | ConvertTo-Json -Depth 9 | Set-Content -LiteralPath (Join-Path $evidence "$phase-ready.json")
   Write-Host ('PASS actual owned WebView2 profile and CDP '+($proof | ConvertTo-Json -Depth 9 -Compress))
   return
  }
  Start-Sleep -Milliseconds 250
 } while ((Get-Date) -lt $deadline)
 throw "Explicit isolated WebView2 profile and owned CDP not observed; see $phase-processes.jsonl"
}
function Refuse([string]$reason) {
 $p=Start-Process -FilePath $exe -PassThru
 if (!$p.WaitForExit(30000)) { Stop-Process -Id $p.Id -Force; throw "Unexpected startup: $reason" }
 if ($p.ExitCode -eq 0) { throw "Expected refusal: $reason" }
 if ((Inventory) -ne $before) { throw "Production sentinel changed: $reason" }
 Write-Host "PASS refused $reason before storage access"
}
# Environment redirection and reparse-point root must fail before a window.
$env:WEBVIEW2_USER_DATA_FOLDER=$prodLocal
try { Refuse 'WebView2 environment redirect' } finally { Remove-Item Env:WEBVIEW2_USER_DATA_FOLDER }
if (Test-Path $trial) { throw 'Trial created before environment check' }
New-Item -ItemType Junction -Path $trial -Target $prod | Out-Null
try { Refuse 'production junction' } finally { cmd /c rmdir "$trial"; if ($LASTEXITCODE -ne 0) { throw 'Junction removal failed' } }
# A WebView2 registry override must also be refused, without modifying an existing policy.
$policy='HKCU:\Software\Policies\Microsoft\Edge\WebView2\UserDataFolder'
if (Test-Path $policy) { throw 'Existing WebView2 policy in disposable runner' }
New-Item -Path $policy -Force | Out-Null
try {
 New-ItemProperty -Path $policy -Name 'QuantumOffice-StorageTrial.exe' -Value $prodLocal -PropertyType String | Out-Null
 Refuse 'WebView2 registry redirect'
} finally { Remove-Item -LiteralPath $policy -Force }
# Real WebView2 tests. Use only actual CI gate, never set GITHUB_ACTIONS or RUNNER_ENVIRONMENT.
$env:QO_STORAGE_SCALE_TEST='1'
$env:QO_ARCHIVE_PICKER_TEST='1'
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--remote-debugging-port=9222 --remote-debugging-address=127.0.0.1'
# The existing accepted native CI uses a per-executable HKLM policy, not
# merely the environment variable. The standalone trial accepts this exact
# value only under the unchanged actual hosted-CI gate.
$debugPolicy='HKLM:\SOFTWARE\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments'
if (Test-Path $debugPolicy) { throw 'Existing WebView2 debug policy in disposable runner' }
New-Item -Path $debugPolicy -Force | Out-Null
New-ItemProperty -Path $debugPolicy -Name 'QuantumOffice-StorageTrial.exe' -Value $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS -PropertyType String | Out-Null
function RunTrial([switch]$Reopen) {
 if (Get-NetTCPConnection -LocalPort 9222 -State Listen -ErrorAction SilentlyContinue) { throw 'CDP port occupied' }
 $p=Start-Process -FilePath $exe -PassThru
 try {
  $phase=if($Reopen){'reopen'}else{'initial'}
  WaitTrialReady $p $phase
  if (!$Reopen) { Refuse 'second trial instance' }
  if ($Reopen) { node tests/storage_trial_native.cjs --reopen } else { node tests/storage_trial_native.cjs }
  if ($LASTEXITCODE -ne 0) { throw 'Trial WebView2 test failed' }
  if (!$p.WaitForExit(30000)) { throw 'Trial did not close' }
 } catch {
  try { $last=ObserveTrial $p "$phase-failure"; Write-Host ($last | ConvertTo-Json -Depth 9 -Compress) } catch { Write-Warning "Diagnostic snapshot failed: $_" }
  throw
 } finally { if (!$p.HasExited) { Stop-Process -Id $p.Id -Force } }
 $deadline=(Get-Date).AddSeconds(40)
 while (Get-NetTCPConnection -LocalPort 9222 -State Listen -ErrorAction SilentlyContinue) {
  if ((Get-Date) -gt $deadline) { throw 'Previous WebView2 still running' }
  Start-Sleep -Milliseconds 250
 }
}
try {
 RunTrial
 RunTrial -Reopen
 foreach ($name in @('bank.sqlite3','materials.sqlite3','drafts.sqlite3')) {
  if (!(Test-Path (Join-Path $trial "data/$name"))) { throw "Missing isolated $name" }
 }
 foreach ($name in @('webview2','temp','exports','data/snapshots')) {
  if (!(Test-Path (Join-Path $trial $name))) { throw "Missing isolated $name" }
 }
 if (!(Test-Path (Join-Path $trial 'exports/trial.qbank.zip'))) { throw 'Missing trial archive' }
 if ((Inventory) -ne $before) { throw 'Production inventory changed' }
 # Inject hardlink only after closing the trial. Preserve its real synthetic DB.
 $bank=Join-Path $trial 'data/bank.sqlite3'
 $saved="$bank.saved"
 Move-Item -LiteralPath $bank -Destination $saved
 New-Item -ItemType HardLink -Path $bank -Target (Join-Path $prod 'bank.sqlite3') | Out-Null
 try { Refuse 'hardlink to production bank' } finally { Remove-Item -LiteralPath $bank; Move-Item -LiteralPath $saved -Destination $bank }
 # A copied database (no hard link) inside a marked trial directory must
 # be rejected too, independently for bank, Studio, and drafts.
 foreach ($name in @('bank.sqlite3','materials.sqlite3','drafts.sqlite3')) {
  $db=Join-Path $trial "data/$name"
  $saved="$db.saved"
  Move-Item -LiteralPath $db -Destination $saved
  Copy-Item -LiteralPath (Join-Path $prod $name) -Destination $db
  $copyHash=(Get-FileHash -LiteralPath $db).Hash
  try {
   Refuse "unmarked copied $name"
   if ((Get-FileHash -LiteralPath $db).Hash -ne $copyHash) { throw 'Unmarked database was changed' }
  } finally { Remove-Item -LiteralPath $db; Move-Item -LiteralPath $saved -Destination $db }
 }
 if ((Inventory) -ne $before) { throw 'Production inventory changed' }
 New-Item -ItemType Directory -Force evidence/storage-trial | Out-Null
 @{commit=$env:GITHUB_SHA;exeSha256=(Get-FileHash $exe).Hash;productionUnchanged=$true;reparseRejected=$true;hardlinkRejected=$true;webviewRedirectRejected=$true;webviewPolicyRejected=$true;actualWebviewProfile=$true;secondInstanceRejected=$true;unmarkedCopiesRejected=$true;persistentRestart=$true;manualPicker=$false} | ConvertTo-Json | Set-Content evidence/storage-trial/isolation.json
 Write-Host ('PASS trial executable SHA-256 '+(Get-FileHash $exe -Algorithm SHA256).Hash)
 Write-Host 'PASS trial isolation, production inventory, native persistence and ZIP64'
} finally {
 Remove-Item -LiteralPath $debugPolicy -Force
 Remove-Item Env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS,Env:QO_STORAGE_SCALE_TEST,Env:QO_ARCHIVE_PICKER_TEST -ErrorAction SilentlyContinue
}
