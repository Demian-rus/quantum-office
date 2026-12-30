param([Parameter(Mandatory)][string]$Source,[Parameter(Mandatory)][string]$Result)
# The outer caller stages only the two verified installers and test dependencies.
# All installation, application and recovery work runs as the new standard user.
$ErrorActionPreference='Stop'
$identity=[Security.Principal.WindowsIdentity]::GetCurrent()
if(!([Security.Principal.WindowsPrincipal]$identity).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)){throw 'UAC administrator token required'}
$tag=[guid]::NewGuid().ToString('N').Substring(0,8)
$name='QoQA'+$tag
$payload=Join-Path $env:ProgramData ('QuantumOfficeAcceptance-'+$tag)
$created=$null;$child=$null;$status=1
function Note($line){Add-Content -Encoding UTF8 -LiteralPath (Join-Path $Result 'controller.log') -Value ("{0:o} {1}" -f [datetime]::Now,$line)}
try{
 if((Test-Path -LiteralPath $payload) -or (Get-LocalUser -Name $name -EA SilentlyContinue)){throw 'Test identity is in use'}
 $bytes=New-Object 'byte[]' 32;$rng=[Security.Cryptography.RandomNumberGenerator]::Create()
 try{$rng.GetBytes($bytes)}finally{$rng.Dispose()}
 $secret=ConvertTo-SecureString (('aA1!'+[Convert]::ToBase64String($bytes))) -AsPlainText -Force
 $created=New-LocalUser -Name $name -Password $secret -AccountExpires (Get-Date).AddDays(1) -Description 'Disposable Quantum Office NSIS acceptance'
 if(!(Get-LocalGroupMember -SID 'S-1-5-32-545'|Where-Object SID -eq $created.SID)){Add-LocalGroupMember -SID 'S-1-5-32-545' -Member $created}
 Note ("Created standard user "+$name+" "+$created.SID.Value)
 New-Item -ItemType Directory -Path $payload | Out-Null
 & icacls.exe $payload /inheritance:r /grant:r '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F' ("*"+$identity.User.Value+':(OI)(CI)F') ("*"+$created.SID.Value+':(OI)(CI)RX') | Out-Null
 if($LASTEXITCODE){throw 'Failed to protect staging directory'}
 foreach($f in @('setup-0.4.15.exe','setup-0.4.16.exe','release0416-installed-user.ps1','release0416_installed.cjs','node_modules')){
  Copy-Item -LiteralPath (Join-Path $Source $f) -Destination (Join-Path $payload $f) -Recurse
 }
 $cred=[pscredential]::new(("$env:COMPUTERNAME\"+$name),$secret)
 $arguments='-NoProfile -NonInteractive -ExecutionPolicy RemoteSigned -File "'+(Join-Path $payload 'release0416-installed-user.ps1')+'" -ExpectedSid '+$created.SID.Value
 $info=New-Object Diagnostics.ProcessStartInfo
 $info.FileName="$PSHOME\powershell.exe";$info.Arguments=$arguments;$info.WorkingDirectory=$payload
 $info.Domain=$env:COMPUTERNAME;$info.UserName=$name;$info.Password=$cred.Password;$info.LoadUserProfile=$true
 $info.UseShellExecute=$false;$info.CreateNoWindow=$true;$info.WindowStyle='Hidden'
 $child=[Diagnostics.Process]::Start($info)
 Note ("Started test process "+$child.Id)
 if(!$child.WaitForExit(900000)){throw 'Test session timed out'}
 $status=$child.ExitCode;if($null -eq $status){throw 'Missing test exit code'};Note "Test process exit $status"
}catch{Note ("FAIL "+$_.Exception.Message);$status=1}
finally{
 if($created){
  try{
   if($child -and !$child.HasExited){$child.Kill();$child.WaitForExit()}
   $testSid=$created.SID.Value
   $profile=Get-CimInstance Win32_UserProfile -Filter "SID='$testSid'"
   if($profile){
    $actual=[IO.Path]::GetFullPath($profile.LocalPath)
    $expected=Join-Path (Split-Path ([Environment]::GetFolderPath('UserProfile'))) $name
    if($actual -ne $expected -or $profile.Special){throw 'Unexpected profile path; cleanup stopped'}
    $trace=Join-Path $actual 'Acceptance/stage.log'
    if(Test-Path -LiteralPath $trace){Copy-Item -LiteralPath $trace -Destination (Join-Path $Result 'stages.log')}
    # Release remaining WebView children of this SID only before removing its profile.
    foreach($p in Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe' OR Name='quantum-office.exe'"){
     $who=Invoke-CimMethod -InputObject $p -MethodName GetOwnerSid -ErrorAction SilentlyContinue
     if($who.Sid -eq $testSid){Invoke-CimMethod -InputObject $p -MethodName Terminate | Out-Null}
    }
    for($i=0;$i -lt 15 -and $profile.Loaded;$i++){Start-Sleep 1;$profile=Get-CimInstance Win32_UserProfile -Filter "SID='$testSid'"}
    if($profile.Loaded){throw 'Temporary user profile still loaded'}
    Remove-CimInstance -InputObject $profile
   }
   if((Get-LocalUser -Name $name).SID.Value -ne $testSid){throw 'Unexpected local account SID'}
   Remove-LocalUser -SID $created.SID
   Note 'Removed exact test account and its profile'
  }catch{Note ("CLEANUP FAILED "+$_.Exception.Message);$status=1}
 }
 if(Test-Path -LiteralPath $payload){
  $resolved=(Resolve-Path -LiteralPath $payload).Path
  if((Split-Path $resolved) -eq $env:ProgramData -and (Split-Path $resolved -Leaf) -eq ('QuantumOfficeAcceptance-'+$tag)){Remove-Item -LiteralPath $resolved -Recurse -Force}
 }
 Set-Content -LiteralPath (Join-Path $Result 'exit.txt') -Value $status
}
exit $status
