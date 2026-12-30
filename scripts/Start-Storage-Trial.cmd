@echo off
setlocal
cd /d "%~dp0"
if not exist "QuantumOffice-StorageTrial.exe" (
  echo Storage Trial executable is missing.
  pause
  exit /b 1
)
"QuantumOffice-StorageTrial.exe"
if errorlevel 1 (
  echo Storage Trial refused to start or exited with an error. Do not bypass isolation checks.
  pause
)
