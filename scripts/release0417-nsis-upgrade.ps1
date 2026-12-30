$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or $env:RUNNER_OS -ne 'Windows'){throw 'Disposable hosted Windows only'}
$roots=@((Join-Path $env:APPDATA 'com.quantumoffice.desktop'),(Join-Path $env:LOCALAPPDATA 'com.quantumoffice.desktop'))
$install=Join-Path $env:LOCALAPPDATA 'Quantum Office';$exe=Join-Path $install 'quantum-office.exe'
foreach($r in ($roots+@($install))){if(Test-Path -LiteralPath $r){throw "Existing profile or installation forbidden: $r"}}
$out=New-Item -ItemType Directory -Force 'evidence/release-stabilization'
$old=Join-Path $env:RUNNER_TEMP 'Quantum-Office_0.4.16_x64-setup.exe'
$oldHash='594D02DE86C1982509203C4A64EB1542BC8850E6F0382B567E34079A2FD09673'
$oldProvenance='original-registered-installer'
$oldSource='6364f9fc3029cc53d959e3cdc2465296e9571303'
if($env:QO_REBUILT_RELEASE_FIXTURE -eq '1'){
 if((git -C released rev-parse HEAD).Trim() -ne $oldSource){throw 'Rebuilt fixture source mismatch'}
 if(!(Test-Path -LiteralPath $old)){throw 'Rebuilt NSIS fixture missing'}
 $fixture=Get-Content 'evidence/release-stabilization/rebuilt-fixture.json' -Raw | ConvertFrom-Json
 if($fixture.source -ne $oldSource -or $fixture.sha256 -ne (Get-FileHash -LiteralPath $old).Hash){throw 'Rebuilt fixture provenance mismatch'}
 $oldHash=$fixture.sha256
 $oldProvenance='rebuilt-from-pinned-released-source-not-original-bytes'
}
if(!(Test-Path $old) -or (Get-FileHash -LiteralPath $old).Hash -ne $oldHash){throw '0.4.16 installer missing or SHA mismatch'}
Write-Host "Previous NSIS provenance: $oldProvenance; source=$oldSource; SHA256=$oldHash"
$new=(Get-Item 'src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis/*0.4.17*x64-setup.exe').FullName
$script=(Resolve-Path 'src-tauri/nsis/release-0417-profile.ps1').Path
$policy='HKLM:\SOFTWARE\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments';$name='quantum-office.exe'
if(Get-ItemProperty -Path $policy -Name $name -ErrorAction SilentlyContinue){throw 'Existing WebView2 policy'}
if(Get-NetTCPConnection -LocalPort 9222 -State Listen -ErrorAction SilentlyContinue){throw 'CDP port occupied'}
New-Item -Path $policy -Force | Out-Null
New-ItemProperty -Path $policy -Name $name -Value '--remote-debugging-port=9222 --remote-debugging-address=127.0.0.1' -PropertyType String -Force | Out-Null
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--remote-debugging-port=9222 --remote-debugging-address=127.0.0.1'
$env:QO_STORAGE_SCALE_TEST='1';$env:QO_ARCHIVE_PICKER_TEST='1';$env:QO_EXPECTED_UPGRADE_VERSION='0.4.17'
Remove-Item Env:QO_BANK_SCHEMA_V4 -ErrorAction SilentlyContinue
function Stop-App($p){
 if(!$p.HasExited){
  if(!$p.CloseMainWindow() -or !$p.WaitForExit(30000)){throw 'Clean close failed; do not copy live profile'}
  if($p.ExitCode){throw 'App returned failure on close'}
 }
 $until=(Get-Date).AddSeconds(30)
 while((Get-NetTCPConnection -LocalPort 9222 -State Listen -ErrorAction SilentlyContinue) -or @(Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" | Where-Object {$_.CommandLine -match 'com\.quantumoffice\.desktop|quantum.office'}).Count){
  if((Get-Date) -gt $until){throw 'Prior WebView2 still running'}
  Start-Sleep -Milliseconds 250
 }
}
function Install-Office($setup,$version){
 $p=Start-Process -FilePath $setup -ArgumentList "/S /D=$install" -Wait -PassThru
 if($p.ExitCode -or (Get-Item -LiteralPath $exe).VersionInfo.ProductVersion -ne $version){throw "NSIS installation failed for $version ($($p.ExitCode))"}
}
function Run-Phase($phase){
 $p=Start-Process -FilePath $exe -PassThru
 $env:QO_NATIVE_PID=[string]$p.Id
 try{
  node tests/release_stabilization01.cjs $phase
  if($LASTEXITCODE -ne 0){throw "Installed WebView2 phase $phase failed"}
  Stop-App $p
 }finally{if(!$p.HasExited){Stop-Process -Id $p.Id -Force;$p.WaitForExit()}}
}
try{
 Install-Office $old '0.4.16'
 $oldExeHash=(Get-FileHash $exe).Hash
 Run-Phase seed
 # Gate must refuse a running process rather than kill it or migrate the bank.
 $live=Start-Process -FilePath $exe -PassThru
 try{
  $env:QO_NATIVE_PID=[string]$live.Id
  node -e "require('./tests/task1664_cdp.cjs').connectNative('release-0417-live-block').then(x=>x.browser.close()).catch(e=>{console.error(e);process.exitCode=1})"
  if($LASTEXITCODE){throw 'Old installed app not ready'}
  $blocked=Start-Process -FilePath $new -ArgumentList "/S /D=$install" -Wait -PassThru
  if(!$blocked.ExitCode -or $live.HasExited -or (Get-FileHash $exe).Hash -ne $oldExeHash){throw 'Installer did not safely block running old app'}
  Stop-App $live
 }finally{if(!$live.HasExited){Stop-Process -Id $live.Id -Force;$live.WaitForExit()}}
 # Independent cold readback using the previously accepted SQLite verifier.
 $beforeLog=python scripts/release0416-profile-backup.py
 if($LASTEXITCODE -ne 0){throw 'Independent cold backup failed'}
 $before=$beforeLog[0];$beforeLog | Set-Content (Join-Path $out 'cold-backup.log')
 Install-Office $new '0.4.17'
 $base=Join-Path $env:LOCALAPPDATA 'QuantumOffice-Backups'
 $backup=Get-ChildItem -LiteralPath $base -Directory | Where-Object {$_.Name -like 'release-0417-*' -and $_.Name -notlike '*.incomplete'} | Sort-Object LastWriteTime -Descending | Select-Object -First 1
 if(!$backup){throw 'NSIS cold backup missing'}
 powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $script -VerifyArchive $backup.FullName
 if($LASTEXITCODE){throw 'Installer cold backup verification failed'}
 # Verify every live byte after NSIS, before the first 0.4.17 launch.
 python -c "import sys,pathlib,importlib.util; s=importlib.util.spec_from_file_location('backup','scripts/release0416-profile-backup.py');m=importlib.util.module_from_spec(s);s.loader.exec_module(m);a=pathlib.Path(sys.argv[1]);x=m.verify_archive(a);assert all(m.inventory(pathlib.Path(p))==x['inventory'][k] for k,p in x['roots'].items());b=pathlib.Path(sys.argv[2]);assert all(m.inventory(b/k)==x['inventory'][k] for k in x['roots']);print('PASS exact pre-migration trees and NSIS cold copy')" $before $backup.FullName
 if($LASTEXITCODE){throw 'NSIS modified profile before migration or cold copy differs'}
 $shortcuts=@(Get-ChildItem (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'),([Environment]::GetFolderPath('Desktop')) -Filter '*.lnk' -Recurse -ErrorAction SilentlyContinue)
 $shell=New-Object -ComObject WScript.Shell
 $officeLinks=@($shortcuts | ForEach-Object {$shell.CreateShortcut($_.FullName)} | Where-Object {$_.TargetPath -match '(?i)quantum-office\.exe$'})
 if(!$officeLinks.Count -or @($officeLinks | Where-Object {$_.TargetPath -ne $exe}).Count){throw 'Missing or stale Office shortcut'}
 $installedHash=(Get-FileHash $exe).Hash
 if($installedHash -eq $oldExeHash){throw 'Old EXE was not replaced'}
 Run-Phase upgrade
 Run-Phase restart
 python -c "import sqlite3,sys; c=sqlite3.connect(sys.argv[1]); assert c.execute('pragma user_version').fetchone()[0]==4; assert c.execute('select count(*) from sqlite_schema where type=\'trigger\' and name like \'qo_prod_guard_%\'').fetchone()[0]==30; assert c.execute('pragma integrity_check').fetchone()[0]=='ok'; print('PASS v4 and 30 persistent guards')" (Join-Path $roots[0] 'bank.sqlite3')
 if($LASTEXITCODE){throw 'Final bank verification failed'}
 powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $script -VerifyArchive $backup.FullName
 if($LASTEXITCODE){throw 'Pre-upgrade backup changed during migration'}
 $proof=[ordered]@{status='PASS';version='0.4.17';commit=$env:GITHUB_SHA;oldInstallerSha256=$oldHash;oldInstallerProvenance=$oldProvenance;oldSourceCommit=$oldSource;originalInstallerByteMatch=($oldProvenance -eq 'original-registered-installer');installerSha256=(Get-FileHash $new).Hash;installedExeSha256=$installedHash;actualNSIS=$true;runningAppRefused=$true;coldBothTreesVerified=$true;beforeLaunchUnchanged=$true;schema=4;writerGuards=30;restart=$true}
 $proof | ConvertTo-Json | Set-Content (Join-Path $out 'nsis-passed.json')
 $proof | ConvertTo-Json -Compress | Write-Output
}finally{
 Remove-ItemProperty -Path $policy -Name $name -ErrorAction Stop
 Remove-Item Env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS,Env:QO_STORAGE_SCALE_TEST,Env:QO_ARCHIVE_PICKER_TEST,Env:QO_EXPECTED_UPGRADE_VERSION -ErrorAction SilentlyContinue
}
