param([Parameter(Mandatory)][string]$ExpectedSid)
$ErrorActionPreference='Stop'
$id=[Security.Principal.WindowsIdentity]::GetCurrent()
if($id.User.Value -ne $ExpectedSid -or $id.Name -notmatch '\\QoQA[0-9a-f]{8}$'){throw 'Not the provisioned test user'}
if(([Security.Principal.WindowsPrincipal]$id).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)){throw 'Installer must run unelevated'}
$account=$id.Name.Split('\')[-1]
$profileDir=[Environment]::GetFolderPath('UserProfile')
if((Split-Path $profileDir -Leaf) -ne $account){throw 'Wrong profile'}
$env:USERPROFILE=$profileDir
$env:APPDATA=[Environment]::GetFolderPath('ApplicationData')
$env:LOCALAPPDATA=[Environment]::GetFolderPath('LocalApplicationData')
foreach($v in @($env:APPDATA,$env:LOCALAPPDATA)){if(!$v.StartsWith($profileDir+'\',[StringComparison]::OrdinalIgnoreCase)){throw 'Foreign application path'}}
$env:USERNAME=$account
$env:TEMP=Join-Path $env:LOCALAPPDATA 'Temp';$env:TMP=$env:TEMP
$work=New-Item -Type Directory -Path (Join-Path $profileDir 'Acceptance')
$log=Join-Path $work 'stage.log'
function Note($text){Add-Content -Encoding UTF8 -LiteralPath $log -Value ("{0:o} {1}" -f [datetime]::Now,$text)}
$install=Join-Path $env:LOCALAPPDATA 'Quantum Office'
$exe=Join-Path $install 'quantum-office.exe'
$roots=@{roaming=(Join-Path $env:APPDATA 'com.quantumoffice.desktop');local=(Join-Path $env:LOCALAPPDATA 'com.quantumoffice.desktop')}
function Start-TestProcess($file,$arguments,$directory){
 $info=New-Object Diagnostics.ProcessStartInfo
 $info.FileName=$file;$info.Arguments=$arguments;$info.WorkingDirectory=$directory
 $info.UseShellExecute=$false;$info.CreateNoWindow=$true;$info.WindowStyle='Hidden'
 return [Diagnostics.Process]::Start($info)
}
function Wait-ForColdProfile{
 for($attempt=0;$attempt -lt 60;$attempt++){
  $busy=$false
  foreach($dbroot in $roots.Values){
   if(!(Test-Path -LiteralPath $dbroot)){continue}
   try{
    foreach($f in Get-ChildItem -LiteralPath $dbroot -Recurse -File -Force -ErrorAction Stop){
     $read=[IO.File]::Open($f.FullName,[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::None);$read.Dispose()
    }
   }catch{$busy=$true;break}
  }
  if(!$busy){return}
  Start-Sleep -Seconds 1
 }
 throw 'WebView2 profile is still busy after application exit'
}
function Check-Version($version){
 if((Get-Item -LiteralPath $exe).VersionInfo.ProductVersion -ne $version){throw "Installed version mismatch $version"}
 $reg=@(Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*' -EA SilentlyContinue|Where-Object DisplayName -eq 'Quantum Office')
 if($reg.Count -ne 1 -or $reg[0].DisplayVersion -ne $version){throw 'Missing per-user installer registration'}
}
function Install-Version($version){
 if(Get-Process quantum-office -EA SilentlyContinue){throw 'An Office instance is open; installer refused'}
 $setup=Join-Path $PSScriptRoot ("setup-"+$version+".exe")
 $expected=if($version -eq '0.4.15'){'19D1366F9DD187D1ACB5AA8406CF40D8F6EA04351A8268BBAA2C4DA25C8D052E'}else{'594D02DE86C1982509203C4A64EB1542BC8850E6F0382B567E34079A2FD09673'}
 if((Get-FileHash -LiteralPath $setup).Hash -ne $expected){throw 'Unexpected installer'}
 $proc=Start-TestProcess $setup ("/S /D="+$install) $PSScriptRoot
 if(!$proc.WaitForExit(240000) -or $proc.ExitCode -ne 0){throw "NSIS failed $version"}
 Check-Version $version;Note "PASS NSIS $version"
}
function Run-Stage($stage){
 $listener=[Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,0)
 $listener.Start();$port=$listener.LocalEndpoint.Port;$listener.Stop()
 $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS="--remote-debugging-address=127.0.0.1 --remote-debugging-port=$port"
 Note "Starting $stage"
 $proc=Start-TestProcess $exe '' $install
 try{
  $ErrorActionPreference='Continue'
  & "$env:ProgramFiles\nodejs\node.exe" (Join-Path $PSScriptRoot 'release0416_installed.cjs') $stage $port $work.FullName 2>&1 | ForEach-Object {Note $_.ToString()}
  $ErrorActionPreference='Stop'
  if($LASTEXITCODE -ne 0){throw "Installed stage failed: $stage"}
  $proc.Refresh()
  if(!$proc.HasExited){
   if(!$proc.CloseMainWindow() -or !$proc.WaitForExit(30000)){throw "No orderly application close: $stage"}
  }
  if($proc.ExitCode -ne 0){throw "Unclean exit: $stage"}
  Wait-ForColdProfile;Note "PASS orderly close $stage"
 }finally{if(!$proc.HasExited){$proc.Kill();$proc.WaitForExit()}}
}
function Manifest($root){
 $base=(Resolve-Path -LiteralPath $root).Path
 foreach($file in @(Get-ChildItem -LiteralPath $base -Recurse -Force -File | Sort-Object FullName)){
  $rel=$file.FullName.Substring($base.Length+1)
  "$rel $((Get-FileHash -LiteralPath $file.FullName).Hash)"
 }
}
function Same($a,$b){if(@(Compare-Object @($a) @($b)).Count){throw 'Cold recovery image mismatch'}}
function Save-Cold($name){
 $dest=New-Item -Type Directory -Path (Join-Path $work $name)
 foreach($key in $roots.Keys){
  $copy=Join-Path $dest $key;Copy-Item -LiteralPath $roots[$key] -Destination $copy -Recurse -Force
  Same (Manifest $roots[$key]) (Manifest $copy)
 }
}
function Restore-Cold($name){
 foreach($key in $roots.Keys){
  $source=Join-Path (Join-Path $work $name) $key
  $dest=$roots[$key]
  $parent=(Resolve-Path -LiteralPath (Split-Path $dest)).Path
  if(!$parent.StartsWith($profileDir+'\',[StringComparison]::OrdinalIgnoreCase) -or (Split-Path $dest -Leaf) -ne 'com.quantumoffice.desktop'){throw 'Foreign restore target'}
  if(Test-Path -LiteralPath $dest){Rename-Item -LiteralPath $dest -NewName ('displaced-'+[guid]::NewGuid().ToString('N'))}
  Copy-Item -LiteralPath $source -Destination $dest -Recurse -Force;Same (Manifest $source) (Manifest $dest)
 }
}
try{
 if((Test-Path -LiteralPath $install) -or (Test-Path -LiteralPath $roots.roaming) -or (Test-Path -LiteralPath $roots.local)){throw 'Test account was not empty'}
 Install-Version '0.4.15';Run-Stage 'seed';Run-Stage 'baseline';Save-Cold 'cold-old'
 Install-Version '0.4.16'
 foreach($key in $roots.Keys){Same (Manifest $roots[$key]) (Manifest (Join-Path (Join-Path $work 'cold-old') $key))}
 Run-Stage 'upgrade';Run-Stage 'restart';Save-Cold 'cold-new';Restore-Cold 'cold-new';Run-Stage 'restored'
 $uninstaller=Join-Path $install 'uninstall.exe'
 $proc=Start-TestProcess $uninstaller "/S _?=$install" $install
 if(!$proc.WaitForExit(120000) -or $proc.ExitCode -ne 0 -or (Test-Path -LiteralPath $exe)){throw 'Test uninstall failed'}
 Install-Version '0.4.15';Restore-Cold 'cold-old';Run-Stage 'rollback'
 Note 'PASS final installed acceptance';exit 0
}catch{Note ("FAIL "+$_.Exception.Message);exit 1}
