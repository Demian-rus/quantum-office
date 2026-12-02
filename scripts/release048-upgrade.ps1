$ErrorActionPreference='Stop'
if ($env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or $env:RUNNER_OS -ne 'Windows') {throw 'Isolated Windows runner required'}
$data=Join-Path $env:APPDATA 'com.quantumoffice.desktop'
if (Test-Path -LiteralPath $data) {throw 'Existing profile'}
$out=New-Item -ItemType Directory -Force 'evidence/release048-ci'
$old=Join-Path $env:RUNNER_TEMP 'Quantum-Office_0.4.7_x64-setup.exe'
if ((Get-FileHash $old).Hash -ne 'AB94DDF7B4D0162B40197F8D9B3F2B391F39BA0B6E18F97EFD4891A1F6C78734') {throw '0.4.7 SHA mismatch'}
$new=(Get-Item 'src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis/*0.4.8*x64-setup.exe').FullName
$install=Join-Path $env:LOCALAPPDATA 'Quantum Office Release CI'
$exe=Join-Path $install 'quantum-office.exe'
function Install-Office($setup,$version) {
 $p=Start-Process $setup -ArgumentList "/S /D=$install" -WindowStyle Hidden -Wait -PassThru
 if ($p.ExitCode -or (Get-Item $exe).VersionInfo.ProductVersion -ne $version) {throw "Install failed for $version"}
}
function Test-Stage($stage) {
 $p=Start-Process $exe -WindowStyle Hidden -PassThru
 try {
  node tests/release048_native.cjs $stage
  if ($LASTEXITCODE) {throw "Installed check failed in $stage"}
  if (!$p.CloseMainWindow() -or !$p.WaitForExit(20000) -or $p.ExitCode) {throw 'Clean close failed'}
 } finally {if (!$p.HasExited) {Stop-Process -Id $p.Id}}
}
$policy='HKLM:\SOFTWARE\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments'
New-Item -Path $policy -Force | Out-Null
New-ItemProperty $policy -Name 'quantum-office.exe' -PropertyType String -Value '--remote-debugging-port=9222 --remote-debugging-address=127.0.0.1' | Out-Null
try {
 Install-Office $old '0.4.7'
 Test-Stage old
 Install-Office $new '0.4.8'
 Test-Stage new
 Test-Stage restart
 @{version='0.4.8';commit=$env:GITHUB_SHA;sha256=(Get-FileHash $new).Hash;installed=(Get-FileHash $exe).Hash} | ConvertTo-Json | Set-Content (Join-Path $out 'passed.json')
} finally {Remove-ItemProperty -Path $policy -Name 'quantum-office.exe'}
