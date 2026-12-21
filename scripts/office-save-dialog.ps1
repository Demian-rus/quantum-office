param([string]$Name)
$ErrorActionPreference='Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') { throw 'Disposable hosted runner only' }
if ($Name -notmatch '^(cancel|sample[12]\.(qdoc|qstudio))$') { throw 'Unexpected output' }
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
$element=[System.Windows.Automation.AutomationElement]
$scope=[System.Windows.Automation.TreeScope]
$type=[System.Windows.Automation.ControlType]
function ByProperty($property,$value) {
  New-Object System.Windows.Automation.PropertyCondition($property,$value)
}
$owned=ByProperty $element::ProcessIdProperty ([int]$env:QO_NATIVE_PID)
$limit=(Get-Date).AddSeconds(25)
$cancel=$Name -eq 'cancel'
$buttonId=if ($cancel) { '2' } else { '1' }
$dest=Join-Path $env:RUNNER_TEMP $Name
if (!$cancel -and (Test-Path $dest)) { throw 'Output exists' }
do {
  Start-Sleep -Milliseconds 250
  $dialogs=$element::RootElement.FindAll($scope::Children,$owned)
  foreach ($dialog in $dialogs) {
    if ($dialog.Current.ClassName -ne '#32770') { continue }
    # Several shell items can share an AutomationId. Require role and supported pattern.
    $buttons=$dialog.FindAll($scope::Descendants,(ByProperty $element::ControlTypeProperty $type::Button))
    $invoke=$null
    foreach ($button in $buttons) {
      if ($button.Current.AutomationId -eq $buttonId -and $button.Current.IsEnabled -and
          $button.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern,[ref]$invoke)) { break }
    }
    if (!$invoke) { continue }
    if (!$cancel) {
      $fields=$dialog.FindAll($scope::Descendants,(ByProperty $element::ControlTypeProperty $type::Edit))
      $value=$null
      foreach ($field in $fields) {
        if (($field.Current.AutomationId -eq '1001' -or $field.Current.Name -like 'File name*') -and
            $field.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern,[ref]$value)) { break }
      }
      if (!$value) { continue }
      $value.SetValue($dest)
      if ($value.Current.Value -ne $dest) { throw 'Incorrect file name in dialog' }
    }
    $invoke.Invoke()
    exit 0
  }
} while ((Get-Date) -lt $limit)
throw 'No matching Save As controls belonging to test process'
