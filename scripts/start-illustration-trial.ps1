# Windows trial only. Run from a directory containing Quantum-Office-Storage-Integration.html.
param([string]$TrialDirectory=(Get-Location).Path,[int]$Port=8766)
$ErrorActionPreference='Stop'
$root=(Resolve-Path $TrialDirectory).Path
if (!(Test-Path (Join-Path $root 'Quantum-Office-Storage-Integration.html'))) { throw 'Trial HTML not found' }
if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) { throw 'Local port already occupied' }
$python=Get-Command python -ErrorAction Stop
$edge=@("$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe","${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe")|Where-Object {Test-Path $_}|Select-Object -First 1
if (!$edge) { throw 'Microsoft Edge not found. Use an isolated Chromium profile manually.' }
$profile=Join-Path $env:TEMP ('qo-illustration-trial-'+[guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $profile|Out-Null
# Serve ONLY a copied trial HTML, never the owner's directory.
$serve=Join-Path $profile 'http';New-Item -ItemType Directory -Path $serve|Out-Null
Copy-Item (Join-Path $root 'Quantum-Office-Storage-Integration.html') $serve
$server=Start-Process -FilePath $python.Source -ArgumentList @('-m','http.server',"$Port",'--bind','127.0.0.1') -WorkingDirectory $serve -PassThru
try {
 $url="http://127.0.0.1:$Port/Quantum-Office-Storage-Integration.html"
 $deadline=(Get-Date).AddSeconds(10)
 do { try {$res=Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 1;break} catch {Start-Sleep -Milliseconds 200} } while ((Get-Date) -lt $deadline)
 if (!$res -or $res.StatusCode -ne 200) {throw 'Loopback server unavailable'}
 Start-Process -FilePath $edge -ArgumentList @("--user-data-dir=""$profile\browser""",'--no-first-run','--new-window',$url)
 Write-Host "Trial profile: $profile"
 Write-Host 'Open the illustration library and restore evidence/illustration-library01/Quantum-Office-Illustrations.qmcatalog from this trial package. Press Enter after closing the trial browser. Profile is retained; no bank data is deleted.'
 [void](Read-Host)
} finally {if (!$server.HasExited) {Stop-Process -Id $server.Id}}
