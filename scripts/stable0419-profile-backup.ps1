# Windows PowerShell 5.1+. Backup is the default. Never invoked by the installer.
[CmdletBinding()]
param(
 [ValidateSet('Backup','Verify','Restore')][string]$Mode='Backup',
 [string]$Archive, [string]$ManifestSha256, [string]$ConfirmRestore,
 [string]$TestProfileRoot
)
Set-StrictMode -Version Latest
$ErrorActionPreference='Stop'
function Full([string]$p){ return [IO.Path]::GetFullPath($p).TrimEnd('\') }
function SafeAncestors([string]$p) {
 $path=Full $p
 while($path){
  if([IO.File]::Exists($path) -or [IO.Directory]::Exists($path)){
   $item=Get-Item -LiteralPath $path -Force -ErrorAction Stop
   if($item.Attributes -band [IO.FileAttributes]::ReparsePoint){throw "Reparse point refused: $path"}
  }
  $parent=[IO.Directory]::GetParent($path)
  if($null -eq $parent){break}; $path=$parent.FullName
 }
}
function Inventory([string]$src) {
 SafeAncestors $src
 if(!(Test-Path -LiteralPath $src -PathType Container)){throw "Missing directory: $src"}
 $base=Full $src; $q=New-Object 'System.Collections.Generic.Stack[string]'; $q.Push($base)
 $files=New-Object 'System.Collections.Generic.List[object]'
 while($q.Count){
  $dir=$q.Pop()
  foreach($e in Get-ChildItem -LiteralPath $dir -Force){
   if($e.Attributes -band [IO.FileAttributes]::ReparsePoint){throw "Reparse point refused: $($e.FullName)"}
   $rel=$e.FullName.Substring($base.Length+1)
   if($e.PSIsContainer){$files.Add([pscustomobject][ordered]@{path=$rel;kind='dir'}); $q.Push($e.FullName)}
   else {$files.Add([pscustomobject][ordered]@{path=$rel;kind='file';length=[long]$e.Length;sha256=(Get-FileHash -LiteralPath $e.FullName -Algorithm SHA256).Hash})}
  }
 }
 return @($files | Sort-Object -Property path -CaseSensitive)
}
function Canon($v){ConvertTo-Json -InputObject @($v) -Depth 10 -Compress}
function MatchTree([string]$src,$want) {
 $actual=@(Inventory $src)
 if((Canon $actual) -cne (Canon $want)){throw "File set, directory set or SHA-256 mismatch: $src"}
}
function CopyTree([string]$src,[string]$dst,$want){
 SafeAncestors $src; SafeAncestors $dst
 if(Test-Path -LiteralPath $dst){throw "Destination already exists: $dst"}
 [void][IO.Directory]::CreateDirectory($dst)
 # No mirror, delete, backup-mode, junction or user-supplied path list.
 & robocopy.exe $src $dst /E /COPY:DAT /DCOPY:DAT /R:0 /W:0 /XJ /NFL /NDL /NJH /NJS /NP | Out-Null
 if($LASTEXITCODE -ge 8){throw "Cold copy failed ($LASTEXITCODE): $src"}
 MatchTree $dst $want
}
function AssertClosed {
 if($script:synthetic){return}
 $session=(Get-Process -Id $PID).SessionId
 $procs=@(Get-CimInstance Win32_Process -Filter "Name='quantum-office.exe' OR Name='quantumoffice.exe' OR Name='quantum office.exe' OR Name='msedgewebview2.exe'" -ErrorAction Stop | Where-Object {$_.SessionId -eq $session})
 foreach($p in $procs){
  if($p.Name -notlike 'msedgewebview2.exe' -or !$p.CommandLine -or $p.CommandLine -match '(?i)com\.quantumoffice\.desktop|quantum[ -]?office'){
   throw 'Close Quantum Office and its WebView2 first. No process has been stopped.'
  }
 }
}
function AppVersion {
 if($script:synthetic){return (Get-Content -LiteralPath (Join-Path $script:testRoot '.version') -Raw).Trim()}
 SafeAncestors $script:installedExe
 return (Get-Item -LiteralPath $script:installedExe -ErrorAction Stop).VersionInfo.ProductVersion
}
function FreshDir([string]$p){SafeAncestors $p; if(Test-Path -LiteralPath $p){throw "Path exists: $p"};[void](New-Item -ItemType Directory -Path $p -ErrorAction Stop)}
function WriteJson($p,$value){[IO.File]::WriteAllText($p,(ConvertTo-Json -InputObject $value -Depth 12),(New-Object Text.UTF8Encoding($false)))}
function ValidateArchive([string]$path,[string]$pin){
 if($pin -notmatch '^[0-9A-Fa-f]{64}$'){throw 'Supply the SHA-256 of manifest.json printed by Backup.'}
 if(!$path -or ![IO.Path]::IsPathRooted($path)){throw 'Supply the absolute snapshot directory.'}
 $path=Full $path; SafeAncestors $path
 if(([IO.Path]::GetDirectoryName($path) -ine $script:backupRoot) -or ([IO.Path]::GetFileName($path) -notmatch '^pre-0\.4\.19-[0-9a-f]{32}$')){throw 'Not a published snapshot for this profile.'}
 $manifest=Join-Path $path 'manifest.json'; SafeAncestors $manifest
 if((Get-FileHash -LiteralPath $manifest -Algorithm SHA256).Hash -ine $pin){throw 'Manifest SHA-256 does not match the caller-supplied digest.'}
 $m=Get-Content -LiteralPath $manifest -Raw -Encoding UTF8 | ConvertFrom-Json
 if($m.format -cne 'qo-cold-pre0419-v1' -or $m.applicationVersion -cne '0.4.18' -or [bool]$m.synthetic -ne $script:synthetic){throw 'Incompatible archive, version, or test profile.'}
 foreach($key in $script:roots.Keys){
  if($m.roots.$key -cne $script:roots[$key]){throw 'The snapshot belongs to a different profile.'}
  MatchTree (Join-Path $path $key) $m.inventory.$key
 }
 return $m
}
$script:synthetic=![string]::IsNullOrWhiteSpace($TestProfileRoot)
$script:roots=[ordered]@{}
$realRoam=Full ([Environment]::GetFolderPath('ApplicationData'))
$realLocal=Full ([Environment]::GetFolderPath('LocalApplicationData'))
if($script:synthetic){
 if(![IO.Path]::IsPathRooted($TestProfileRoot)){throw 'Explicit absolute synthetic test root required.'}
 $script:testRoot=Full $TestProfileRoot; SafeAncestors $script:testRoot
 if(([IO.Path]::GetFileName($script:testRoot) -notmatch '^quantum-office-stable0419-test-[a-f0-9]{32}$') -or ((Get-Content -LiteralPath (Join-Path $script:testRoot '.synthetic') -Raw).Trim() -cne 'synthetic-only-QO0419')){throw 'Refusing unmarked synthetic profile.'}
 foreach($protected in @((Join-Path $realRoam 'com.quantumoffice.desktop'),(Join-Path $realLocal 'com.quantumoffice.desktop'),(Join-Path $realLocal 'Quantum Office'),(Join-Path $realLocal 'QuantumOffice-Backups'))){
  if($script:testRoot -ieq $protected -or $script:testRoot.StartsWith($protected+'\',[StringComparison]::OrdinalIgnoreCase)){throw 'Test profiles may not be placed in a live installation or backup location.'}
 }
 $script:roots.roaming=Join-Path $script:testRoot 'roaming\com.quantumoffice.desktop'
 $script:roots.local=Join-Path $script:testRoot 'local\com.quantumoffice.desktop'
 $script:backupRoot=Join-Path $script:testRoot 'backups'
} else {
 $script:roots.roaming=Join-Path $realRoam 'com.quantumoffice.desktop'
 $script:roots.local=Join-Path $realLocal 'com.quantumoffice.desktop'
 $script:backupRoot=Join-Path $realLocal 'QuantumOffice-Backups'
 $script:installedExe=Join-Path $realLocal 'Quantum Office\quantum-office.exe'
}
SafeAncestors $script:backupRoot
if($Mode -eq 'Verify'){
 $null=ValidateArchive $Archive $ManifestSha256
 Write-Output "VERIFIED: $Archive"; return
}
AssertClosed
if((AppVersion) -cne '0.4.18'){throw 'A closed Quantum Office 0.4.18 is required. Do not start it before rollback.'}
if($Mode -eq 'Backup'){
 if($Archive -or $ManifestSha256 -or $ConfirmRestore){throw 'Backup takes no archive, digest or restore arguments.'}
 [void][IO.Directory]::CreateDirectory($script:backupRoot)
 $tag=[Guid]::NewGuid().ToString('N'); $final=Join-Path $script:backupRoot ('pre-0.4.19-'+$tag)
 $stage=$final+'.incomplete'; FreshDir $stage; $inventory=[ordered]@{}
 foreach($key in $script:roots.Keys){$inventory[$key]=@(Inventory $script:roots[$key]); CopyTree $script:roots[$key] (Join-Path $stage $key) $inventory[$key]}
 AssertClosed
 foreach($key in $script:roots.Keys){MatchTree $script:roots[$key] $inventory[$key]}
 $m=[ordered]@{format='qo-cold-pre0419-v1';applicationVersion='0.4.18';synthetic=$script:synthetic;createdUtc=[DateTime]::UtcNow.ToString('o');roots=$script:roots;inventory=$inventory}
 $mFile=Join-Path $stage 'manifest.json'; WriteJson $mFile $m
 $digest=(Get-FileHash -LiteralPath $mFile -Algorithm SHA256).Hash
 [IO.Directory]::Move($stage,$final)
 $null=ValidateArchive $final $digest
 Write-Output "SNAPSHOT=$final"; Write-Output "MANIFEST_SHA256=$digest"; return
}
if($ConfirmRestore -cne 'RESTORE-0.4.18'){throw 'To restore both profile directories, explicitly supply -ConfirmRestore RESTORE-0.4.18.'}
$m=ValidateArchive $Archive $ManifestSha256
$id=[Guid]::NewGuid().ToString('N'); $stage=[ordered]@{}; $held=[ordered]@{}; $old=[ordered]@{}
foreach($key in $script:roots.Keys){
 $dest=$script:roots[$key]; SafeAncestors $dest
 $stage[$key]=$dest+'.incoming-'+$id; $held[$key]=$dest+'.pre-rollback-'+$id
 if(Test-Path -LiteralPath $held[$key]){throw "Retention path collision: $($held[$key])"}
 if(Test-Path -LiteralPath $dest){$old[$key]=@(Inventory $dest)}else{$old[$key]=$null}
 CopyTree (Join-Path $Archive $key) $stage[$key] $m.inventory.$key
}
AssertClosed
foreach($key in $script:roots.Keys){
 if($null -ne $old[$key]){MatchTree $script:roots[$key] $old[$key]}elseif(Test-Path -LiteralPath $script:roots[$key]){throw 'Destination appeared during staging.'}
}
$map=Join-Path $script:backupRoot ('restore-paths-'+$id+'.json')
WriteJson $map ([ordered]@{from=$Archive;manifestSha256=$ManifestSha256;dest=$script:roots;incoming=$stage;retained=$held})
$switched=@();$retained=@()
try{
 foreach($key in $script:roots.Keys){
  $dest=$script:roots[$key]
  if($null -ne $old[$key]){[IO.Directory]::Move($dest,$held[$key]);$retained+=@($key)}
  [IO.Directory]::Move($stage[$key],$dest);$switched+=@($key)
 }
 foreach($key in $script:roots.Keys){MatchTree $script:roots[$key] $m.inventory.$key}
}catch{
 $initial=$_.Exception.Message
 foreach($key in @('local','roaming')){
  try{
   if($switched -contains $key){[IO.Directory]::Move($script:roots[$key],$stage[$key])}
   if($retained -contains $key){[IO.Directory]::Move($held[$key],$script:roots[$key])}
  }catch{Write-Warning ('Compensation incomplete for '+$key+'; see '+$map)}
 }
 throw "Restore failed: $initial. Retained directory map: $map"
}
Write-Output "RESTORED=0.4.18"; Write-Output "RETAINED_PATHS=$map"
