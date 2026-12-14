$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') { throw 'Disposable GitHub runner only' }
New-Item -ItemType Directory -Force evidence/native | Out-Null
$policy = 'HKLM:\SOFTWARE\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments'
$name = 'quantum-office.exe'
if (Get-ItemProperty -Path $policy -Name $name -ErrorAction SilentlyContinue) { throw 'Existing debug policy: refusing to overwrite' }
if (Get-NetTCPConnection -LocalPort 9222 -State Listen -ErrorAction SilentlyContinue) { throw 'CDP port already in use' }
$exe = (Resolve-Path 'src-tauri/target/debug/quantum-office.exe').Path
$data = Join-Path $env:APPDATA 'com.quantumoffice.desktop/bank.sqlite3'
if (Test-Path $data) { throw 'CI data must be absent' }
$hash = (Get-FileHash $exe -Algorithm SHA256).Hash
@{commit=$env:GITHUB_SHA; exeSha256=$hash; exe=$exe; data=$data; installed=$false} | ConvertTo-Json | Set-Content evidence/native/storage-scale01-launch.json
if (!(Test-Path $policy)) { New-Item -Path $policy -Force | Out-Null }
New-ItemProperty -Path $policy -Name $name -Value '--remote-debugging-port=9222 --remote-debugging-address=127.0.0.1' -PropertyType String -Force | Out-Null
$p = $null
try {
 $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--remote-debugging-port=9222 --remote-debugging-address=127.0.0.1'
 # The child process inherits environment at launch, not afterwards.
 if ($env:QO_BANK_BINARY_EXPECT -eq '0') { Remove-Item Env:QO_STORAGE_SCALE_TEST -ErrorAction SilentlyContinue } else { $env:QO_STORAGE_SCALE_TEST = '1' }
 if ($env:QO_BANK_BINARY_EXPECT -eq '1') { $env:QO_BANK_SCHEMA_V4 = '1'; $env:QO_ARCHIVE_PICKER_TEST = '1' } else { Remove-Item Env:QO_BANK_SCHEMA_V4 -ErrorAction SilentlyContinue }
 $p = Start-Process -FilePath $exe -PassThru
 $env:QO_NATIVE_PID = [string]$p.Id
 $deadline = (Get-Date).AddSeconds(60)
 do { Start-Sleep -Milliseconds 500; $p.Refresh() } until ($p.HasExited -or ($p.MainWindowHandle -ne 0) -or (Get-Date) -gt $deadline)
 if ($p.HasExited -or $p.MainWindowHandle -eq 0) { throw "Native window unavailable; exited=$($p.HasExited)" }
 $ports = @(Get-NetTCPConnection -LocalPort 9222 -State Listen -ErrorAction SilentlyContinue)
 if (@($ports | Where-Object { $_.LocalAddress -notin @('127.0.0.1','::1') }).Count -gt 0) { throw 'Non-loopback debug listener' }
 if ($env:QO_NATIVE_CATALOGUE_TEST -eq '1') {
  node tests/storage_scale01b_native_catalogue.cjs --template
  if ($LASTEXITCODE -ne 0) { throw 'Real witness fixture failed' }
  $env:QO_PRIOR_NATIVE_PID = [string]$p.Id
  Stop-Process -Id $p.Id -Force; $p.WaitForExit()
  $restartDeadline = (Get-Date).AddSeconds(30)
  while (Get-NetTCPConnection -LocalPort 9222 -State Listen -ErrorAction SilentlyContinue) {
   if ((Get-Date) -gt $restartDeadline) { throw 'Prior WebView2 listener did not exit' }
   Start-Sleep -Milliseconds 250
  }
  $env:QO_NATIVE_CATALOGUE_DB = $data
  Push-Location src-tauri
  try {
   cargo test --locked --features storage-scale-experiment zip_bank_seed_native_catalogue -- --ignored --nocapture
   if ($LASTEXITCODE -ne 0) { throw 'Native catalogue seed/restore failed' }
  } finally { Pop-Location }
  $p = Start-Process -FilePath $exe -PassThru
  $env:QO_NATIVE_PID = [string]$p.Id
  node tests/storage_scale01b_native_catalogue.cjs
 } elseif ($null -ne $env:QO_BANK_BINARY_EXPECT) {
  $env:QO_NATIVE_TEST = '1'
  node tests/ink_quality02_load.cjs
  if ($LASTEXITCODE -ne 0) { throw 'Real WebView2 load test failed' }
  node tests/storage_scale01b_memory.cjs --prepare
  if ($LASTEXITCODE -ne 0) { throw 'Native memory fixture preparation failed' }
  # The same runner and same persisted synthetic bank, but a new application
  # process. Do not mix the preparation/backup allocations with the opening run.
  $env:QO_PRIOR_NATIVE_PID = [string]$p.Id
  if (!$p.HasExited) { Stop-Process -Id $p.Id -Force; $p.WaitForExit() }
  $restartDeadline = (Get-Date).AddSeconds(30)
  while (Get-NetTCPConnection -LocalPort 9222 -State Listen -ErrorAction SilentlyContinue) {
   if ((Get-Date) -gt $restartDeadline) { throw 'Prior WebView2 listener did not exit' }
   Start-Sleep -Milliseconds 250
  }
  $p = Start-Process -FilePath $exe -PassThru
  $env:QO_NATIVE_PID = [string]$p.Id
  node tests/storage_scale01b_memory.cjs
  if ($LASTEXITCODE -ne 0) { throw 'Native memory test failed' }
  if ($env:QO_BANK_BINARY_EXPECT -eq '1') {
   node tests/storage_scale01b_native_zip_ui.cjs
   if ($LASTEXITCODE -ne 0) { throw 'Native ZIP64 UI test failed' }
  }
 } else { node tests/storage_scale01_native.cjs }
 if ($LASTEXITCODE -ne 0) { throw 'Real WebView2 test failed' }
} finally {
 $procs = Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe' OR Name='quantum-office.exe'" | Select-Object Name,ProcessId,ParentProcessId,ExecutablePath,CommandLine
 $ports = Get-NetTCPConnection -LocalPort 9222 -ErrorAction SilentlyContinue | Select-Object LocalAddress,State,OwningProcess
 @{processes=@($procs);ports=@($ports)} | ConvertTo-Json -Depth 6 | Set-Content evidence/native/storage-scale01-processes.json
 if ($null -ne $p -and !$p.HasExited) { Stop-Process -Id $p.Id -Force }
 Remove-ItemProperty -Path $policy -Name $name -ErrorAction Stop
 Remove-Item Env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS -ErrorAction SilentlyContinue
 Remove-Item Env:QO_STORAGE_SCALE_TEST -ErrorAction SilentlyContinue
}
