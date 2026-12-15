//! Separate, explicitly compiled Windows trial. Not a general experiment bypass.
use anyhow::{bail,ensure,Context,Result};
use std::{fs,io::Write,path::{Path,PathBuf},sync::OnceLock};
use std::os::windows::{fs::MetadataExt,io::AsRawHandle};
use tauri::{AppHandle,Manager};

pub const ID:&str="com.quantumoffice.storage-trial";
const MARKER:&str="Quantum Office Storage Trial\nformat=1\n";
const REPARSE:u32=0x400;
struct Trial{root:PathBuf,_lock:fs::File}
static ACTIVE:OnceLock<Trial>=OnceLock::new();

// Reject Windows junctions and hard links. Use the Win32 link-count query;
// the stable Rust Windows MetadataExt API does not expose it.
#[link(name="kernel32")]
extern "system"{
 fn GetFileInformationByHandle(handle:*mut std::ffi::c_void,info:*mut u32)->i32;
}
#[link(name="advapi32")]
extern "system"{
 fn RegOpenKeyExW(key:isize,sub:*const u16,options:u32,access:u32,out:*mut isize)->i32;
 fn RegCloseKey(key:isize)->i32;
}
fn plain(path:&Path,md:&fs::Metadata)->Result<()>{
 ensure!(md.file_attributes()&REPARSE==0,"TRIAL_ISOLATION: reparse point {}",path.display());
 ensure!(md.is_dir()||md.is_file(),"TRIAL_ISOLATION: invalid file type");
 if md.is_file(){
  // FILE_READ_ATTRIBUTES only; do not read user contents or request write access.
  use std::os::windows::fs::OpenOptionsExt;
  let f=fs::OpenOptions::new().access_mode(0x80).share_mode(7).open(path)?;
  let mut info=[0u32;13]; // BY_HANDLE_FILE_INFORMATION
  ensure!(unsafe{GetFileInformationByHandle(f.as_raw_handle(),info.as_mut_ptr())}!=0,"TRIAL_ISOLATION: link query failed");
  ensure!(info[10]==1,"TRIAL_ISOLATION: hard link {}",path.display());
 }
 Ok(())
}
fn existing(path:&Path)->Result<Option<fs::Metadata>>{
 match fs::symlink_metadata(path){Ok(m)=>Ok(Some(m)),Err(e) if e.kind()==std::io::ErrorKind::NotFound=>Ok(None),Err(e)=>Err(e.into())}
}
fn ancestors(path:&Path)->Result<()>{
 ensure!(path.is_absolute(),"TRIAL_ISOLATION: absolute path required");
 // Do not stat the bare Windows drive prefix (C:).
 for p in path.ancestors().filter(|p|p.has_root()){
  if let Some(m)=existing(p)?{ensure!(m.is_dir(),"TRIAL_ISOLATION: directory required");plain(p,&m)?;}
 }
 Ok(())
}
fn tree(path:&Path)->Result<()>{
 let Some(m)=existing(path)? else{return Ok(())};
 plain(path,&m)?;
 if m.is_dir(){for item in fs::read_dir(path)?{tree(&item?.path())?;}}
 Ok(())
}
fn directory(path:&Path)->Result<()>{
 ancestors(path)?;fs::create_dir_all(path)?;ancestors(path)?;
 Ok(())
}
fn same(a:&Path,b:&Path)->Result<bool>{Ok(a.canonicalize()?==b.canonicalize()?)}
fn reject_policy()->Result<()>{
 // Refuse ambiguous WebView2 path/argument policies in either registry hive.
 for key in [0x80000001u32 as i32 as isize,0x80000002u32 as i32 as isize]{
  for view in [0x100u32,0x200u32]{
   for field in ["UserDataFolder","AdditionalBrowserArguments","BrowserExecutableFolder"]{
    let sub:Vec<u16>=format!(r"Software\Policies\Microsoft\Edge\WebView2\{field}").encode_utf16().chain(Some(0)).collect();
    let mut handle=0isize;
    let code=unsafe{RegOpenKeyExW(key,sub.as_ptr(),0,0x20019|view,&mut handle)};
    if code==0{unsafe{RegCloseKey(handle)};bail!("TRIAL_ISOLATION: WebView2 policy {field}");}
    ensure!(code==2||code==3,"TRIAL_ISOLATION: cannot verify WebView2 policy ({code})");
   }
  }
 }
 Ok(())
}
pub fn check_config(config:&tauri::Config)->Result<()>{
 ensure!(config.identifier==ID&&config.app.windows.len()==1&&!config.app.windows[0].create&&config.app.windows[0].label=="main"&&!config.bundle.active,
 "TRIAL_ISOLATION: wrong embedded app configuration");
 Ok(())
}
pub fn prepare(app:&mut tauri::App)->Result<()>{
 check_config(app.config())?;
 // Existing hosted-CI gate alone may enable the exact loopback CDP test.
 for (k,v) in std::env::vars_os(){
  let key=k.to_string_lossy().to_ascii_uppercase();
  if key.starts_with("WEBVIEW2_"){
   let ci_debug=key=="WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"&&v=="--remote-debugging-port=9222 --remote-debugging-address=127.0.0.1"&&crate::storage_scale::isolated().is_ok();
   ensure!(ci_debug,"TRIAL_ISOLATION: inherited WebView2 override {key}");
  }
 }
 reject_policy()?;
 let root=app.path().app_data_dir()?;
 ensure!(root.file_name().and_then(|x|x.to_str())==Some(ID),"TRIAL_ISOLATION: unexpected app data directory");
 directory(&root)?;
 let marker=root.join("storage-trial.marker");
 if existing(&marker)?.is_none(){
  ensure!(fs::read_dir(&root)?.next().is_none(),"TRIAL_ISOLATION: nonempty unowned directory");
  let mut f=fs::OpenOptions::new().write(true).create_new(true).open(&marker)?;
  f.write_all(MARKER.as_bytes())?;f.sync_all()?;
 }else{tree(&marker)?;ensure!(fs::read_to_string(&marker)?==MARKER,"TRIAL_ISOLATION: wrong marker");}
 let lock_path=root.join("owner.lock");
 tree(&lock_path)?;
 let lock=fs::OpenOptions::new().create(true).read(true).write(true).open(&lock_path)?;
 fs2::FileExt::try_lock_exclusive(&lock).context("TRIAL_ISOLATION: already running")?;
 // Validate previous trial state before any SQLite or WebView opens.
 for name in ["data","webview2","temp","exports"]{
  let dir=root.join(name);tree(&dir)?;directory(&dir)?;
 }
 let temp=root.join("temp");
 std::env::set_var("TEMP",&temp);std::env::set_var("TMP",&temp);
 ensure!(same(&std::env::temp_dir(),&temp)?,"TRIAL_ISOLATION: temporary directory redirect");
 ACTIVE.set(Trial{root:root.clone(),_lock:lock}).map_err(|_|anyhow::anyhow!("TRIAL_ISOLATION: duplicate startup"))?;
 // create=false in embedded config prevents the automatic window path.
 let window=tauri::WebviewWindowBuilder::from_config(app.handle(),&app.config().app.windows[0])?
  .data_directory(root.join("webview2")).build()?;
 window.set_title("Quantum Office — Storage Trial 0.4.16 (испытательная версия)")?;
 Ok(())
}
pub fn active()->Result<()>{ensure!(ACTIVE.get().is_some(),"TRIAL_ISOLATION: startup not verified");Ok(())}
fn root(app:&AppHandle)->Result<&'static Path>{
 active()?;
 let root=&ACTIVE.get().unwrap().root;
 ensure!(app.config().identifier==ID&&app.path().app_data_dir()?==*root,"TRIAL_ISOLATION: path identity changed");
 ancestors(root)?;Ok(root)
}
pub fn data_root(app:&AppHandle)->Result<PathBuf>{
 let data=root(app)?.join("data");ancestors(&data)?;
 // Recheck stable managed paths at each IPC boundary; on restart inspect
 // the complete tree. No user/renderer supplied storage path.
 for name in ["bank.sqlite3","materials.sqlite3","drafts.sqlite3"]{
  for suffix in ["","-wal","-shm","-journal"]{
   let p=data.join(format!("{name}{suffix}"));if let Some(m)=existing(&p)?{plain(&p,&m)?;ensure!(m.is_file(),"TRIAL_ISOLATION: database path");}
  }
 }
 for name in ["snapshots","archive-test","ink-binary-ci-v1"]{ancestors(&data.join(name))?;}
 Ok(data)
}
pub fn exports(app:&AppHandle)->Result<PathBuf>{let p=root(app)?.join("exports");ancestors(&p)?;Ok(p)}
pub fn check_export(root:&Path,file:&Path)->Result<()>{
 ancestors(root)?;
 let name=file.file_name().and_then(|n|n.to_str()).context("TRIAL_PATH: filename")?;
 ensure!(!name.is_empty()&&!name.contains(':')&&!name.ends_with('.')&&!name.ends_with(' '),"TRIAL_PATH: filename");
 let stem=name.split('.').next().unwrap_or("").to_ascii_uppercase();
 ensure!(!matches!(stem.as_str(),"CON"|"PRN"|"AUX"|"NUL")&&!(stem.len()==4&&(stem.starts_with("COM")||stem.starts_with("LPT"))&&stem.as_bytes()[3].is_ascii_digit()),"TRIAL_PATH: device name");
 let parent=file.parent().context("TRIAL_PATH: directory")?;
 ancestors(parent)?;
 ensure!(same(parent,root)?,"TRIAL_PATH: используйте только папку exports испытательной версии");
 if let Some(m)=existing(file)?{plain(file,&m)?;ensure!(m.is_file(),"TRIAL_PATH: regular file required");}
 Ok(())
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]fn rejects_external_and_hardlinked_exports()->Result<()>{
  let d=tempfile::tempdir()?;let exports=d.path().join("exports");let production=d.path().join("production");fs::create_dir(&exports)?;fs::create_dir(&production)?;
  let live=production.join("bank.sqlite3");fs::write(&live,b"synthetic production sentinel")?;
  assert!(check_export(&exports,&live).is_err());
  assert!(check_export(&exports,&exports.join("safe.qbank.zip")).is_ok());
  let alias=exports.join("alias.qbank.zip");fs::hard_link(&live,&alias)?;
  assert!(check_export(&exports,&alias).is_err());assert!(tree(&exports).is_err());
  assert_eq!(fs::read(&live)?,b"synthetic production sentinel");Ok(())
 }
}
