$ErrorActionPreference='Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') { throw 'Disposable hosted runner only' }
$root=Join-Path $env:APPDATA 'com.quantumoffice.desktop'
if (Test-Path $root) { throw 'Production profile must be absent on disposable runner' }
$policy='HKLM:\SOFTWARE\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments'
$name='quantum-office.exe'
if (Get-ItemProperty -Path $policy -Name $name -ErrorAction SilentlyContinue) { throw 'Existing policy' }
if (Get-NetTCPConnection -LocalPort 9222 -State Listen -ErrorAction SilentlyContinue) { throw 'CDP port occupied' }
if (!(Test-Path $policy)) { New-Item -Path $policy -Force | Out-Null }
New-ItemProperty -Path $policy -Name $name -Value '--remote-debugging-port=9222 --remote-debugging-address=127.0.0.1' -PropertyType String -Force | Out-Null
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--remote-debugging-port=9222 --remote-debugging-address=127.0.0.1'
$env:QO_STORAGE_SCALE_TEST='1'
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
try {
 $exe=(Resolve-Path 'src-tauri/target/debug/quantum-office.exe').Path
 foreach($phase in @('create','reopen')) {
  $script:p=Start-Process -FilePath $exe -PassThru
  $env:QO_NATIVE_PID=[string]$script:p.Id
  node tests/illustration_library01_native.cjs $phase
  if ($LASTEXITCODE -ne 0) { throw "Native $phase failed" }
  Stop-App
 }
} finally {
 Stop-App
 Remove-ItemProperty -Path $policy -Name $name -ErrorAction Stop
 Remove-Item Env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS,Env:QO_STORAGE_SCALE_TEST -ErrorAction SilentlyContinue
}
