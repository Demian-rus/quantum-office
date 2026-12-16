!define QO0417_PROFILE_SCRIPT "${__FILEDIR__}\release-0417-profile.ps1"
!macro NSIS_HOOK_PREINSTALL
  InitPluginsDir
  File "/oname=$PLUGINSDIR\qo0417-profile.ps1" "${QO0417_PROFILE_SCRIPT}"
  ClearErrors
  ExecWait '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$PLUGINSDIR\qo0417-profile.ps1" -InstallDir "$INSTDIR"' $0
  IfErrors qo0417_failed
  StrCmp $0 0 qo0417_verified
  qo0417_failed:
    MessageBox MB_OK|MB_ICONSTOP "Quantum Office: installation blocked. Close Office and its WebView2, check free disk space and see %LOCALAPPDATA%\QuantumOffice-Backups\last-preinstall.log. No migration started." /SD IDOK
    SetErrorLevel 1
    Abort
  qo0417_verified:
!macroend
