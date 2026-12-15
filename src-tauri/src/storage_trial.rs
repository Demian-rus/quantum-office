//! Separate, explicitly compiled Windows trial. Not a general experiment bypass.
use anyhow::{bail,ensure,Context,Result};
use std::{fs,io::{Read,Write},path::{Path,PathBuf},sync::{OnceLock,atomic::AtomicBool}};
use std::os::windows::{fs::MetadataExt,io::AsRawHandle};
use tauri::{AppHandle,Manager};

pub const ID:&str="com.quantumoffice.storage-trial";
const MARKER:&str="Quantum Office Storage Trial\nformat=1\n";
const REPARSE:u32=0x400;
const CI_DEBUG_ARGS:&str="--remote-debugging-port=9222 --remote-debugging-address=127.0.0.1";
// SQLite header application_id, private to the three trial live stores.
const APPLICATION_ID:i32=0x51585452; // QXTR
const DATABASES:[&str;3]=["bank.sqlite3","materials.sqlite3","drafts.sqlite3"];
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
 fn RegEnumValueW(key:isize,index:u32,name:*mut u16,name_len:*mut u32,reserved:*mut u32,kind:*mut u32,data:*mut u8,data_len:*mut u32)->i32;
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
// The existing native CI needs the per-executable policy as well as the
// environment argument. Never permit another value, wildcard, or path override.
fn exact_ci_debug_policy(handle:isize,key:isize,field:&str)->bool{
 if key!=0x80000002u32 as i32 as isize||field!="AdditionalBrowserArguments"||
  crate::storage_scale::isolated().is_err()||std::env::var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS").as_deref()!=Ok(CI_DEBUG_ARGS){return false;}
 let mut name=[0u16;256];let mut len=name.len() as u32;let mut kind=0u32;
 let mut data=[0u16;512];let mut bytes=(data.len()*2) as u32;
 let code=unsafe{RegEnumValueW(handle,0,name.as_mut_ptr(),&mut len,std::ptr::null_mut(),&mut kind,data.as_mut_ptr().cast(),&mut bytes)};
 if code!=0||kind!=1||bytes%2!=0||len as usize>name.len()||bytes as usize/2>data.len(){return false;}
 if !String::from_utf16_lossy(&name[..len as usize]).eq_ignore_ascii_case("QuantumOffice-StorageTrial.exe")||
  String::from_utf16_lossy(&data[..bytes as usize/2]).trim_end_matches('\0')!=CI_DEBUG_ARGS{return false;}
 let mut next_len=name.len() as u32;
 unsafe{RegEnumValueW(handle,1,name.as_mut_ptr(),&mut next_len,std::ptr::null_mut(),std::ptr::null_mut(),std::ptr::null_mut(),std::ptr::null_mut())==259}
}
fn reject_policy()->Result<()>{
 // Refuse ambiguous WebView2 path/argument policies in either registry hive.
 for key in [0x80000001u32 as i32 as isize,0x80000002u32 as i32 as isize]{
  for view in [0x100u32,0x200u32]{
   for field in ["UserDataFolder","AdditionalBrowserArguments","BrowserExecutableFolder"]{
    let sub:Vec<u16>=format!(r"Software\Policies\Microsoft\Edge\WebView2\{field}").encode_utf16().chain(Some(0)).collect();
    let mut handle=0isize;
    let code=unsafe{RegOpenKeyExW(key,sub.as_ptr(),0,0x20019|view,&mut handle)};
    if code==0{
     let allowed=exact_ci_debug_policy(handle,key,field);unsafe{RegCloseKey(handle)};
     ensure!(allowed,"TRIAL_ISOLATION: WebView2 policy {field}");continue;
    }
    ensure!(code==2||code==3,"TRIAL_ISOLATION: cannot verify WebView2 policy ({code})");
   }
  }
 }
 Ok(())
}
// Check provenance without opening an existing SQLite connection. The marker
// is written only on fresh trial databases; copied production databases fail
// closed even if copied under the otherwise valid trial root.
fn marked_database(path:&Path)->Result<()>{
 let m=existing(path)?.context("TRIAL_ISOLATION: missing marked database")?;
 plain(path,&m)?;ensure!(m.is_file(),"TRIAL_ISOLATION: database path");
 let mut header=[0u8;72];
 fs::File::open(path)?.read_exact(&mut header)?;
 ensure!(&header[..16]==b"SQLite format 3\0"&&i32::from_be_bytes(header[68..72].try_into().unwrap())==APPLICATION_ID,
  "TRIAL_ISOLATION: unmarked SQLite database {}",path.display());
 Ok(())
}
fn mark_fresh_database(path:&Path)->Result<()>{
 let c=rusqlite::Connection::open_with_flags(path,rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE)?;
 c.pragma_update(None,"application_id",APPLICATION_ID)?;
 let busy:i64=c.query_row("PRAGMA wal_checkpoint(TRUNCATE)",[],|r|r.get(0))?;
 ensure!(busy==0,"TRIAL_ISOLATION: marker checkpoint blocked");
 drop(c);marked_database(path)
}
fn prepare_databases(data:&Path)->Result<()>{
 // Validate every existing database before initializing any missing database.
 // The three paths are fixed and have passed the full tree/link check.
 for name in DATABASES{
  let path=data.join(name);
  if existing(&path)?.is_some(){marked_database(&path)?;}
  else {
   for suffix in ["-wal","-shm","-journal"]{
    ensure!(existing(&data.join(format!("{name}{suffix}")))?.is_none(),"TRIAL_ISOLATION: orphan SQLite sidecar");
   }
  }
 }
 for name in DATABASES{
  let path=data.join(name);
  if existing(&path)?.is_some(){continue;}
  match name{
   "bank.sqlite3"=>{
    let flag=AtomicBool::new(false);let empty=serde_json::json!({});
    crate::bank::run(&path,"open",&empty,&flag)?;
    crate::bank::run(&path,"migrate_v4",&empty,&flag)?;
   },
   "materials.sqlite3"=>{crate::materials::command(&path,"list",&serde_json::json!({}))?;},
   "drafts.sqlite3"=>{crate::drafts::load(&path)?;},
   _=>unreachable!(),
  }
  mark_fresh_database(&path)?;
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
   let ci_debug=key=="WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"&&v==CI_DEBUG_ARGS&&crate::storage_scale::isolated().is_ok();
   ensure!(ci_debug,"TRIAL_ISOLATION: inherited WebView2 override {key}");
  }
 }
 reject_policy()?;
 let root=app.path().app_data_dir()?;
 ensure!(root==app.path().data_dir()?.join(ID)&&app.path().app_local_data_dir()?==app.path().local_data_dir()?.join(ID),"TRIAL_ISOLATION: unexpected app data directory");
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
 prepare_databases(&root.join("data"))?;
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
 for name in DATABASES{
  marked_database(&data.join(name))?;
  for suffix in ["-wal","-shm","-journal"]{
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
 #[test]fn rejects_unmarked_existing_sqlite_without_migrating()->Result<()>{
  let d=tempfile::tempdir()?;let data=d.path().join("data");fs::create_dir(&data)?;
  let live=data.join("bank.sqlite3");
  let c=rusqlite::Connection::open(&live)?;
  c.execute_batch("CREATE TABLE sentinel(x TEXT);INSERT INTO sentinel VALUES('production');PRAGMA user_version=3;")?;
  drop(c);let before=fs::read(&live)?;
  assert!(prepare_databases(&data).is_err());
  assert_eq!(fs::read(&live)?,before);
  assert!(!data.join("materials.sqlite3").exists()&&!data.join("drafts.sqlite3").exists());Ok(())
 }
}
