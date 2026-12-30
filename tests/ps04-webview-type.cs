// Isolated renderer-only evidence: not a test of installed Office, Tauri or an upgrade.
// Build with the locally cached Microsoft.Web.WebView2.Core assembly, x64, net462.
using System;
using System.IO;
using System.Drawing;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.Core;
class P {
 class HiddenForm:Form {protected override bool ShowWithoutActivation{get{return true;}}protected override CreateParams CreateParams{get{var p=base.CreateParams;p.ExStyle|=0x08000000|0x80;return p;}}}
 static JavaScriptSerializer json = new JavaScriptSerializer();
 static async Task<int> Probe(Form host,string html,string folder,string file) {
  string required=@"\VALIDATION\PHOTO-STUDIO04-UPDATE\type\";
  folder=Path.GetFullPath(folder);file=Path.GetFullPath(file);html=Path.GetFullPath(html);
  if(folder.IndexOf(required,StringComparison.OrdinalIgnoreCase)<0||file.IndexOf(required,StringComparison.OrdinalIgnoreCase)<0||Directory.Exists(folder)||!File.Exists(html))throw new Exception("Isolated path did not pass preflight.");
  var opt=new CoreWebView2EnvironmentOptions("--disable-background-networking --disable-component-update --no-first-run");
  var env=await CoreWebView2Environment.CreateAsync(null,folder,opt);
  if(!String.Equals(Path.GetFullPath(env.UserDataFolder).TrimEnd('\\'),folder.TrimEnd('\\'),StringComparison.OrdinalIgnoreCase))throw new Exception("Wrong profile.");
  var ctrl=await env.CreateCoreWebView2ControllerAsync(host.Handle);
  ctrl.Bounds=new Rectangle(0,0,1550,950);ctrl.IsVisible=true;var web=ctrl.CoreWebView2;
  web.Settings.AreHostObjectsAllowed=false;web.Settings.IsWebMessageEnabled=false;
  web.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
  web.WebResourceRequested+=(sender,args)=>{Uri u;if(Uri.TryCreate(args.Request.Uri,UriKind.Absolute,out u)&&(u.Scheme=="http"||u.Scheme=="https"))args.Response=env.CreateWebResourceResponse(new MemoryStream(),403,"offline","Content-Type: text/plain");};
  var loaded=new TaskCompletionSource<bool>();web.NavigationCompleted+=(sender,e)=>loaded.TrySetResult(e.IsSuccess);
  web.Navigate(new Uri(html).AbsoluteUri);if(!await loaded.Task)throw new Exception("Navigation failed");await Task.Delay(350);
  string script="(()=>{route('photo');qoPsEnterEditor();qoPhotoAdd('text',{text:'Съешь ещё булку',size:40});qoPhotoRefresh();ps02LeftOpen('text','fonts');return document.querySelectorAll('.ps02-type-panel').length})()";
  string success=await web.ExecuteScriptAsync(script);if(success!="1")throw new Exception("Missing type-panel; result "+success);
  await Task.Delay(1000);
  await web.CallDevToolsProtocolMethodAsync("DOM.enable","{}");await web.CallDevToolsProtocolMethodAsync("CSS.enable","{}");
  dynamic doc=json.DeserializeObject(await web.CallDevToolsProtocolMethodAsync("DOM.getDocument","{}"));
  var ids=new System.Collections.Generic.Dictionary<string,object>();var nodes=new[]{".qs-sidebar-head strong",".ps02-scopes button","[data-ps-type=gothic03]",".ps-tabs button",".ps02-property-heading strong"};
  foreach(var sel in nodes){dynamic node=json.DeserializeObject(await web.CallDevToolsProtocolMethodAsync("DOM.querySelector",json.Serialize(new{nodeId=doc["root"]["nodeId"],selector=sel})));int id=Convert.ToInt32(node["nodeId"]);if(id==0)continue;ids[sel]=json.DeserializeObject(await web.CallDevToolsProtocolMethodAsync("CSS.getPlatformFontsForNode",json.Serialize(new{nodeId=id})));}
  File.WriteAllText(file,json.Serialize(new{engine=env.BrowserVersionString,userDataFolder=env.UserDataFolder,source=html,providers=ids}));
  ctrl.Close();return ids.Count>=3?0:3;
 }
 [STAThread] static int Main(string[] a){if(a.Length!=3)return 1;int code=4;Application.EnableVisualStyles();var f=new HiddenForm(){ShowInTaskbar=false,Location=new Point(-27000,-27000),ClientSize=new Size(1550,950),StartPosition=FormStartPosition.Manual,Opacity=0,FormBorderStyle=FormBorderStyle.None};f.Shown+=async(s,e)=>{try{code=await Probe(f,a[0],a[1],a[2]);}catch(Exception ex){Console.Error.WriteLine(ex.ToString());code=2;}finally{f.Close();}};Application.Run(f);return code;}
}
