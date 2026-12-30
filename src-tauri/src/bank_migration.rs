//! Production v1–3 -> v4. One exclusive source connection, separate durable journal and verified protective copy.
use super::*;
use rusqlite::types::ValueRef;
use std::io::Read;
const TABLES:[(&str,&str);7]=[("meta","key"),("tasks","id"),("assets","key"),("task_assets","task_id,role"),("ink_vectors","key"),("ink_raster_refs","attachment_key,asset_key"),("ink_vector_refs","attachment_key,asset_key")];
const GUARDED_TABLES:[&str;10]=["meta","tasks","assets","task_assets","ink_vectors","ink_raster_refs","ink_vector_refs","ink_recovery_raster_refs","ink_recovery_vector_refs","ink_catalogue"];
fn writer_guard(c:&Connection,install:bool)->Result<()>{
 for table in GUARDED_TABLES{
  for operation in ["INSERT","UPDATE","DELETE"]{
   let name=format!("qo_prod_guard_{}_{}",table,operation.to_ascii_lowercase());
   let expected=format!("CREATE TRIGGER {name} BEFORE {operation} ON {table} BEGIN SELECT qo_storage_v4_writer(); END");
   if install{c.execute_batch(&format!("{expected};"))?;}
   let stored:Option<String>=c.query_row("SELECT sql FROM sqlite_schema WHERE type='trigger' AND name=?1",[&name],|r|r.get(0)).optional()?;
   ensure!(stored.as_deref()==Some(expected.as_str()),"MIGRATION: write fence missing or changed: {name}");
  }
 }
 Ok(())
}
fn integrity(c:&Connection)->Result<()>{
 ensure!(c.query_row("PRAGMA integrity_check",[],|r|r.get::<_,String>(0))?=="ok","MIGRATION: integrity_check");
 ensure!(c.query_row("SELECT count(*) FROM pragma_foreign_key_check",[],|r|r.get::<_,i64>(0))?==0,"MIGRATION: foreign keys");Ok(())
}
fn fingerprint(c:&Connection,version:i64)->Result<String>{
 let mut digest=Sha256::new();
 fn field(d:&mut Sha256,tag:u8,bytes:&[u8]){d.update([tag]);d.update((bytes.len() as u64).to_le_bytes());d.update(bytes);}
 for (table,order) in TABLES.iter().take(if version<3{4}else{7}){
  field(&mut digest,0,table.as_bytes());
  let mut st=c.prepare(&format!("SELECT * FROM {table} ORDER BY {order}"))?;let cols=st.column_count();let mut rows=st.query([])?;
  while let Some(row)=rows.next()?{digest.update([255]);for i in 0..cols{match row.get_ref(i)?{
   ValueRef::Null=>field(&mut digest,1,&[]),ValueRef::Integer(n)=>field(&mut digest,2,&n.to_le_bytes()),
   ValueRef::Real(n)=>field(&mut digest,3,&n.to_bits().to_le_bytes()),ValueRef::Text(v)=>field(&mut digest,4,v),ValueRef::Blob(v)=>field(&mut digest,5,v)
  }}}
 }
 Ok(format!("{:x}",digest.finalize()))
}
fn exclusive(path:&Path)->Result<Connection>{
 let c=open(path,false)?;c.busy_timeout(Duration::from_secs(2))?;
 c.pragma_update(None,"locking_mode","EXCLUSIVE")?;
 c.execute_batch("BEGIN EXCLUSIVE; COMMIT;").context("MIGRATION_BUSY: close other applications")?;Ok(c)
}
fn bytes_hash(path:&Path)->Result<String>{
 let mut f=fs::File::open(path)?;let mut h=Sha256::new();let mut buf=vec![0;1024*1024];
 loop{let n=f.read(&mut buf)?;if n==0{break;}h.update(&buf[..n]);}
 Ok(format!("{:x}",h.finalize()))
}
fn protection(dir:&Path,name:&str,version:i64,digest:&str,file_hash:&str)->Result<PathBuf>{
 ensure!(name.strip_prefix("source-").and_then(|s|s.strip_suffix(".sqlite3")).is_some_and(|s|uuid::Uuid::parse_str(s).is_ok()),"MIGRATION: invalid backup name");
 let path=dir.join(name);ensure!(fs::symlink_metadata(&path)?.file_type().is_file(),"MIGRATION: invalid backup file");
 ensure!(bytes_hash(&path)?==file_hash,"MIGRATION: backup checksum");
 let c=Connection::open_with_flags(&path,OpenFlags::SQLITE_OPEN_READ_ONLY)?;integrity(&c)?;
 ensure!(ink_schema(&c)?==version&&fingerprint(&c,version)?==digest,"MIGRATION: backup content");Ok(path)
}
fn journal(dir:&Path)->Result<Connection>{
 let c=Connection::open(dir.join("journal.sqlite3"))?;
 c.pragma_update(None,"journal_mode","DELETE")?;c.pragma_update(None,"synchronous","FULL")?;
 c.execute_batch("CREATE TABLE IF NOT EXISTS attempts(id TEXT PRIMARY KEY, source_schema INTEGER NOT NULL, digest TEXT NOT NULL, backup TEXT NOT NULL, file_hash TEXT, state TEXT NOT NULL CHECK(state IN ('started','prepared','complete')), started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, finished_at TEXT); CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, result TEXT NOT NULL);")?;
 integrity(&c)?;Ok(c)
}
fn capacity(c:&Connection,dir:&Path)->Result<()>{
 let pages:i64=c.pragma_query_value(None,"page_count",|r|r.get(0))?;
 let size:i64=c.pragma_query_value(None,"page_size",|r|r.get(0))?;
 let need=u64::try_from(pages)?.checked_mul(u64::try_from(size)?).and_then(|b|b.checked_mul(4)).context("MIGRATION_SPACE")?;
 crate::storage_scale::require_space(Some(fs2::available_space(dir)?),need)
}
pub(crate) fn migrate_production(path:&Path)->Result<Value>{
 let result=migrate_inner(path);
 // Record a reported refusal without destroying prepared evidence. If the disk is full,
 // the existing started/prepared journal remains the durable recovery authority.
 if let Err(ref e)=result{if let Some(root)=path.parent(){let dir=root.join("migration-v4");if dir.join("journal.sqlite3").is_file(){if let Ok(j)=journal(&dir){let _=j.execute("INSERT INTO events(result) VALUES(?1)",[format!("{e:#}")]);}}}}
 result
}
fn migrate_inner(path:&Path)->Result<Value>{
 let root=path.parent().context("MIGRATION: data directory")?;fs::create_dir_all(root)?;
 if !path.try_exists()?{initialize(path)?;}
 let dir=root.join("migration-v4");fs::create_dir_all(&dir)?;
 ensure!(fs::symlink_metadata(&dir)?.file_type().is_dir(),"MIGRATION: journal path");
 let j=journal(&dir)?;
 let mut c=exclusive(path)?;let version=ink_schema(&c)?;
 ensure!((1..=4).contains(&version),"MIGRATION: unsupported version");
 let completed:Option<String>=j.query_row("SELECT id FROM attempts WHERE state='complete' ORDER BY rowid DESC LIMIT 1",[],|r|r.get(0)).optional()?;
 if completed.is_some(){
  ensure!(version==4&&catalogue_enabled(&c)?,"MIGRATION: schema downgrade or wrong database; stop");writer_guard(&c,false)?;
  return Ok(json!({"schema":4,"changed":false,"state":"complete"}));
 }
 integrity(&c)?;
 let prepared:Option<(String,i64,String,String,String)>=j.query_row("SELECT id,source_schema,digest,backup,file_hash FROM attempts WHERE state='prepared' ORDER BY rowid DESC LIMIT 1",[],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?,r.get(3)?,r.get(4)?))).optional()?;
 if version==4{
  let(id,old,digest,name,hash)=prepared.context("MIGRATION: v4 without verified transition journal")?;
  ensure!((1..=3).contains(&old)&&catalogue_enabled(&c)?,"MIGRATION: invalid committed schema");writer_guard(&c,false)?;
  let copy=protection(&dir,&name,old,&digest,&hash)?;
  ensure!(fingerprint(&c,old)?==digest,"MIGRATION: interrupted commit data mismatch");
  archive::validate_bank(&c,&AtomicBool::new(false),false)?;
  j.execute("UPDATE attempts SET state='complete',finished_at=CURRENT_TIMESTAMP WHERE id=?1 AND state='prepared'",[&id])?;
  return Ok(json!({"schema":4,"changed":false,"recovered":true,"backup":copy}));
 }
 capacity(&c,&dir)?;
 let digest=fingerprint(&c,version)?;
 let(id,name,hash)=if let Some((id,v,d,name,hash))=prepared.filter(|(_,v,d,_,_)|*v==version&&d==&digest){
  protection(&dir,&name,v,&d,&hash)?;(id,name,hash)
 }else{
  let id=uuid::Uuid::new_v4().to_string();let name=format!("source-{id}.sqlite3");
  j.execute("INSERT INTO attempts(id,source_schema,digest,backup,state) VALUES(?1,?2,?3,?4,'started')",params![id,version,digest,name])?;
  let tmp=tempfile::Builder::new().prefix(".source-").suffix(".partial").tempfile_in(&dir)?.into_temp_path();
  c.execute("VACUUM INTO ?1",[tmp.to_str().context("MIGRATION: backup path")?])?;
  fs::OpenOptions::new().write(true).open(&tmp)?.sync_all()?;
  let hash=bytes_hash(&tmp)?;tmp.persist_noclobber(dir.join(&name))?;
  protection(&dir,&name,version,&digest,&hash)?;
  j.execute("UPDATE attempts SET file_hash=?2,state='prepared' WHERE id=?1 AND state='started'",params![id,hash])?;
  (id,name,hash)
 };
 #[cfg(test)]bank_crash_barrier(path,"production_migration","prepared");
 c.pragma_update(None,"foreign_keys",false)?;
 let flag=AtomicBool::new(false);
 let tx=c.transaction_with_behavior(TransactionBehavior::Immediate)?;
 ensure!(ink_schema(&tx)?==version&&fingerprint(&tx,version)?==digest,"MIGRATION: source changed");
 ink_upgrade(&tx,4)?;
 recovery_validate_index(&tx,&flag,true)?;
 archive::validate_bank(&tx,&flag,false)?;
 archive::catalogue_build(&tx,&flag,true)?;
 writer_guard(&tx,true)?;
 ensure!(fingerprint(&tx,version)?==digest,"MIGRATION: original records changed");
 integrity(&tx)?;
 #[cfg(test)]bank_crash_barrier(path,"production_migration","before-commit");
 tx.commit()?;
 #[cfg(test)]bank_crash_barrier(path,"production_migration","after-commit");
 c.pragma_update(None,"foreign_keys",true)?;drop(c);
 let c=exclusive(path)?;
 ensure!(ink_schema(&c)?==4&&catalogue_enabled(&c)?&&fingerprint(&c,version)?==digest,"MIGRATION: reopen verification");
 archive::validate_bank(&c,&flag,false)?;writer_guard(&c,false)?;
 let copy=protection(&dir,&name,version,&digest,&hash)?;
 ensure!(j.execute("UPDATE attempts SET state='complete',finished_at=CURRENT_TIMESTAMP WHERE id=?1 AND state='prepared'",[&id])?==1,"MIGRATION: journal completion");
 Ok(json!({"schema":4,"changed":true,"backup":copy,"digest":digest,"backupSha256":hash}))
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]fn production_migration_crash_child()->Result<()>{
  let Some(path)=std::env::var_os("QO_PRODUCTION_MIGRATION_CRASH_PATH") else{return Ok(())};
  migrate_production(Path::new(&path))?;bail!("migration crash barrier not reached")
 }
 #[test]fn production_migration_real_fixture()->Result<()>{
  let Some(source)=std::env::var_os("QO_INTEGRATION_FIXTURE") else{return Ok(())};
  ensure!(std::env::var("GITHUB_ACTIONS").as_deref()==Ok("true")&&std::env::var("RUNNER_ENVIRONMENT").as_deref()==Ok("github-hosted"),"Synthetic CI fixture only");
  use std::{process::{Command,Stdio},time::Instant};
  let source=PathBuf::from(source);
  let old=Connection::open_with_flags(&source,OpenFlags::SQLITE_OPEN_READ_ONLY)?;
  let version=ink_schema(&old)?;ensure!(version==3,"Expected actual old v3 writer");
  let before=fingerprint(&old,version)?;drop(old);
  for phase in ["prepared","before-commit","after-commit"]{
   let root=tempfile::tempdir()?;let file=root.path().join("bank.sqlite3");fs::copy(&source,&file)?;
   let mut child=Command::new(std::env::current_exe()?).args(["--exact","bank::migration::tests::production_migration_crash_child","--nocapture"])
    .env("QO_PRODUCTION_MIGRATION_CRASH_PATH",&file).env("QO_BANK_CRASH_OP","production_migration").env("QO_BANK_CRASH_PHASE",phase).stdout(Stdio::inherit()).stderr(Stdio::inherit()).spawn()?;
   let deadline=Instant::now()+Duration::from_secs(60);let marker=root.path().join("bank-crash-ready");
   let reached=loop{
    if fs::read_to_string(&marker).ok().as_deref()==Some(phase){break true;}
    if child.try_wait()?.is_some()||Instant::now()>=deadline{break false;}
    std::thread::sleep(Duration::from_millis(20));
   };
   let _=child.kill();let _=child.wait();ensure!(reached,"MIGRATION crash barrier {phase}");
   let db=open(&file,false)?;assert_eq!(ink_schema(&db)?,if phase=="after-commit"{4}else{3});assert_eq!(fingerprint(&db,3)?,before);drop(db);
   migrate_production(&file)?;
   let db=open(&file,false)?;assert_eq!(ink_schema(&db)?,4);assert_eq!(fingerprint(&db,3)?,before);archive::validate_bank(&db,&AtomicBool::new(false),false)?;drop(db);
   let j=journal(&root.path().join("migration-v4"))?;
   let(name,hash):(String,String)=j.query_row("SELECT backup,file_hash FROM attempts WHERE state='complete'",[],|r|Ok((r.get(0)?,r.get(1)?)))?;
   let copy=protection(&root.path().join("migration-v4"),&name,3,&before,&hash)?;
   let restored=tempfile::tempdir()?;let recovered=restored.path().join("bank.sqlite3");fs::copy(copy,&recovered)?;
   migrate_production(&recovered)?;assert_eq!(fingerprint(&open(&recovered,false)?,3)?,before);
   println!("PASS native real v3 fixture, killed at {phase}, retry and independent protective recovery: {before}");
  }
  Ok(())
 }
 #[test]fn production_migration_empty_reopen_and_backup()->Result<()>{
  let root=tempfile::tempdir()?;let file=root.path().join("bank.sqlite3");
  initialize(&file)?;let old=open(&file,false)?;let before=fingerprint(&old,1)?;drop(old);
  let result=migrate_production(&file)?;assert_eq!(result["changed"],true);
  assert_eq!(fingerprint(&open(&file,false)?,1)?,before);
  let prior=Connection::open(&file)?;assert!(prior.execute("UPDATE meta SET value='1' WHERE key='sequence'",[]).is_err());assert!(prior.execute("DELETE FROM meta",[]).is_err());drop(prior);
  let backup=PathBuf::from(result["backup"].as_str().unwrap());let recovered=tempfile::tempdir()?;let dest=recovered.path().join("bank.sqlite3");fs::copy(backup,&dest)?;
  assert_eq!(ink_schema(&open(&dest,false)?)?,1);
  assert_eq!(migrate_production(&dest)?["changed"],true);
  assert_eq!(fingerprint(&open(&dest,false)?,1)?,before);
  assert_eq!(migrate_production(&file)?["changed"],false);Ok(())
 }
 #[test]fn production_migration_real_space()->Result<()>{
  let Some(root)=std::env::var_os("QO_MIGRATION_DISK_ROOT") else{return Ok(())};
  ensure!(std::env::var("GITHUB_ACTIONS").as_deref()==Ok("true")&&std::env::var("RUNNER_ENVIRONMENT").as_deref()==Ok("github-hosted"),"Disposable disk only");
  let fixture=std::env::var_os("QO_INTEGRATION_FIXTURE").context("Real old fixture required")?;
  let dir=tempfile::tempdir_in(root)?;let path=dir.path().join("bank.sqlite3");fs::copy(fixture,&path)?;
  let before=fingerprint(&open(&path,false)?,3)?;
  let filler=dir.path().join("fill");let mut out=fs::File::create(&filler)?;
  use std::io::Write;
  let bytes=vec![0xa7;1024*1024];while fs2::available_space(dir.path())?>24*1024*1024{out.write_all(&bytes)?;}out.sync_all()?;drop(out);
  let e=migrate_production(&path).unwrap_err();ensure!(format!("{e:#}").contains("SCALE_NO_SPACE"),"Expected disk-space refusal: {e:#}");
  let db=open(&path,false)?;assert_eq!(ink_schema(&db)?,3);assert_eq!(fingerprint(&db,3)?,before);drop(db);
  fs::remove_file(filler)?;migrate_production(&path)?;assert_eq!(fingerprint(&open(&path,false)?,3)?,before);
  println!("PASS actual constrained volume, no source changes, retry");Ok(())
 }
 #[test]fn production_migration_conflict_and_no_downgrade()->Result<()>{
  let root=tempfile::tempdir()?;let file=root.path().join("bank.sqlite3");initialize(&file)?;
  let old=open(&file,false)?;old.execute_batch("BEGIN IMMEDIATE")?;
  assert!(migrate_production(&file).is_err());old.execute_batch("ROLLBACK")?;drop(old);
  migrate_production(&file)?;
  let c=open(&file,false)?;c.pragma_update(None,"user_version",3)?;drop(c);
  assert!(migrate_production(&file).is_err());Ok(())
 }
}
