//! Production startup owns the original data directory, not the Trial profile.
use anyhow::{ensure,Context,Result};
use std::{fs,path::PathBuf,sync::OnceLock};
use tauri::{Manager,AppHandle};
const ID:&str="com.quantumoffice.desktop";
struct Owner{root:PathBuf,_lock:fs::File}
static ACTIVE:OnceLock<Owner>=OnceLock::new();
pub fn check_config(c:&tauri::Config)->Result<()>{
 ensure!(c.identifier==ID&&c.app.windows.len()==1&&!c.app.windows[0].create&&c.app.windows[0].label=="main","MIGRATION_CONFIG");Ok(())
}
pub fn active()->Result<()>{ensure!(ACTIVE.get().is_some(),"MIGRATION: startup not verified");Ok(())}
pub fn data_root(app:&AppHandle)->Result<PathBuf>{
 let root=&ACTIVE.get().context("MIGRATION: startup not verified")?.root;
 ensure!(&app.path().app_data_dir()?.canonicalize()?==root,"MIGRATION: data directory changed");Ok(root.clone())
}
#[cfg(windows)]
fn no_previous_process()->Result<()>{
 use std::ffi::c_void;
 #[repr(C)]struct Entry{size:u32,usage:u32,pid:u32,heap:usize,module:u32,threads:u32,parent:u32,priority:i32,flags:u32,name:[u16;260]}
 #[link(name="kernel32")]
 extern "system"{
  fn CreateToolhelp32Snapshot(flags:u32,pid:u32)->*mut c_void;
  fn Process32FirstW(snapshot:*mut c_void,entry:*mut Entry)->i32;
  fn Process32NextW(snapshot:*mut c_void,entry:*mut Entry)->i32;
  fn CloseHandle(handle:*mut c_void)->i32;
 }
 let snapshot=unsafe{CreateToolhelp32Snapshot(2,0)};
 ensure!(snapshot as isize != -1,"MIGRATION_BUSY: cannot inspect running applications");
 struct Guard(*mut c_void);impl Drop for Guard{fn drop(&mut self){unsafe{CloseHandle(self.0);}}}
 let guard=Guard(snapshot);let mut entry:Entry=unsafe{std::mem::zeroed()};entry.size=std::mem::size_of::<Entry>() as u32;
 let mut ok=unsafe{Process32FirstW(guard.0,&mut entry)};
 ensure!(ok!=0,"MIGRATION_BUSY: process enumeration failed");
 while ok!=0{
  let name=String::from_utf16_lossy(&entry.name[..entry.name.iter().position(|v|*v==0).unwrap_or(entry.name.len())]);
  ensure!(entry.pid==std::process::id()||!matches!(name.to_ascii_lowercase().as_str(),"quantum-office.exe"|"quantumoffice.exe"|"quantum office.exe"),"MIGRATION_BUSY: закройте прежний Quantum Office");
  ok=unsafe{Process32NextW(guard.0,&mut entry)};
 }
 Ok(())
}
#[cfg(not(windows))]
fn no_previous_process()->Result<()>{Ok(())}
pub fn prepare(app:&mut tauri::App)->Result<()>{
 check_config(app.config())?;
 no_previous_process()?;
 let root=app.path().app_data_dir()?;fs::create_dir_all(&root)?;
 let root=root.canonicalize()?;
 let lock=fs::OpenOptions::new().create(true).read(true).write(true).open(root.join("storage-owner-v4.lock"))?;
 fs2::FileExt::try_lock_exclusive(&lock).context("MIGRATION_BUSY: Quantum Office уже открыт")?;
 let result=crate::bank::migrate_production(&root.join("bank.sqlite3"))?;
 eprintln!("Storage integration: {result}");
 ACTIVE.set(Owner{root,_lock:lock}).map_err(|_|anyhow::anyhow!("MIGRATION: duplicate startup"))?;
 tauri::WebviewWindowBuilder::from_config(app.handle(),&app.config().app.windows[0])?.build()?;
 Ok(())
}
