# Registers verified, unmodified originals for this Windows user. No network, executables, installers, HKLM writes or elevation.
[CmdletBinding()]param([string]$SourceRoot,[Parameter(Mandatory)][string]$Journal,[switch]$Rollback)
$ErrorActionPreference='Stop'
$root=(Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$entries=@(Get-Content -LiteralPath (Join-Path $root 'docs/licenses/photo-fonts-03/manifest.json') -Raw -Encoding utf8 | ConvertFrom-Json)
$fontdir=[IO.Path]::GetFullPath([IO.Path]::Combine($env:LOCALAPPDATA,'Microsoft','Windows','Fonts'))
$ledger=[IO.Path]::GetFullPath($Journal)
$utf8=New-Object Text.UTF8Encoding($false)
$regpath='Software\Microsoft\Windows NT\CurrentVersion\Fonts'
[IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($ledger))|Out-Null
if(-not('QxTypes.LocalFontResources' -as [type])){Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
namespace QxTypes { public static class LocalFontResources {
 [DllImport("gdi32.dll",CharSet=CharSet.Unicode)] public static extern int AddFontResourceW(string path);
 [DllImport("gdi32.dll",CharSet=CharSet.Unicode)] public static extern bool RemoveFontResourceW(string path);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] public static extern bool SendNotifyMessageW(IntPtr hwnd,uint msg,UIntPtr a,IntPtr b);
}}
"@}
function Save-Ledger($rows){
 $tmp=$ledger+'.ps03-tmp-'+$PID;[IO.File]::WriteAllText($tmp,(ConvertTo-Json -InputObject @($rows) -Depth 6),$utf8)
 if([IO.File]::Exists($ledger)){[IO.File]::Replace($tmp,$ledger,($ledger+'.previous'))}else{[IO.File]::Move($tmp,$ledger)}
}
function Fingerprint([string]$p){(Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLowerInvariant()}
function SafeDest([string]$base){
 if([IO.Path]::GetFileName($base) -ne $base -or $base -notmatch '^QX-PS03-[a-z0-9]+-[a-f0-9]{10}\.(ttf|otf)$'){throw "Unexpected filename: $base"}
 $path=[IO.Path]::GetFullPath([IO.Path]::Combine($fontdir,$base));if([IO.Path]::GetDirectoryName($path) -ne $fontdir){throw 'Unsafe font destination'};$path
}
if($Rollback){
 if(!(Test-Path -LiteralPath $ledger -PathType Leaf)){throw 'Missing installation journal'}
 $records=@(Get-Content -LiteralPath $ledger -Raw -Encoding utf8|ConvertFrom-Json)
 $key=[Microsoft.Win32.Registry]::CurrentUser.OpenSubKey($regpath,$true)
 foreach($row in $records){if($row.result -ne 'installed'){continue};$f=@($entries|Where-Object {$_.slug -eq $row.slug})[0];if(!$f -or $row.sha256 -ne $f.originalSHA256){throw 'Journal hash mismatch'}
  $dest=SafeDest $row.file;$expected='QX PS03 '+$f.name+' ('+$f.originalSHA256.Substring(0,10)+') (TrueType)';if($row.regName -ne $expected){throw 'Journal registry label mismatch'}
  if(!$key -or $key.GetValue($expected) -ne $dest -or !(Test-Path -LiteralPath $dest -PathType Leaf) -or (Fingerprint $dest) -ne $f.originalSHA256){Write-Warning ('Left unchanged: '+$row.slug);continue}
  [QxTypes.LocalFontResources]::RemoveFontResourceW($dest)|Out-Null;[IO.File]::Delete($dest);$key.DeleteValue($expected);$row.result='rolled-back';Save-Ledger $records
 };if($key){$key.Close()};[QxTypes.LocalFontResources]::SendNotifyMessageW([IntPtr]65535,0x1d,[UIntPtr]::Zero,[IntPtr]::Zero)|Out-Null;return
}
if(Test-Path -LiteralPath $ledger){throw 'Existing journal: retain it. Select a different fresh path to audit a later install. Never overwrite installation evidence.'}
$original=(Resolve-Path -LiteralPath $SourceRoot).Path
Add-Type -AssemblyName System.Drawing
$existing=@([Drawing.FontFamily]::Families|ForEach-Object Name)
$user=[Microsoft.Win32.Registry]::CurrentUser.OpenSubKey($regpath);$machine=[Microsoft.Win32.Registry]::LocalMachine.OpenSubKey($regpath)
$labels=@(if($user){$user.GetValueNames()};if($machine){$machine.GetValueNames()});if($user){$user.Close()};if($machine){$machine.Close()}
[IO.Directory]::CreateDirectory($fontdir)|Out-Null
$key=[Microsoft.Win32.Registry]::CurrentUser.CreateSubKey($regpath)
$records=New-Object System.Collections.Generic.List[object]
try{foreach($f in $entries){
 $sha=$f.originalSHA256;$reg='QX PS03 '+$f.name+' ('+$sha.Substring(0,10)+') (TrueType)'
 $fn='QX-PS03-'+$f.slug+'-'+$sha.Substring(0,10)+[IO.Path]::GetExtension($f.originalFile).ToLowerInvariant();$dst=SafeDest $fn
 $row=[pscustomobject]@{slug=$f.slug;family=$f.name;sha256=$sha;file=$fn;regName=$reg;result='unattempted';reason='';loaded=$false}
 $records.Add($row)
 if([IO.Path]::GetFileName($f.originalFile) -ne $f.originalFile -or $f.slug -notmatch '^[a-z0-9]+$' -or $f.originalFile -notmatch '\.(ttf|otf)$'){throw 'Invalid original filename'}
 $src=Join-Path (Join-Path $original $f.slug) $f.originalFile
 $lic=Join-Path (Join-Path $root 'docs/licenses/photo-fonts-03') ($f.slug+'.txt')
 if((Fingerprint $src) -ne $sha -or (Fingerprint $lic) -ne $f.licenseSHA256 -or $f.license -ne 'SIL OFL 1.1'){throw ('Source or OFL verification failed: '+$f.name)}
 $family=@($f.name,$f.originalFamily)|Where-Object {$_}
 $already=(@($existing|Where-Object {$family -contains $_}).Count -gt 0)
 foreach($label in $labels){foreach($n in $family){if($label -imatch ('(^| & )'+[Regex]::Escape($n)+'( |$|\()')){$already=$true}}}
 if($already -or [IO.File]::Exists($dst) -or $key.GetValueNames() -contains $reg){$row.result='skipped-existing';$row.reason='An existing family, registry label or destination was preserved.';Save-Ledger $records.ToArray();continue}
 $made=$false;$registered=$false
 try{[IO.File]::Copy($src,$dst,$false);$made=$true;if((Fingerprint $dst) -ne $sha){throw 'Hash after copying differs'}
  if($key.GetValueNames() -contains $reg){throw 'Registry label became occupied'}
  $key.SetValue($reg,$dst,[Microsoft.Win32.RegistryValueKind]::String);$registered=$true
  $loaded=[QxTypes.LocalFontResources]::AddFontResourceW($dst);if($loaded -lt 1){throw 'GDI could not register the original font'}
  $row.loaded=$true;if($key.GetValue($reg) -ne $dst){throw 'Registry readback mismatch'}
  $row.result='installed';$existing+=@($f.name,$f.originalFamily)
 }catch{if($row.loaded){[QxTypes.LocalFontResources]::RemoveFontResourceW($dst)|Out-Null};if($registered -and $key.GetValue($reg) -eq $dst){$key.DeleteValue($reg)};if($made -and [IO.File]::Exists($dst) -and (Fingerprint $dst) -eq $sha){[IO.File]::Delete($dst)};$row.result='failed';$row.reason=$_.Exception.Message}
 Save-Ledger $records.ToArray()
}}finally{$key.Close()}
[QxTypes.LocalFontResources]::SendNotifyMessageW([IntPtr]65535,0x1d,[UIntPtr]::Zero,[IntPtr]::Zero)|Out-Null
$records|Group-Object result|Format-Table Name,Count -AutoSize