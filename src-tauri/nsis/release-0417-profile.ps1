# Windows PowerShell 5.1. No Python or network dependency. Fail closed.
param([string]$InstallDir,[string]$VerifyArchive,[string]$Restore0416)
$ErrorActionPreference='Stop'
$base=Join-Path $env:LOCALAPPDATA 'QuantumOffice-Backups'
$roots=[ordered]@{roaming=(Join-Path $env:APPDATA 'com.quantumoffice.desktop');local=(Join-Path $env:LOCALAPPDATA 'com.quantumoffice.desktop')}
function Assert-Closed {
 $office=@(Get-CimInstance Win32_Process -Filter "Name='quantum-office.exe' OR Name='quantumoffice.exe' OR Name='quantum office.exe'")
 $web=@(Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" | Where-Object {
  $_.SessionId -eq (Get-Process -Id $PID).SessionId -and (!$_.CommandLine -or $_.CommandLine -match '(?i)com\.quantumoffice\.desktop|quantum.office')
 })
 if($office.Count -or $web.Count){throw 'Close all Quantum Office windows and wait for its WebView2 processes to exit. No forced termination.'}
}
function Inventory([string]$root) {
 if(!(Test-Path -LiteralPath $root -PathType Container)){throw "Missing directory: $root"}
 $queue=New-Object 'System.Collections.Generic.Stack[string]'
 $queue.Push($root);$list=New-Object 'System.Collections.Generic.List[object]'
 while($queue.Count){
  $dir=$queue.Pop()
  if((Get-Item -LiteralPath $dir -Force).Attributes -band [IO.FileAttributes]::ReparsePoint){throw "Reparse point: $dir"}
  foreach($item in Get-ChildItem -LiteralPath $dir -Force -ErrorAction Stop){
   if($item.Attributes -band [IO.FileAttributes]::ReparsePoint){throw "Reparse point: $($item.FullName)"}
   $relative=$item.FullName.Substring($root.Length+1)
   if($item.PSIsContainer){$list.Add([pscustomobject][ordered]@{path=$relative;kind='directory'});$queue.Push($item.FullName)}
   else{$list.Add([pscustomobject][ordered]@{path=$relative;kind='file';length=$item.Length;sha256=(Get-FileHash -LiteralPath $item.FullName -Algorithm SHA256).Hash})}
  }
 }
 return @($list | Sort-Object -Property path)
}
function Canon($value){return (ConvertTo-Json -InputObject @($value) -Depth 8 -Compress)}
function Assert-Inventory($path,$expected){
 if((Canon (Inventory $path)) -cne (Canon $expected)){throw "File set or SHA-256 differs: $path"}
}
function Copy-Tree($source,$dest){
 New-Item -ItemType Directory -Path $dest -ErrorAction Stop | Out-Null
 & robocopy.exe $source $dest /E /COPY:DAT /DCOPY:DAT /R:0 /W:0 /XJ /NFL /NDL /NJH /NJS /NP | Out-Null
 if($LASTEXITCODE -ge 8){throw "Cold copy failed: robocopy exit $LASTEXITCODE"}
}
function Read-Verified($archive){
 $archive=(Get-Item -LiteralPath $archive).FullName
 $m=Get-Content -LiteralPath (Join-Path $archive 'manifest.json') -Raw | ConvertFrom-Json
 if($m.format -ne 'qo-cold-profile-0417-v1'){throw 'Unknown profile backup format'}
 foreach($key in $roots.Keys){
  if($m.roots.$key -ne $roots[$key]){throw 'Backup belongs to a different profile'}
  Assert-Inventory (Join-Path $archive $key) $m.inventory.$key
 }
 return $m
}
function Installed-Version($dir) {
 $exe=Join-Path $dir 'quantum-office.exe'
 if(Test-Path -LiteralPath $exe -PathType Leaf){return (Get-Item -LiteralPath $exe).VersionInfo.ProductVersion}
 return ''
}
try{
 New-Item -ItemType Directory -Path $base -Force | Out-Null
 $log=Join-Path $base 'last-preinstall.log'
 if($VerifyArchive){$null=Read-Verified $VerifyArchive;Write-Output 'PASS cold backup manifests and SHA-256';exit 0}
 Assert-Closed
 if($Restore0416){
  # This command is never invoked by NSIS. New data is retained, not deleted.
  if((Installed-Version (Join-Path $env:LOCALAPPDATA 'Quantum Office')) -ne '0.4.16'){throw 'Rollback requires the original 0.4.16 installer already installed, without starting it'}
  $m=Read-Verified $Restore0416
  if($m.applicationVersion -ne '0.4.16'){throw 'Rollback requires a verified pre-0.4.17 backup'}
  $id=[guid]::NewGuid().ToString('N');$staged=@{};$retained=@{};$switched=@()
  foreach($key in $roots.Keys){
   $staged[$key]=$roots[$key]+'.incoming-'+$id
   Copy-Tree (Join-Path $Restore0416 $key) $staged[$key]
   Assert-Inventory $staged[$key] $m.inventory.$key
  }
  Assert-Closed
  try{
   foreach($key in $roots.Keys){
    $target=$roots[$key]
    if(Test-Path -LiteralPath $target){$retained[$key]=$target+'.after-0417-'+$id;Move-Item -LiteralPath $target -Destination $retained[$key]}
    Move-Item -LiteralPath $staged[$key] -Destination $target
    $switched+=@($key)
   }
   foreach($key in $roots.Keys){Assert-Inventory $roots[$key] $m.inventory.$key}
  }catch{
   foreach($key in @('local','roaming')){
    if($switched -contains $key){Move-Item -LiteralPath $roots[$key] -Destination $staged[$key]}
    if($retained.ContainsKey($key)){Move-Item -LiteralPath $retained[$key] -Destination $roots[$key]}
   }
   throw
  }
  Write-Output 'PASS both compatible trees restored; newer trees retained:'
  $retained.Values | Write-Output
  exit 0
 }
 # This release updates the documented current-user installation in-place.
 $expectedDir=Join-Path $env:LOCALAPPDATA 'Quantum Office'
 if([IO.Path]::GetFullPath($InstallDir).TrimEnd('\') -ne [IO.Path]::GetFullPath($expectedDir).TrimEnd('\')){throw "Use the existing installation directory: $expectedDir"}
 $version=Installed-Version $expectedDir
 if($version -and $version -notin @('0.4.16','0.4.17')){throw "Unsupported installed version: $version"}
 $present=@($roots.Keys | Where-Object {Test-Path -LiteralPath $roots[$_]})
 if(!$present.Count){'Fresh profile; no existing data to copy' | Set-Content -LiteralPath $log -Encoding UTF8;exit 0}
 if($present.Count -ne 2){throw 'Only one profile directory exists; inspect both before upgrading'}
 if(!$version){throw 'Existing data without the documented installed executable; manual recovery required'}
 $name='release-0417-'+(Get-Date -Format 'yyyyMMdd-HHmmss-fff')+'-'+[guid]::NewGuid().ToString('N')
 $work=Join-Path $base ($name+'.incomplete')
 New-Item -ItemType Directory -Path $work | Out-Null
 $inv=[ordered]@{}
 foreach($key in $roots.Keys){$inv[$key]=@(Inventory $roots[$key])}
 foreach($key in $roots.Keys){Copy-Tree $roots[$key] (Join-Path $work $key);Assert-Inventory (Join-Path $work $key) $inv[$key]}
 Assert-Closed
 foreach($key in $roots.Keys){Assert-Inventory $roots[$key] $inv[$key]}
 $manifest=[ordered]@{format='qo-cold-profile-0417-v1';applicationVersion=$version;verifiedAt=(Get-Date).ToString('o');roots=$roots;inventory=$inv}
 $manifest | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath (Join-Path $work 'manifest.json') -Encoding UTF8
 $null=Read-Verified $work
 $final=Join-Path $base $name
 Move-Item -LiteralPath $work -Destination $final
 "PASS cold copy: $final" | Set-Content -LiteralPath $log -Encoding UTF8
 Write-Output $final
 exit 0
}catch{
 $message=$_.Exception.Message
 try{$message | Set-Content -LiteralPath (Join-Path $base 'last-preinstall.log') -Encoding UTF8}catch{}
 [Console]::Error.WriteLine($message);exit 1
}
