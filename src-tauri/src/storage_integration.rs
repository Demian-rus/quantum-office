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
pub fn prepare(app:&mut tauri::App)->Result<()>{
 check_config(app.config())?;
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
