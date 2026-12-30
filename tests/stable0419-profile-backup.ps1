# Windows synthetic matrix only. Never opens Office, registry, or a real profile.
[CmdletBinding()]param([Parameter(Mandatory=$true)][string]$TestProfileRoot)
Set-StrictMode -Version Latest
$ErrorActionPreference='Stop'
if(![IO.Path]::IsPathRooted($TestProfileRoot)){throw 'An explicit absolute synthetic root is required.'}
$root=[IO.Path]::GetFullPath($TestProfileRoot).TrimEnd('\')
if([IO.Path]::GetFileName($root) -notmatch '^quantum-office-stable0419-test-[a-f0-9]{32}$' -or (Test-Path -LiteralPath $root)){throw 'A NEW unique synthetic root is required.'}
$protected=@([Environment]::GetFolderPath('ApplicationData'),[Environment]::GetFolderPath('LocalApplicationData'))
foreach($p in $protected){foreach($n in @('com.quantumoffice.desktop','Quantum Office','QuantumOffice-Backups')){$path=Join-Path $p $n;if($root.StartsWith($path+'\',[StringComparison]::OrdinalIgnoreCase)){throw 'Refusing live paths.'}}}
$helper=Join-Path (Split-Path -Parent $PSScriptRoot) 'scripts\stable0419-profile-backup.ps1'
$run=@{TestProfileRoot=$root}
function Demand($b,$s){if(!$b){throw $s}; Write-Output "PASS $s"}
function Refuses($action,$pattern,$name){try{& $action|Out-Null}catch{if($_.Exception.Message -notmatch $pattern){throw};Write-Output "PASS $name";return};throw "Expected refusal: $name"}
[void](New-Item -ItemType Directory -Path $root)
Set-Content -LiteralPath (Join-Path $root '.synthetic') -Value 'synthetic-only-QO0419' -Encoding ascii
Set-Content -LiteralPath (Join-Path $root '.version') -Value '0.4.18' -Encoding ascii
$roam=Join-Path $root 'roaming\com.quantumoffice.desktop';$local=Join-Path $root 'local\com.quantumoffice.desktop'
[void][IO.Directory]::CreateDirectory($roam);[void][IO.Directory]::CreateDirectory($local)
[void][IO.Directory]::CreateDirectory((Join-Path $local 'wv\empty'))
$pref=Join-Path $local 'wv\preferences.json'; [IO.File]::WriteAllText($pref,'{"scale":115,"theme":"dark"}')
Set-Content -LiteralPath (Join-Path $roam ([char]0x0416+'-unicode.txt')) -Value 'previous' -Encoding Unicode
$sqlCode=@'
import pathlib, sqlite3, sys
p=pathlib.Path(sys.argv[1])
for name in ['bank','materials','drafts']:
    with sqlite3.connect(p / (name+'.sqlite3')) as db:
        db.execute('create table saved (id integer primary key, v blob)')
        db.executemany('insert into saved values(?,?)',[(1,b'\x00\x01\xff'),(2,'synthetic-'+name)])
'@
& python -c $sqlCode $roam; if($LASTEXITCODE){throw 'Cannot prepare synthetic SQLite.'}
function InspectSqlite($dir){
 $code=@'
import pathlib, sqlite3, sys
p=pathlib.Path(sys.argv[1]).resolve()
for name in ['bank','materials','drafts']:
    with sqlite3.connect((p / (name+'.sqlite3')).as_uri()+'?mode=ro&immutable=1',uri=True) as db:
        assert db.execute('pragma integrity_check').fetchall()==[('ok',)]
        assert db.execute('pragma foreign_key_check').fetchall()==[]
        assert db.execute('select * from saved order by id').fetchall()==[(1,b'\x00\x01\xff'),(2,'synthetic-'+name)]
'@
 & python -c $code $dir; if($LASTEXITCODE){throw "SQLite data or integrity differs: $dir"}
}
$o=@(& $helper @run -Mode Backup)
$a=(($o|Where-Object {$_ -like 'SNAPSHOT=*'}) -replace '^SNAPSHOT=','')
$h=(($o|Where-Object {$_ -like 'MANIFEST_SHA256=*'}) -replace '^MANIFEST_SHA256=','')
Demand ($h -match '^[A-F0-9]{64}$') 'caller receives a pinned manifest'
$v=@{Archive=$a;ManifestSha256=$h}
& $helper @run @v -Mode Verify | Out-Null
InspectSqlite (Join-Path $a 'roaming')
Demand ((Test-Path -LiteralPath (Join-Path $a 'local\wv\empty') -PathType Container)) 'empty directories and complete backup retained'
$bad=('0'*64)
Refuses { & $helper @run -Mode Restore -Archive $a -ManifestSha256 $bad -ConfirmRestore RESTORE-0.4.18 } 'does not match' 'incorrect manifest digest blocked'
Refuses { & $helper @run @v -Mode Restore } 'explicitly supply' 'unconfirmed restore blocked'
[IO.File]::WriteAllText($pref,'newer state')
Refuses { & $helper @run -Mode Verify -Archive $root -ManifestSha256 $h } 'Not a published' 'foreign and partial paths refused'
$afile=Join-Path $a 'local\wv\preferences.json'
[IO.File]::WriteAllText($afile,'modified')
Refuses { & $helper @run @v -Mode Verify } 'mismatch' 'tampered snapshot rejected'
Refuses { & $helper @run @v -Mode Restore -ConfirmRestore RESTORE-0.4.18 } 'mismatch' 'tampered restore rejected before replacement'
Demand ([IO.File]::ReadAllText($pref) -ceq 'newer state') 'failed restore did not change current files'
[IO.File]::WriteAllText($afile,'{"scale":115,"theme":"dark"}')
Set-Content -LiteralPath (Join-Path $root '.version') -Value '0.4.19' -Encoding ascii
Refuses { & $helper @run @v -Mode Restore -ConfirmRestore RESTORE-0.4.18 } '0\.4\.18 is required' 'restore refuses the new version before downgrade'
Set-Content -LiteralPath (Join-Path $root '.version') -Value '0.4.18' -Encoding ascii
Set-Content -LiteralPath (Join-Path $roam 'post-update.txt') -Value 'post-update' -Encoding ascii
$result=@(& $helper @run @v -Mode Restore -ConfirmRestore RESTORE-0.4.18)
Demand ($result -contains 'RESTORED=0.4.18') 'rollback verified both recovered directories'
$map=(($result|Where-Object {$_ -like 'RETAINED_PATHS=*'}) -replace '^RETAINED_PATHS=','')
$m=Get-Content -LiteralPath $map -Raw -Encoding utf8 | ConvertFrom-Json
Demand ((Get-Content -LiteralPath (Join-Path $m.retained.roaming 'post-update.txt') -Raw).Trim() -ceq 'post-update') 'post-update files preserved in retained folder'
Demand ([IO.File]::ReadAllText((Join-Path $m.retained.local 'wv\preferences.json')) -ceq 'newer state') 'post-update settings preserved independently'
Demand ([IO.File]::ReadAllText($pref) -ceq '{"scale":115,"theme":"dark"}') 'original settings restored'
Demand (!(Test-Path -LiteralPath (Join-Path $roam 'post-update.txt'))) 'restored snapshot is byte-exact, not overlaid'
InspectSqlite $roam
Write-Output 'PASS all three synthetic SQLite databases pass integrity_check, FK and exact payloads after cold restore'
& $helper @run @v -Mode Verify | Out-Null
Demand ((Get-FileHash -LiteralPath (Join-Path $a 'manifest.json')).Hash -ceq $h) 'backup unchanged after restore'
Write-Output "TEST_PROFILE_ROOT=$root"
