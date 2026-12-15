# Windows x64, standalone trial; no installer, no modification of installed app.
param([switch]$Launch)
$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Push-Location $root
try {
 if ($env:TAURI_CONFIG) { throw 'Inherited TAURI_CONFIG: use a clean shell' }
 npm ci
 if ($LASTEXITCODE -ne 0) { throw 'npm ci failed' }
 npm run build
 if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
 node scripts/native-icon.mjs
 if ($LASTEXITCODE -ne 0) { throw 'Icon build failed' }
 $target=Join-Path $root 'target-storage-trial'
 Push-Location src-tauri
 try {
  cargo build --locked --target-dir $target --features tauri/custom-protocol,storage-trial
  if ($LASTEXITCODE -ne 0) { throw 'Storage Trial compilation failed' }
 } finally { Pop-Location }
 $out=Join-Path $root 'dist-storage-trial'
 New-Item -ItemType Directory -Force $out | Out-Null
 Copy-Item (Join-Path $target 'debug/quantum-office.exe') (Join-Path $out 'QuantumOffice-StorageTrial.exe') -Force
 Copy-Item scripts/Start-Storage-Trial.cmd $out -Force
 Copy-Item docs/STORAGE-TRIAL.md $out -Force
 Get-FileHash (Join-Path $out 'QuantumOffice-StorageTrial.exe') -Algorithm SHA256 | Format-List
 if ($Launch) { Start-Process (Join-Path $out 'Start-Storage-Trial.cmd') }
} finally { Pop-Location }
