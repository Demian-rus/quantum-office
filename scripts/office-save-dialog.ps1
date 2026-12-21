param([string]$Name)
$ErrorActionPreference='Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') { throw 'Disposable hosted runner only' }
if ($Name -notmatch '^(cancel|sample[12]\.(qdoc|qstudio))$') { throw 'Unexpected output' }
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
$element=[System.Windows.Automation.AutomationElement]
$scope=[System.Windows.Automation.TreeScope]
function ByProperty($property,$value) {
  New-Object System.Windows.Automation.PropertyCondition($property,$value)
}
$owned=ByProperty $element::ProcessIdProperty ([int]$env:QO_NATIVE_PID)
$limit=(Get-Date).AddSeconds(25)
do {
  Start-Sleep -Milliseconds 150
  $dialogs=$element::RootElement.FindAll($scope::Children,$owned)
  foreach ($dialog in $dialogs) {
    if ($dialog.Current.ClassName -ne '#32770') { continue }
    $field=$dialog.FindFirst($scope::Descendants,(ByProperty $element::AutomationIdProperty '1001'))
    if (!$field) { continue }
    $buttonId='2'
    if ($Name -ne 'cancel') {
      $dest=Join-Path $env:RUNNER_TEMP $Name
      if (Test-Path $dest) { throw 'Output exists' }
      $field.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).SetValue($dest)
      $buttonId='1'
    }
    $button=$dialog.FindFirst($scope::Descendants,(ByProperty $element::AutomationIdProperty $buttonId))
    $button.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
    exit 0
  }
} while ((Get-Date) -lt $limit)
throw 'No Save As dialog belonging to test process'
