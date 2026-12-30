//! STORAGE-SCALE-01 P0: isolated experiment, not the live bank or a migration.
//! Only compiled into the explicitly selected experimental native binary.
use anyhow::{bail,ensure,Context,Result};
use rusqlite::{params,Connection,OptionalExtension,TransactionBehavior};
use serde_json::{json,Value};
use sha2::{Digest,Sha256};
use std::{collections::{HashMap,HashSet},io::{Read,Seek,SeekFrom,Write},path::{Path,PathBuf},sync::Mutex};
use tempfile::{NamedTempFile,TempDir};
use uuid::Uuid;

const CHUNK:usize=256*1024;
const MAX_RESOURCE:u64=32*1024*1024;
const MAX_STAGED:u64=128*1024*1024;
const MAX_MANIFEST:usize=256*1024;
const MAX_REFS:usize=128;
const RESERVE:u64=64*1024*1024;
// Windows is the actual native experiment target. The check is advisory:
// a concurrent writer can consume free space after this call; I/O and SQLite
// errors still determine whether the operation commits.
#[cfg(windows)]
pub(crate) fn free_space(path:&Path)->Result<Option<u64>>{
 use std::os::windows::ffi::OsStrExt;
 #[link(name="kernel32")]
 extern "system"{fn GetDiskFreeSpaceExW(path:*const u16,available:*mut u64,total:*mut u64,free:*mut u64)->i32;}
 let path:Vec<u16>=path.as_os_str().encode_wide().chain(std::iter::once(0)).collect();
 let mut available=0u64;
 // SAFETY: NUL-terminated UTF-16 path, valid output pointer; unused outputs null.
 let ok=unsafe{GetDiskFreeSpaceExW(path.as_ptr(),&mut available,std::ptr::null_mut(),std::ptr::null_mut())};
 if ok==0{return Err(std::io::Error::last_os_error()).context("SCALE_SPACE_QUERY");}
 Ok(Some(available))
}
#[cfg(not(windows))]
pub(crate) fn free_space(_path:&Path)->Result<Option<u64>>{Ok(None)}
pub(crate) fn require_space(available:Option<u64>,needed:u64)->Result<()>{
 let required=needed.checked_add(RESERVE).context("SCALE_LIMIT: space arithmetic")?;
 if let Some(n)=available{ensure!(n>=required,"SCALE_NO_SPACE: available {n}, required {required}");}
 Ok(())
}
#[cfg(test)]
fn crash_barrier(dir:&Path,phase:&str){
 if std::env::var("QO_SCALE_CRASH_PHASE").as_deref()!=Ok(phase){return;}
 // Test subprocess only; notify parent, which kills us without running Drop.
 let mut ready=std::fs::File::create(dir.join("crash-ready")).unwrap();
 ready.write_all(phase.as_bytes()).unwrap();ready.sync_all().unwrap();
 loop{std::thread::park();}
}
fn valid_hash(h:&str)->bool{h.len()==64&&h.bytes().all(|b|b.is_ascii_digit()||matches!(b,b'a'..=b'f'))}
fn hash(data:&[u8])->String{format!("{:x}",Sha256::digest(data))}
fn str_field<'a>(p:&'a Value,k:&str)->Result<&'a str>{p[k].as_str().with_context(||format!("SCALE_INVALID: {k}"))}
fn number(p:&Value,k:&str)->Result<u64>{p[k].as_u64().with_context(||format!("SCALE_INVALID: {k}"))}
struct Transfer{file:NamedTempFile,hash:String,size:u64,written:u64,digest:Sha256,ready:bool}
struct Experiment{
 // Only an OS temporary directory, never AppData or a caller-provided path.
 conn:Connection, pending:HashMap<Uuid,Transfer>, dir:PathBuf, _owner:Option<TempDir>,
 received:u64, max_chunk:usize, inserted:u64,
}
impl Experiment{
 fn new()->Result<Self>{
  let owner=tempfile::Builder::new().prefix("qo-storage-scale-ci-").tempdir()?;
  let dir=owner.path().to_path_buf();
  Self::open_at(dir,Some(owner))
 }
 // No IPC accepts this path. Reopening an existing owned directory is only
 // exercised by a test subprocess; normal runs always allocate a fresh root.
 fn open_at(dir:PathBuf,owner:Option<TempDir>)->Result<Self>{
  let conn=Connection::open(dir.join("experiment.sqlite3"))?;
  conn.execute_batch("PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL; PRAGMA journal_mode=DELETE;
   CREATE TABLE IF NOT EXISTS assets(hash TEXT NOT NULL UNIQUE,size INTEGER NOT NULL,bytes BLOB NOT NULL CHECK(length(bytes)=size));
   CREATE TABLE IF NOT EXISTS revisions(id TEXT NOT NULL,token TEXT NOT NULL,manifest TEXT NOT NULL,PRIMARY KEY(id,token));
   CREATE TABLE IF NOT EXISTS refs(id TEXT NOT NULL,token TEXT NOT NULL,hash TEXT NOT NULL REFERENCES assets(hash),PRIMARY KEY(id,token,hash),FOREIGN KEY(id,token) REFERENCES revisions(id,token));
   CREATE TABLE IF NOT EXISTS heads(id TEXT PRIMARY KEY,token TEXT NOT NULL,FOREIGN KEY(id,token) REFERENCES revisions(id,token));")?;
  Ok(Self{conn,pending:HashMap::new(),dir,_owner:owner,received:0,max_chunk:0,inserted:0})
 }
 fn exists(&self,h:&str)->Result<Option<u64>>{let size:Option<i64>=self.conn.query_row("SELECT size FROM assets WHERE hash=?",[h],|r|r.get(0)).optional()?;size.map(|n|u64::try_from(n).context("SCALE_INVALID: stored size")).transpose()}
 fn begin(&mut self,h:&str,size:u64)->Result<Value>{
  ensure!(valid_hash(h)&&size>0&&size<=MAX_RESOURCE,"SCALE_LIMIT: resource");
  if let Some(old)=self.exists(h)?{ensure!(old==size,"SCALE_HASH_SIZE");return Ok(json!({"existing":true}));}
  ensure!(self.pending.len()<8&&self.pending.values().map(|t|t.size).sum::<u64>()+size<=MAX_STAGED,"SCALE_LIMIT: staged");
  ensure!(!self.pending.values().any(|t|t.hash==h),"SCALE_BUSY: resource");
  let unfilled=self.pending.values().map(|t|t.size-t.written).sum::<u64>();
  require_space(free_space(&self.dir)?,unfilled+size)?;
  let id=Uuid::new_v4();let file=tempfile::Builder::new().prefix("resource-").tempfile_in(&self.dir)?;
  self.pending.insert(id,Transfer{file,hash:h.into(),size,written:0,digest:Sha256::new(),ready:false});
  Ok(json!({"existing":false,"token":id.to_string(),"chunkBytes":CHUNK}))
 }
 fn append(&mut self,id:Uuid,offset:u64,bytes:&[u8])->Result<u64>{
  ensure!(!bytes.is_empty()&&bytes.len()<=CHUNK,"SCALE_LIMIT: chunk");
  let t=self.pending.get_mut(&id).context("SCALE_NOT_FOUND: transfer")?;
  ensure!(!t.ready&&offset==t.written&&bytes.len() as u64<=t.size-t.written,"SCALE_ORDER: offset");
  // An I/O error invalidates this entire staging file; no partial retry.
  if let Err(e)=t.file.write_all(bytes){self.pending.remove(&id);return Err(e).context("SCALE_WRITE");}
  t.digest.update(bytes);t.written+=bytes.len() as u64;
  self.received+=bytes.len() as u64;self.max_chunk=self.max_chunk.max(bytes.len());
  Ok(t.written)
 }
 fn finish(&mut self,id:Uuid)->Result<()>{
  let mut t=self.pending.remove(&id).context("SCALE_NOT_FOUND: transfer")?;
  ensure!(t.written==t.size&&format!("{:x}",t.digest.clone().finalize())==t.hash,"SCALE_CHECKSUM: incomplete or corrupt resource");
  t.file.as_file_mut().sync_all().context("SCALE_SYNC")?;
  t.ready=true;self.pending.insert(id,t);Ok(())
 }
 fn commit(&mut self,id:&str,expected:Option<&str>,manifest:&Value,hashes:&[String])->Result<String>{
  ensure!(!id.is_empty()&&id.len()<=80&&hashes.len()<=MAX_REFS,"SCALE_LIMIT: manifest");
  let body=serde_json::to_string(manifest)?;ensure!(body.len()<=MAX_MANIFEST,"SCALE_LIMIT: manifest bytes");
  let mut unique=HashSet::new();ensure!(hashes.iter().all(|h|valid_hash(h)&&unique.insert(h)),"SCALE_INVALID: refs");
  let tx=self.conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
  let old:Option<String>=tx.query_row("SELECT token FROM heads WHERE id=?",[id],|r|r.get(0)).optional()?;
  ensure!(old.as_deref()==expected,"SCALE_CONFLICT: CAS");
  let mut new_bytes=0u64;
  for h in hashes{
   let existing:Option<i64>=tx.query_row("SELECT rowid FROM assets WHERE hash=?",[h],|r|r.get(0)).optional()?;
   if existing.is_none(){
    let t=self.pending.values().find(|t|t.ready&&t.hash==*h).context("SCALE_MISSING: unverified resource")?;
    new_bytes=new_bytes.checked_add(t.size).context("SCALE_LIMIT: commit bytes")?;
   }
  }
  // Estimate space for new BLOB pages + rollback journal/index overhead,
  // in addition to the already-existing staging files and safety reserve.
  require_space(free_space(&self.dir)?,new_bytes.checked_mul(2).and_then(|n|n.checked_add(body.len() as u64*2)).context("SCALE_LIMIT: commit space")?)?;
  let mut consumed=Vec::new();let mut written=0;
  let mut buf=vec![0u8;CHUNK];
  for h in hashes{
   let existing:Option<i64>=tx.query_row("SELECT rowid FROM assets WHERE hash=?",[h],|r|r.get(0)).optional()?;
   if existing.is_some(){continue;}
   let (key,t)=self.pending.iter_mut().find(|(_,t)|t.ready&&t.hash==*h).context("SCALE_MISSING: unverified resource")?;
   // Incremental SQLite BLOB I/O: never allocate a resource-sized Rust Vec.
   tx.execute("INSERT INTO assets(hash,size,bytes) VALUES(?1,?2,zeroblob(?2))",params![h,i64::try_from(t.size)?])?;
   let rowid=tx.last_insert_rowid();
   let mut blob=tx.blob_open("main","assets","bytes",rowid,false)?;
   let source=t.file.as_file_mut();source.seek(SeekFrom::Start(0))?;
   let mut digest=Sha256::new();let mut remaining=t.size;
   while remaining>0{let n=remaining.min(CHUNK as u64) as usize;source.read_exact(&mut buf[..n])?;digest.update(&buf[..n]);blob.write_all(&buf[..n])?;remaining-=n as u64;}
   ensure!(format!("{:x}",digest.finalize())==*h,"SCALE_CHECKSUM: changed staging file");
   drop(blob);written+=t.size;consumed.push(*key);
  }
  let token=Uuid::new_v4().to_string();
  tx.execute("INSERT INTO revisions VALUES(?,?,?)",params![id,token,body])?;
  for h in hashes{tx.execute("INSERT INTO refs VALUES(?,?,?)",params![id,token,h])?;}
  tx.execute("INSERT INTO heads VALUES(?,?) ON CONFLICT(id) DO UPDATE SET token=excluded.token",params![id,token])?;
  // If disk is full, SQLite rolls back both resources and manifest. Previous
  // head remains accessible. Staging is kept for explicit retry or cancel.
  #[cfg(test)]
  crash_barrier(&self.dir,"before-commit");
  tx.commit()?;self.inserted+=written;
  #[cfg(test)]
  crash_barrier(&self.dir,"after-commit");
  for key in consumed{self.pending.remove(&key);}
  Ok(token)
 }
 fn read(&self,h:&str,offset:u64,size:u64)->Result<Vec<u8>>{
  ensure!(valid_hash(h)&&size>0&&size<=CHUNK as u64,"SCALE_LIMIT: read");
  let (rowid,total):(i64,i64)=self.conn.query_row("SELECT rowid,size FROM assets WHERE hash=?",[h],|r|Ok((r.get(0)?,r.get(1)?)))?;
  let total=u64::try_from(total)?;ensure!(offset<=total&&size<=total-offset,"SCALE_ORDER: read");
  let mut blob=self.conn.blob_open("main","assets","bytes",rowid,true)?;
  blob.seek(SeekFrom::Start(offset))?;let mut data=vec![0;size as usize];blob.read_exact(&mut data)?;Ok(data)
 }
 fn stats(&self)->Result<Value>{
  let (resources,bytes):(i64,i64)=self.conn.query_row("SELECT count(*),coalesce(sum(size),0) FROM assets",[],|r|Ok((r.get(0)?,r.get(1)?)))?;
  let revisions:i64=self.conn.query_row("SELECT count(*) FROM revisions",[],|r|r.get(0))?;
  Ok(json!({"resources":resources,"resourceBytes":bytes,"revisions":revisions,"staged":self.pending.len(),"stagedBytes":self.pending.values().map(|t|t.written).sum::<u64>(),"receivedBytes":self.received,"maxChunkBytes":self.max_chunk,"insertedBytes":self.inserted,"availableDiskBytes":free_space(&self.dir)?}))
 }
 fn command(&mut self,operation:&str,p:&Value)->Result<Value>{
  match operation{
   "begin"=>self.begin(str_field(p,"sha256")?,number(p,"size")?),
   "finish"=>{self.finish(Uuid::parse_str(str_field(p,"token")?)?)?;Ok(json!(true))},
   "cancel"=>Ok(json!(self.pending.remove(&Uuid::parse_str(str_field(p,"token")?)?).is_some())),
   "commit"=>{
    let expected=match &p["expected"]{Value::Null=>None,Value::String(s)=>Some(s.as_str()),_=>bail!("SCALE_INVALID: expected")};
    let refs=p["hashes"].as_array().context("SCALE_INVALID: refs")?.iter().map(|h|h.as_str().map(str::to_owned).context("SCALE_INVALID: ref")).collect::<Result<Vec<_>>>()?;
    Ok(json!(self.commit(str_field(p,"id")?,expected,&p["manifest"],&refs)?))
   },
   "stats"=>self.stats(),
   "head"=>{let id=str_field(p,"id")?;let row:Option<(String,String)>=self.conn.query_row("SELECT h.token,r.manifest FROM heads h JOIN revisions r ON r.id=h.id AND r.token=h.token WHERE h.id=?",[id],|r|Ok((r.get(0)?,r.get(1)?))).optional()?;
    match row{Some((token,manifest))=>Ok(json!({"token":token,"manifest":serde_json::from_str::<Value>(&manifest)?})),None=>Ok(Value::Null)}},
   _=>bail!("SCALE_INVALID: operation")
  }
 }
}
#[derive(Default)]
pub struct ExperimentState(Mutex<Option<Experiment>>);
pub(crate) fn isolated()->Result<()>{
 ensure!(cfg!(debug_assertions)&&std::env::var("GITHUB_ACTIONS").as_deref()==Ok("true")&&std::env::var("RUNNER_ENVIRONMENT").as_deref()==Ok("github-hosted")&&std::env::var("QO_STORAGE_SCALE_TEST").as_deref()==Ok("1"),"SCALE_DISABLED: disposable CI only");
 Ok(())
}
fn with_experiment<T>(state:&ExperimentState,run:impl FnOnce(&mut Experiment)->Result<T>)->Result<T,String>{
 isolated().map_err(|e|e.to_string())?;
 let mut guard=state.0.lock().map_err(|_|"SCALE_LOCK".to_string())?;
 if guard.is_none(){*guard=Some(Experiment::new().map_err(|e|format!("{e:#}"))?);}
 run(guard.as_mut().unwrap()).map_err(|e|format!("{e:#}"))
}
#[tauri::command]
pub fn scale_transport(state:tauri::State<'_,ExperimentState>,operation:String,payload:Value)->Result<Value,String>{
 if operation=="reset"{isolated().map_err(|e|e.to_string())?;*state.0.lock().map_err(|_|"SCALE_LOCK".to_string())?=None;return Ok(json!(true));}
 with_experiment(&state,|e|e.command(&operation,&payload))
}
#[tauri::command]
pub fn scale_chunk(state:tauri::State<'_,ExperimentState>,request:tauri::ipc::Request<'_>)->Result<u64,String>{
 // Binary wire layout: 16-byte UUID, 8-byte LE offset, up to 256 KiB payload.
 // JSON/base64 fallback is rejected, not silently counted as binary.
 let tauri::ipc::InvokeBody::Raw(frame)=request.body() else{return Err("SCALE_INVALID: raw IPC required".into());};
 if frame.len()<=24||frame.len()>24+CHUNK{return Err("SCALE_LIMIT: frame".into());}
 let id=Uuid::from_slice(&frame[..16]).map_err(|e|e.to_string())?;
 let offset=u64::from_le_bytes(frame[16..24].try_into().unwrap());
 with_experiment(&state,|e|e.append(id,offset,&frame[24..]))
}
#[tauri::command]
pub fn scale_read_chunk(state:tauri::State<'_,ExperimentState>,sha256:String,offset:u64,size:u64)->Result<tauri::ipc::Response,String>{
 with_experiment(&state,|e|e.read(&sha256,offset,size)).map(tauri::ipc::Response::new)
}
#[cfg(test)]
mod tests{
 use super::*;
 fn stage(e:&mut Experiment,bytes:&[u8])->Result<(String,Uuid)>{
  let h=hash(bytes);let start=e.begin(&h,bytes.len() as u64)?;
  let id=Uuid::parse_str(start["token"].as_str().unwrap())?;
  for (i,c) in bytes.chunks(CHUNK).enumerate(){e.append(id,(i*CHUNK) as u64,c)?;}
  e.finish(id)?;Ok((h,id))
 }
 #[test]fn space_preflight()->Result<()>{
  assert!(require_space(Some(RESERVE-1),0).is_err());
  assert!(require_space(Some(RESERVE+100),101).is_err());
  require_space(Some(RESERVE+100),100)?;
  let e=Experiment::new()?;
  #[cfg(windows)]
  assert!(e.stats()?["availableDiskBytes"].as_u64().unwrap()>0);
  Ok(())
 }
 // Run the real commit path in a child test executable. The parent owns the
 // disposable root and kills the child at deterministic crash barriers.
 #[test]fn crash_child()->Result<()>{
  let Some(dir)=std::env::var_os("QO_SCALE_CRASH_DIR") else{return Ok(())};
  let mut e=Experiment::open_at(PathBuf::from(dir),None)?;
  let first=e.command("head",&json!({"id":"draft"}))?["token"].as_str().context("missing head")?.to_owned();
  let bytes=vec![93;CHUNK*3+17];let (h,_)=stage(&mut e,&bytes)?;
  crash_barrier(&e.dir,"after-stage");
  e.commit("draft",Some(&first),&json!({"strokes":2}),&[h])?;
  bail!("crash barrier not reached")
 }
 #[test]fn forced_exit_preserves_confirmed_head()->Result<()>{
  use std::{process::{Command,Stdio},time::{Duration,Instant}};
  for phase in ["after-stage","before-commit","after-commit"]{
   let owner=tempfile::Builder::new().prefix("qo-scale-crash-test-").tempdir()?;
   let path=owner.path().to_path_buf();
   let mut e=Experiment::open_at(path.clone(),None)?;
   let first=e.commit("draft",None,&json!({"strokes":1}),&[])?;
   drop(e);
   let mut child=Command::new(std::env::current_exe()?).args(["--exact","storage_scale::tests::crash_child","--nocapture"])
    .env("QO_SCALE_CRASH_DIR",&path).env("QO_SCALE_CRASH_PHASE",phase).stdout(Stdio::null()).stderr(Stdio::null()).spawn()?;
   let deadline=Instant::now()+Duration::from_secs(30);
   let marker=path.join("crash-ready");
   let reached=loop{
    if std::fs::read_to_string(&marker).ok().as_deref()==Some(phase){break true;}
    if child.try_wait()?.is_some()||Instant::now()>=deadline{break false;}
    std::thread::sleep(Duration::from_millis(20));
   };
   let _=child.kill();let _=child.wait();
   ensure!(reached,"crash subprocess did not reach {phase}");
   let mut reopened=Experiment::open_at(path.clone(),None)?;
   let head=reopened.command("head",&json!({"id":"draft"}))?;
   let stats=reopened.stats()?;
   if phase=="after-commit"{
    assert_ne!(head["token"],first);assert_eq!(head["manifest"]["strokes"],2);
    assert_eq!(stats["resources"],1);assert_eq!(stats["revisions"],2);
    let bytes=vec![93;CHUNK*3+17];let h=hash(&bytes);
    assert_eq!(reopened.read(&h,CHUNK as u64,CHUNK as u64)?,bytes[CHUNK..CHUNK*2]);
   }else{
    assert_eq!(head["token"],first);assert_eq!(head["manifest"]["strokes"],1);
    assert_eq!(stats["resources"],0);assert_eq!(stats["revisions"],1);
   }
   assert_eq!(reopened.conn.query_row("PRAGMA quick_check",[],|r|r.get::<_,String>(0))?,"ok");
   // Exclusive, test-owned root only. No path supplied by renderer. Prove
   // leftover files can be removed after the process has terminated.
   let mut removed=0;
   for entry in std::fs::read_dir(&path)?{
    let entry=entry?;
    if entry.file_name().to_string_lossy().starts_with("resource-")&&entry.file_type()?.is_file(){std::fs::remove_file(entry.path())?;removed+=1;}
   }
   assert_eq!(removed,1,"interrupted staging file must be reclaimed");
   drop(reopened);drop(owner);
  }
  Ok(())
 }
 #[test]fn atomic_dedup_cas_and_history()->Result<()>{
  let mut e=Experiment::new()?;let bytes=vec![42;CHUNK*3+7];let (h,_)=stage(&mut e,&bytes)?;
  let first=e.commit("draft",None,&json!({"strokes":1}),&[h.clone()])?;
  assert_eq!(e.stats()?["staged"],0);assert_eq!(e.stats()?["insertedBytes"],bytes.len());assert_eq!(e.begin(&h,bytes.len() as u64)?["existing"],true);
  assert!(e.commit("draft",None,&json!({}),&[h.clone()]).is_err());
  let next=e.commit("draft",Some(&first),&json!({"strokes":2}),&[h.clone()])?;
  assert_ne!(first,next);assert_eq!(e.stats()?["revisions"],2);assert_eq!(e.stats()?["resources"],1);assert_eq!(e.stats()?["receivedBytes"],bytes.len());
  let mut actual=Vec::new();for i in (0..bytes.len()).step_by(CHUNK){actual.extend(e.read(&h,i as u64,(bytes.len()-i).min(CHUNK) as u64)?);}
  assert_eq!(actual,bytes);Ok(())
 }
 #[test]fn corruption_order_cancel_missing_and_disk_full()->Result<()>{
  let mut e=Experiment::new()?;let bytes=vec![3;CHUNK*5+1];let h=hash(&bytes);
  let start=e.begin(&h,bytes.len() as u64)?;let id=Uuid::parse_str(start["token"].as_str().unwrap())?;
  assert!(e.append(id,1,&[3]).is_err());assert!(e.append(id,0,&vec![0;CHUNK+1]).is_err());
  e.append(id,0,&[4])?;assert!(e.finish(id).is_err());assert_eq!(e.stats()?["staged"],0);
  let (_,cancel_id)=stage(&mut e,&bytes)?;assert!(e.pending.remove(&cancel_id).is_some());
  assert!(e.commit("draft",None,&json!({}),&[h.clone()]).is_err());
  let first=e.commit("draft",None,&json!({"strokes":1}),&[])?;
  let (_,id)=stage(&mut e,&bytes)?;
  let pages:i64=e.conn.pragma_query_value(None,"page_count",|r|r.get(0))?;
  e.conn.pragma_update(None,"max_page_count",pages)?;
  let failure=e.commit("draft",Some(&first),&json!({"strokes":2}),&[h.clone()]);
  assert!(failure.is_err(),"SQLITE_FULL must reject commit");
  assert_eq!(e.command("head",&json!({"id":"draft"}))?["token"],first);
  assert_eq!(e.stats()?["resources"],0);assert_eq!(e.stats()?["revisions"],1);
  assert!(e.pending.remove(&id).is_some());assert_eq!(e.stats()?["staged"],0);Ok(())
 }
}
