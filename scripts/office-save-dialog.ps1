param([string]$Name)
$ErrorActionPreference='Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') { throw 'Disposable hosted runner only' }
if ($Name -notmatch '^(cancel|sample[12]\.(qdoc|qstudio))$') { throw 'Unexpected output' }
$dest=Join-Path $env:RUNNER_TEMP $Name
if (Test-Path $dest) { throw 'Output exists' }
$process=Get-Process -Id ([int]$env:QO_NATIVE_PID)
if ($process.ProcessName -ne 'quantum-office') { throw 'Not the Quantum Office test process' }
# Windows shell providers can expose duplicate IDs and omit ValuePattern on hosted runners.
# Resolve only the standard controls of the test process's common file dialog.
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class OfficeSaveTest {
  delegate bool Visit(IntPtr hwnd,IntPtr data);
  [DllImport("user32.dll")] static extern bool EnumWindows(Visit f, IntPtr data);
  [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr parent,Visit f,IntPtr data);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd,out uint pid);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
  [DllImport("user32.dll")] static extern bool IsWindowEnabled(IntPtr hwnd);
  [DllImport("user32.dll")] static extern int GetDlgCtrlID(IntPtr hwnd);
  [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr hwnd,StringBuilder s,int n);
  [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern IntPtr SendMessage(IntPtr hwnd,uint msg,IntPtr w,StringBuilder s);
  [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern bool PostMessage(IntPtr hwnd,uint msg,IntPtr w,IntPtr l);
  static string Kind(IntPtr hwnd){var b=new StringBuilder(160);GetClassName(hwnd,b,b.Capacity);return b.ToString();}
  static string TextOf(IntPtr hwnd){var b=new StringBuilder(512);SendMessage(hwnd,13,(IntPtr)b.Capacity,b);return b.ToString();}
  public static string State="";
  public static bool Handle(uint process,string dest,bool cancel){
    var windows=new List<IntPtr>();
    EnumWindows(delegate(IntPtr h,IntPtr _) {
      uint owner;GetWindowThreadProcessId(h,out owner);
      if(owner==process && Kind(h)=="#32770" && IsWindowVisible(h))windows.Add(h);
      return true;
    },IntPtr.Zero);
    foreach(var dialog in windows){
      IntPtr field=IntPtr.Zero,button=IntPtr.Zero;
      var info=new StringBuilder();
      EnumChildWindows(dialog,delegate(IntPtr h,IntPtr _) {
        uint owner;GetWindowThreadProcessId(h,out owner);
        if(owner!=process || !IsWindowVisible(h))return true;
        var kind=Kind(h);int id=GetDlgCtrlID(h);
        info.Append(kind+"#"+id+" ");
        if(kind=="Edit" && (id==1001 || TextOf(h).EndsWith(".qdoc") || TextOf(h).EndsWith(".qstudio")))field=h;
        if(kind=="Button" && id==(cancel?2:1))button=h;
        return true;
      },IntPtr.Zero);
      State=info.ToString();
      if(button==IntPtr.Zero||field==IntPtr.Zero||!IsWindowEnabled(button))continue;
      if(!cancel){
        // Type into the filename edit so the shell updates its internal item as well.
        System.Threading.Thread.Sleep(450);
        SendMessage(field,12,IntPtr.Zero,new StringBuilder(""));
        foreach(char ch in dest)SendMessage(field,258,(IntPtr)(int)ch,null);
        System.Threading.Thread.Sleep(650);
        if(TextOf(field)!=dest)throw new Exception("File name did not match test path");
      }
      return PostMessage(button,245,IntPtr.Zero,IntPtr.Zero);
    }
    return false;
  }
}
'@
$limit=(Get-Date).AddSeconds(18)
do {
  Start-Sleep -Milliseconds 400
  if ([OfficeSaveTest]::Handle($process.Id,$dest,($Name -eq 'cancel'))) { exit 0 }
} while ((Get-Date) -lt $limit)
throw "No matching controls. $([OfficeSaveTest]::State)"
