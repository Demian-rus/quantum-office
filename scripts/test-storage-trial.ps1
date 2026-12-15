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
  $deadline=(Get-Date).AddSeconds(90)
  do { Start-Sleep -Milliseconds 500; $p.Refresh() } until ($p.HasExited -or $p.MainWindowTitle -like '*Storage Trial*' -or (Get-Date) -gt $deadline)
  if ($p.HasExited -or $p.MainWindowTitle -notlike '*Storage Trial*') { throw 'Trial window not available' }
  $profile=Join-Path $trial 'webview2'
  $webviews=@(Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" | Where-Object { $_.CommandLine -like "*$profile*" -and $_.CommandLine -like '*--user-data-dir=*' })
  if (!$webviews.Count) { throw 'Explicit isolated WebView2 profile not observed' }
  if (@($webviews | Where-Object { $_.CommandLine -like "*$prod*" -or $_.CommandLine -like "*$prodLocal*" }).Count) { throw 'Trial WebView2 referenced production profile' }
  Write-Host 'PASS actual WebView2 process uses trial user-data directory'
  if (!$Reopen) { Refuse 'second trial instance' }
  $ports=@(Get-NetTCPConnection -LocalPort 9222 -State Listen -ErrorAction SilentlyContinue)
  if (@($ports | Where-Object { $_.LocalAddress -notin @('127.0.0.1','::1') }).Count) { throw 'Non-loopback CDP' }
  if ($Reopen) { node tests/storage_trial_native.cjs --reopen } else { node tests/storage_trial_native.cjs }
  if ($LASTEXITCODE -ne 0) { throw 'Trial WebView2 test failed' }
  if (!$p.WaitForExit(30000)) { throw 'Trial did not close' }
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
 Write-Host 'PASS trial isolation, production inventory, native persistence and ZIP64'
} finally {
 Remove-Item -LiteralPath $debugPolicy -Force
 Remove-Item Env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS,Env:QO_STORAGE_SCALE_TEST,Env:QO_ARCHIVE_PICKER_TEST -ErrorAction SilentlyContinue
}
