$ErrorActionPreference='Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') { throw 'Disposable hosted runner only' }
$root=Join-Path $env:APPDATA 'com.quantumoffice.desktop'
if (Test-Path $root) { throw 'Production profile must be absent on disposable runner' }
$policy='HKLM:\SOFTWARE\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments'
$name='quantum-office.exe'
if (Get-ItemProperty -Path $policy -Name $name -ErrorAction SilentlyContinue) { throw 'Existing policy' }
if (Get-NetTCPConnection -LocalPort 9222 -State Listen -ErrorAction SilentlyContinue) { throw 'CDP port occupied' }
New-Item -ItemType Directory -Force evidence/storage-integration | Out-Null
if (!(Test-Path $policy)) { New-Item -Path $policy -Force | Out-Null }
New-ItemProperty -Path $policy -Name $name -Value '--remote-debugging-port=9222 --remote-debugging-address=127.0.0.1' -PropertyType String -Force | Out-Null
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--remote-debugging-port=9222 --remote-debugging-address=127.0.0.1'
$env:QO_STORAGE_SCALE_TEST='1'
$env:QO_ARCHIVE_PICKER_TEST='1'
Remove-Item Env:QO_BANK_SCHEMA_V4 -ErrorAction SilentlyContinue
$p=$null
function Stop-App {
 if ($null -ne $script:p -and !$script:p.HasExited) { Stop-Process -Id $script:p.Id -Force; $script:p.WaitForExit() }
 $deadline=(Get-Date).AddSeconds(30)
 while (Get-NetTCPConnection -LocalPort 9222 -State Listen -ErrorAction SilentlyContinue) {
  if ((Get-Date) -gt $deadline) { throw 'Prior WebView2 listener did not exit' }
  Start-Sleep -Milliseconds 250
 }
}
function Check-Guards($phase) {
 python -c "import sqlite3,sys,json; c=sqlite3.connect(sys.argv[1]); rows=dict(c.execute('select name,sql from sqlite_schema where type=\'trigger\' and name like \'qo_prod_guard_%\'')); expected={f'qo_prod_guard_{t}_{op.lower()}':f'CREATE TRIGGER qo_prod_guard_{t}_{op.lower()} BEFORE {op} ON {t} BEGIN SELECT qo_storage_v4_writer(); END' for t in ['meta','tasks','assets','task_assets','ink_vectors','ink_raster_refs','ink_vector_refs','ink_recovery_raster_refs','ink_recovery_vector_refs','ink_catalogue'] for op in ['INSERT','UPDATE','DELETE']}; assert rows==expected,(len(rows),set(expected)-set(rows)); print(json.dumps({'count':len(rows),'definitions':rows}))" (Join-Path $root 'bank.sqlite3') | Set-Content "evidence/storage-integration/guards-$phase.json"
 if ($LASTEXITCODE -ne 0) { throw "Guard check $phase failed" }
}
function Start-App($exe,$phase) {
 $script:p=Start-Process -FilePath $exe -PassThru
 $env:QO_NATIVE_PID=[string]$script:p.Id
 node tests/storage_integration_native.cjs $phase
 if ($LASTEXITCODE -ne 0) { throw "Native $phase failed" }
}
try {
 $old=(Resolve-Path 'accepted/target-integration/debug/quantum-office.exe').Path
 $new=(Resolve-Path 'target-integration/debug/quantum-office.exe').Path
 Start-App $old seed
 # Check conflict while previous process is still open; must not modify bank.
 $blocked=Start-Process -FilePath $new -PassThru
 if (!$blocked.WaitForExit(15000)) { Stop-Process -Id $blocked.Id -Force; throw 'Parallel previous process was not refused' }
 if ($blocked.ExitCode -eq 0) { throw 'Parallel launch returned success' }
 Stop-App
 $fixture=Join-Path $env:RUNNER_TEMP 'qo-prior-v3-fixture.sqlite3'
 python -c "import sqlite3,sys; a=sqlite3.connect(sys.argv[1]); b=sqlite3.connect(sys.argv[2]); a.backup(b); print('Old schema:',b.execute('pragma user_version').fetchone()[0]); assert b.execute('pragma user_version').fetchone()[0]==3; b.close(); a.close()" (Join-Path $root 'bank.sqlite3') $fixture
 if ($LASTEXITCODE -ne 0) { throw 'Actual old fixture extraction failed' }
 $env:QO_INTEGRATION_FIXTURE=$fixture
 Push-Location src-tauri
 try {
  cargo test --locked --target-dir ../target-integration --features tauri/custom-protocol,storage-integration production_migration -- --nocapture
  if ($LASTEXITCODE -ne 0) { throw 'Native migration regression failed' }
 } finally { Pop-Location }
 Start-App $new migrate
 $blocked=Start-Process -FilePath $new -PassThru
 if (!$blocked.WaitForExit(15000)) { Stop-Process -Id $blocked.Id -Force; throw 'Second production instance not refused' }
 if ($blocked.ExitCode -eq 0) { throw 'Second instance returned success' }
 Stop-App
 Check-Guards restored
 Start-App $old old-after
 Stop-App
 Check-Guards obsolete-refused
 Start-App $new reopen
 Stop-App
 Check-Guards edited
 Start-App $old old-after
 Stop-App
 Start-App $new final-reopen
 Stop-App
 Check-Guards final-reopen
 # Independent evidence from original production paths on this disposable runner.
 python -c "import sqlite3,sys,json,os; c=sqlite3.connect(sys.argv[1]); j=sqlite3.connect(os.path.join(os.path.dirname(sys.argv[1]),'migration-v4','journal.sqlite3')); print(json.dumps({'schema':c.execute('pragma user_version').fetchone()[0],'journal':j.execute('select source_schema,state,digest,file_hash from attempts').fetchall()})); assert c.execute('pragma user_version').fetchone()[0]==4; assert j.execute('select count(*) from attempts where state=\'complete\'').fetchone()[0]==1" (Join-Path $root 'bank.sqlite3') | Set-Content evidence/storage-integration/native-journal.json
 if ($LASTEXITCODE -ne 0) { throw 'Journal verification failed' }
 # Actual small VHD exercises free-space refusal and retry with the old fixture.
 ./scripts/storage-integration-space.ps1
} finally {
 Stop-App
 Remove-ItemProperty -Path $policy -Name $name -ErrorAction Stop
 Remove-Item Env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS,Env:QO_STORAGE_SCALE_TEST,Env:QO_ARCHIVE_PICKER_TEST,Env:QO_INTEGRATION_FIXTURE -ErrorAction SilentlyContinue
}
