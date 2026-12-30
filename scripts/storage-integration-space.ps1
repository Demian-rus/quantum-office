$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') { throw 'Disposable GitHub runner only' }
# Create only our unique disposable VHD. Never initialize a pre-existing disk.
$vhd = Join-Path $env:RUNNER_TEMP ("qo-migration-"+[guid]::NewGuid().ToString()+".vhd")
$commands = $vhd + '.txt'
$mounted = $false
try {
 Set-Content -Path $commands -Encoding ASCII -Value ('create vdisk file="'+$vhd+'" maximum=192 type=fixed')
 & diskpart.exe /s $commands
 if ($LASTEXITCODE -ne 0 -or !(Test-Path $vhd)) { throw 'VHD creation failed' }
 $image = Mount-DiskImage -ImagePath $vhd -PassThru
 $mounted = $true
 $disk = $image | Get-Disk
 if ($null -eq $disk -or @($disk).Count -ne 1 -or $disk.IsBoot -or $disk.IsSystem -or $disk.PartitionStyle -ne 'RAW' -or $disk.Size -lt 180MB -or $disk.Size -gt 200MB) { throw 'Refusing unexpected disk' }
 $number = $disk.Number
 Initialize-Disk -Number $number -PartitionStyle MBR
 $partition = New-Partition -DiskNumber $number -UseMaximumSize -AssignDriveLetter
 $volume = $partition | Format-Volume -FileSystem NTFS -NewFileSystemLabel QO_MIGRATION_TEST -Confirm:$false
 if ($volume.FileSystemLabel -ne 'QO_MIGRATION_TEST' -or !$volume.DriveLetter) { throw 'Unexpected formatted volume' }
 $env:QO_MIGRATION_DISK_ROOT = "$($volume.DriveLetter):\"
 Push-Location src-tauri
 try {
  cargo test --locked --target-dir ../target-integration --features tauri/custom-protocol,storage-integration production_migration_real_space -- --nocapture
  if ($LASTEXITCODE -ne 0) { throw 'Real disk full test failed' }
 } finally { Pop-Location }
} finally {
 Remove-Item Env:QO_MIGRATION_DISK_ROOT -ErrorAction SilentlyContinue
 if ($mounted) { Dismount-DiskImage -ImagePath $vhd }
 Remove-Item $commands,$vhd -Force -ErrorAction SilentlyContinue
}
