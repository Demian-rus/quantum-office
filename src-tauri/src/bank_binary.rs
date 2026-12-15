//! Feature-gated transport for the actual bank, with unchanged persistent schema.
use anyhow::{bail,ensure,Context,Result};
use serde_json::{json,Value};
use sha2::{Digest,Sha256};
use std::{collections::HashMap,fs,io::{Read,Seek,SeekFrom,Write},path::{Path,PathBuf},sync::{Mutex,atomic::AtomicBool}};
use tempfile::NamedTempFile;
use uuid::Uuid;
use tauri::{AppHandle,State};
use crate::{bank,bank_experiment_allowed,storage_scale::{free_space,require_space}};
const CHUNK:usize=256*1024;
const STAGED:u64=128*1024*1024;
struct Transfer{reference:Value,file:NamedTempFile,offset:u64,hash:Sha256,ready:bool}
struct Staging{root:PathBuf,_lock:fs::File,items:HashMap<Uuid,Transfer>}
#[derive(Default)]pub struct BinaryState(Mutex<Option<Staging>>);
fn field<'a>(v:&'a Value,k:&str)->Result<&'a str>{v[k].as_str().context("BINARY_FIELD")}
fn size(v:&Value)->Result<u64>{v["size"].as_u64().context("BINARY_SIZE")}
fn bank_path(app:&AppHandle)->Result<PathBuf>{crate::path(app).map_err(|e|anyhow::anyhow!(e))}
impl Staging{
 fn new(bank:&Path)->Result<Self>{
  let root=bank.parent().context("BINARY_ROOT")?.join(if cfg!(feature="storage-integration"){"ink-binary-v1"}else{"ink-binary-ci-v1"});
  fs::create_dir_all(&root)?;
  ensure!(fs::symlink_metadata(&root)?.file_type().is_dir(),"BINARY_ROOT: invalid");
  let mut options=fs::OpenOptions::new();options.create(true).read(true).write(true);
  #[cfg(windows)]{use std::os::windows::fs::OpenOptionsExt;options.share_mode(0);}
  let lock=options.open(root.join("owner.lock"))?;
  // Exclusive ownership on Windows, only feature-gated disposable runner.
  // Never walk recursively or remove the bank or other files.
  for entry in fs::read_dir(&root)?{let entry=entry?;if entry.file_type()?.is_file()&&entry.file_name().to_string_lossy().starts_with("resource-"){fs::remove_file(entry.path())?;}}
  Ok(Self{root,_lock:lock,items:HashMap::new()})
 }
 fn begin(&mut self,db:&Path,r:&Value)->Result<Value>{
  bank::ink_ref(r)?;ensure!(r["kind"]=="raster","BINARY_KIND");
  if bank::binary_known(&bank::open(db,false)?,r)?{return Ok(json!({"existing":true}));}
  let total=self.items.values().map(|t|size(&t.reference)).collect::<Result<Vec<_>>>()?.into_iter().sum::<u64>();
  let bytes=size(r)?;ensure!(self.items.len()<128&&total+bytes<=STAGED,"BINARY_LIMIT");
  require_space(free_space(&self.root)?,total+bytes)?;
  let id=Uuid::new_v4();let file=tempfile::Builder::new().prefix("resource-").tempfile_in(&self.root)?;
  self.items.insert(id,Transfer{reference:r.clone(),file,offset:0,hash:Sha256::new(),ready:false});
  Ok(json!({"existing":false,"token":id.to_string(),"chunkBytes":CHUNK}))
 }
 fn append(&mut self,id:Uuid,offset:u64,bytes:&[u8])->Result<u64>{
  let t=self.items.get_mut(&id).context("BINARY_TOKEN")?;
  ensure!(!t.ready&&offset==t.offset&&!bytes.is_empty()&&bytes.len()<=CHUNK&&offset+bytes.len() as u64<=size(&t.reference)?,"BINARY_ORDER");
  if let Err(e)=t.file.write_all(bytes){self.items.remove(&id);return Err(e.into());}
  t.hash.update(bytes);t.offset+=bytes.len() as u64;Ok(t.offset)
 }
 fn finish(&mut self,id:Uuid)->Result<()>{
  let mut t=self.items.remove(&id).context("BINARY_TOKEN")?;
  ensure!(t.offset==size(&t.reference)?&&format!("{:x}",t.hash.clone().finalize())==field(&t.reference,"sha256")?,"BINARY_CHECKSUM");
  t.file.as_file_mut().sync_all()?;t.file.as_file_mut().seek(SeekFrom::Start(0))?;
  // One bounded original image at a time for the existing decoder, not a
  // combined Base64 payload. Decoder allocation is separately limited.
  let mut bytes=Vec::with_capacity(t.offset as usize);
  t.file.as_file_mut().take(t.offset+1).read_to_end(&mut bytes)?;
  bank::ink_validate_raster_bytes(&t.reference,&bytes)?;
  t.ready=true;self.items.insert(id,t);Ok(())
 }
 fn take(&mut self,tokens:&[Value])->Result<bank::BinaryInputs>{
  let mut result=bank::BinaryInputs::new();
  for token in tokens{
   let id=Uuid::parse_str(token.as_str().context("BINARY_TOKEN")?)?;
   let t=self.items.remove(&id).context("BINARY_TOKEN")?;
   ensure!(t.ready,"BINARY_UNVERIFIED");
   let key=field(&t.reference,"key")?.to_owned();
   ensure!(result.insert(key,(t.reference,t.file)).is_none(),"BINARY_DUPLICATE");
  }
  let bytes=result.values().map(|(r,_)|size(r)).collect::<Result<Vec<_>>>()?.into_iter().sum::<u64>();
  require_space(free_space(&self.root)?,bytes*2)?;
  Ok(result)
 }
}
fn with_stage<T>(app:&AppHandle,state:&BinaryState,run:impl FnOnce(&mut Staging,&Path)->Result<T>)->Result<T,String>{
 bank_experiment_allowed().map_err(|e|e.to_string())?;
 // Current feature is exclusively Windows CI; no unlocked cleanup elsewhere.
 if !cfg!(windows){return Err("BINARY_DISABLED: Windows CI only".into());}
 let path=bank_path(app).map_err(|e|e.to_string())?;
 let mut guard=state.0.lock().map_err(|_|"BINARY_LOCK".to_owned())?;
 if guard.is_none(){*guard=Some(Staging::new(&path).map_err(|e|format!("{e:#}"))?);}
 run(guard.as_mut().unwrap(),&path).map_err(|e|format!("{e:#}"))
}
#[tauri::command]
pub fn bank_binary_stage(app:AppHandle,state:State<'_,BinaryState>,operation:String,payload:Value)->Result<Value,String>{
 with_stage(&app,&state,|s,db|match operation.as_str(){
  "begin"=>s.begin(db,&payload["ref"]),
  "finish"=>{s.finish(Uuid::parse_str(field(&payload,"token")?)?)?;Ok(json!(true))},
  "cancel"=>Ok(json!(s.items.remove(&Uuid::parse_str(field(&payload,"token")?)?).is_some())),
  "stats"=>Ok(json!({"staged":s.items.len(),"bytes":s.items.values().map(|t|t.offset).sum::<u64>()})),
  _=>bail!("BINARY_OPERATION")
 })
}
#[tauri::command]
pub fn bank_binary_chunk(app:AppHandle,state:State<'_,BinaryState>,request:tauri::ipc::Request<'_>)->Result<u64,String>{
 let tauri::ipc::InvokeBody::Raw(frame)=request.body() else{return Err("BINARY_RAW_REQUIRED".into())};
 if frame.len()<=24||frame.len()>24+CHUNK{return Err("BINARY_FRAME".into());}
 let id=Uuid::from_slice(&frame[..16]).map_err(|e|e.to_string())?;
 let offset=u64::from_le_bytes(frame[16..24].try_into().unwrap());
 with_stage(&app,&state,|s,_|s.append(id,offset,&frame[24..]))
}
pub(crate) fn take_inputs(app:&AppHandle,state:&BinaryState,tokens:&[Value])->Result<bank::BinaryInputs,String>{with_stage(app,state,|s,_|s.take(tokens))}
#[tauri::command]
pub async fn bank_binary_read(app:AppHandle,reference:Value,offset:u64,bytes:u64)->Result<tauri::ipc::Response,String>{
 bank_experiment_allowed().map_err(|e|e.to_string())?;
 let path=bank_path(&app).map_err(|e|e.to_string())?;
 tauri::async_runtime::spawn_blocking(move||->Result<tauri::ipc::Response,String>{
  (||->Result<Vec<u8>>{
   bank::ink_ref(&reference)?;ensure!(reference["kind"]=="raster"&&bytes>0&&bytes<=CHUNK as u64&&offset<=size(&reference)?&&bytes<=size(&reference)?-offset,"BINARY_RANGE");
   let c=bank::open(&path,false)?;
   ensure!(bank::binary_known(&c,&reference)?,"BINARY_MISSING");
   let rowid:i64=c.query_row("SELECT rowid FROM assets WHERE key=?",[field(&reference,"key")?],|r|r.get(0))?;
   let mut blob=c.blob_open("main","assets","bytes",rowid,true)?;
   blob.seek(SeekFrom::Start(offset))?;let mut result=vec![0;bytes as usize];blob.read_exact(&mut result)?;Ok(result)
  })().map(tauri::ipc::Response::new).map_err(|e|format!("{e:#}"))
 }).await.map_err(|e|e.to_string())?
}
