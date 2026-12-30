$ErrorActionPreference='Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') { throw 'Disposable hosted runner only' }
$roots=@((Join-Path $env:APPDATA 'com.quantumoffice.desktop'),(Join-Path $env:LOCALAPPDATA 'com.quantumoffice.desktop'))
foreach($root in $roots){if(Test-Path $root){throw 'Existing profile forbidden'}}
$install=Join-Path $env:LOCALAPPDATA 'Quantum Office'
if(Test-Path $install){throw 'Existing installation forbidden'}
$policy='HKLM:\SOFTWARE\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments'
$name='quantum-office.exe'
if(Get-ItemProperty -Path $policy -Name $name -ErrorAction SilentlyContinue){throw 'Existing policy'}
if(Get-NetTCPConnection -LocalPort 9222 -State Listen -ErrorAction SilentlyContinue){throw 'CDP port occupied'}
New-Item -ItemType Directory -Force $install,evidence/release-stabilization | Out-Null
if(!(Test-Path $policy)){New-Item -Path $policy -Force | Out-Null}
New-ItemProperty -Path $policy -Name $name -Value '--remote-debugging-port=9222 --remote-debugging-address=127.0.0.1' -PropertyType String -Force | Out-Null
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--remote-debugging-port=9222 --remote-debugging-address=127.0.0.1'
$env:QO_STORAGE_SCALE_TEST='1'
$env:QO_ARCHIVE_PICKER_TEST='1'
Remove-Item Env:QO_BANK_SCHEMA_V4 -ErrorAction SilentlyContinue
$exe=Join-Path $install $name
$p=$null
function Stop-App {
 if($null -ne $script:p -and !$script:p.HasExited){Stop-Process -Id $script:p.Id -Force;$script:p.WaitForExit()}
 $deadline=(Get-Date).AddSeconds(30)
 while(Get-NetTCPConnection -LocalPort 9222 -State Listen -ErrorAction SilentlyContinue){if((Get-Date) -gt $deadline){throw 'Old WebView2 listener still open'};Start-Sleep -Milliseconds 250}
}
function Run-Phase($phase){
 $script:p=Start-Process -FilePath $exe -PassThru
 $env:QO_NATIVE_PID=[string]$script:p.Id
 node tests/release_stabilization01.cjs $phase
 if($LASTEXITCODE -ne 0){throw "Release stabilization $phase failed"}
 Stop-App
}
try {
 $old=(Resolve-Path 'released/target-stabilization/debug/quantum-office.exe').Path
 $new=(Resolve-Path 'target-stabilization/debug/quantum-office.exe').Path
 Copy-Item $old $exe
 Run-Phase seed
 # Existing cold-backup tool verifies both trees and a disposable SQLite readback.
 $backupLog=python scripts/release0416-profile-backup.py
 if($LASTEXITCODE -ne 0){throw 'Cold backup failed'}
 $backupLog | Set-Content evidence/release-stabilization/cold-backup.log
 $backup=$backupLog[0]
 python scripts/release0416-profile-backup.py --verify $backup
 if($LASTEXITCODE -ne 0){throw 'Cold backup verification failed'}
 # Simulate replacement at the same path, not an installer or release.
 Copy-Item $new $exe -Force
 if((Get-FileHash $exe).Hash -ne (Get-FileHash $new).Hash){throw 'Candidate identity mismatch'}
 Run-Phase upgrade
 Run-Phase restart
 python scripts/release0416-profile-backup.py --verify $backup
 if($LASTEXITCODE -ne 0){throw 'Old cold copy changed'}
 python -c "import sqlite3,sys; c=sqlite3.connect(sys.argv[1]); assert c.execute('pragma user_version').fetchone()[0]==4; assert c.execute('select count(*) from sqlite_schema where type=\'trigger\' and name like \'qo_prod_guard_%\'').fetchone()[0]==30; assert c.execute('pragma integrity_check').fetchone()[0]=='ok'; print('PASS v4 and 30 guards')" (Join-Path $roots[0] 'bank.sqlite3')
 if($LASTEXITCODE -ne 0){throw 'Final bank verification failed'}
}finally{
 Stop-App
 Remove-ItemProperty -Path $policy -Name $name -ErrorAction Stop
 Remove-Item Env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS,Env:QO_STORAGE_SCALE_TEST,Env:QO_ARCHIVE_PICKER_TEST -ErrorAction SilentlyContinue
}
