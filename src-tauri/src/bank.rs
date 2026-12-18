use anyhow::{anyhow,bail,ensure,Context,Result};
use base64::{engine::{general_purpose::{STANDARD,GeneralPurpose,GeneralPurposeConfig},DecodePaddingMode},Engine};
use rusqlite::{params,params_from_iter,Connection,OpenFlags,OptionalExtension,TransactionBehavior};
use serde_json::{json,Value};
use sha2::{Digest,Sha256};
use std::{fs,path::{Path,PathBuf},sync::atomic::{AtomicBool,Ordering},time::Duration};
#[cfg(feature="storage-scale-experiment")]
#[path="bank_archive.rs"] mod archive;
#[cfg(feature="storage-integration")]
#[path="bank_migration.rs"] mod migration;
#[cfg(feature="storage-integration")]
pub(crate) use migration::migrate_production;
const FILTERS:[&str;11]=["subject","grade","exam","year","part","slot","difficulty","type","topic","subtopic","origin"];
fn sha(b:&[u8])->String{format!("{:x}",Sha256::digest(b))}
fn decoder()->GeneralPurpose{GeneralPurpose::new(&base64::alphabet::STANDARD,GeneralPurposeConfig::new().with_decode_allow_trailing_bits(true).with_decode_padding_mode(DecodePaddingMode::Indifferent))}
fn s<'a>(v:&'a Value,k:&str)->Result<&'a str>{v.get(k).and_then(Value::as_str).ok_or_else(||anyhow!("INVALID_RECORD: {}",k))}
fn n(v:&Value,k:&str)->Result<i64>{v.get(k).and_then(Value::as_i64).ok_or_else(||anyhow!("INVALID_RECORD: {}",k))}
fn exam_years(v:Option<&Value>)->Result<Vec<i64>>{
 let mut years=Vec::new();
 if let Some(value)=v{
  for y in value.as_array().context("INVALID_EXAM_YEARS: Массив годов")?{
   let y=y.as_i64().filter(|y|(1900..=2099).contains(y)).context("INVALID_EXAM_YEARS: 1900–2099")?;years.push(y);
  }
 }
 years.sort_unstable();years.dedup();Ok(years)
}
fn record_years(r:&Value)->Result<Vec<i64>>{
 let years=exam_years(r.get("examYears"))?;
 ensure!(years.is_empty()||matches!(r["exam"].as_str(),Some("ege"|"oge")),"INVALID_EXAM_YEARS: Тип экзамена");
 Ok(years)
}
fn tag_key(s:&str)->String{s.split_whitespace().collect::<Vec<_>>().join(" ").to_lowercase()}
fn clean_tags(a:&Value)->Result<Vec<String>>{
 let mut out=Vec::new();let mut seen=std::collections::HashSet::new();
 for v in a.as_array().context("INVALID_TAGS: требуется массив")?{
  let tag=v.as_str().context("INVALID_TAGS: требуется строка")?.split_whitespace().collect::<Vec<_>>().join(" ");
  ensure!(tag.encode_utf16().count()<=64,"INVALID_TAGS: до 64 символов");if !tag.is_empty()&&seen.insert(tag_key(&tag)){out.push(tag);}
 }
 ensure!(out.len()<=32,"INVALID_TAGS: до 32 тегов");Ok(out)
}
fn exact_number(filters:&serde_json::Map<String,Value>)->Result<Option<i64>>{
 match filters.get("exactNumber"){None|Some(Value::Null)=>Ok(None),Some(v)=>Ok(Some(v.as_i64().filter(|n|(1..=999_999_999).contains(n)).context("INVALID_BANK_NUMBER: exact search")?))}
}
fn filter_sql(filters:&serde_json::Map<String,Value>)->Result<(String,Vec<rusqlite::types::Value>)>{
 let mut clauses=vec!["1=1".to_owned()];let mut args=Vec::new();
 for k in FILTERS{if let Some(v)=filters.get(k).and_then(Value::as_str){if !v.is_empty()&&v!="all"{if v=="__empty"&&matches!(k,"topic"|"subtopic"){clauses.push(format!("coalesce(json_extract(body,'$.{}'),'')=''",k));continue;}if k=="grade"{clauses.push("qo_has_grade(json_extract(body,'$.grade'),?)".into());}else{clauses.push(format!("json_extract(body,'$.{}')=?",k));}args.push(v.to_owned().into());}}}
 if let Some(mode)=filters.get("olympiad").and_then(Value::as_str){if matches!(mode,"yes"|"no"){
  clauses.push("coalesce(json_extract(body,'$.task.olympiad'),0)=?".into());args.push(i64::from(mode=="yes").into());
 }}
 if let Some(values)=filters.get("tags"){
  let mut terms=Vec::new();for tag in clean_tags(values)?{
   terms.push("EXISTS(SELECT 1 FROM json_each(tasks.body,'$.task.tags') WHERE qo_tag_key(value)=?)");args.push(tag_key(&tag).into());}
  if !terms.is_empty(){let join=if filters.get("tagMode").and_then(Value::as_str)==Some("any"){" OR "}else{" AND "};clauses.push(format!("({})",terms.join(join)));}
 }
 if let Some(value)=filters.get("examYear").and_then(Value::as_str){match value{
  ""|"all"=>(), "none"=>clauses.push("coalesce(json_array_length(body,'$.examYears'),0)=0".into()),
  _=>{let year=value.parse::<i64>().ok().filter(|y|(1900..=2099).contains(y)).context("INVALID_EXAM_YEARS: Фильтр")?;
   clauses.push("EXISTS(SELECT 1 FROM json_each(tasks.body,'$.examYears') WHERE value=?)".into());args.push(year.into());}
 }}
 if let Some(number)=exact_number(filters)?{clauses.push("tasks.number=?".into());args.push(number.into());}
 else if let Some(term)=filters.get("search").and_then(Value::as_str){if !term.trim().is_empty(){clauses.push("instr(search_text,?)>0".into());args.push(term.trim().to_lowercase().into());}}
 Ok((clauses.join(" AND "),args))
}
#[cfg(test)]
fn bank_crash_barrier(path:&Path,op:&str,phase:&str){
 if std::env::var("QO_BANK_CRASH_PHASE").ok().as_deref()!=Some(phase)||std::env::var("QO_BANK_CRASH_OP").ok().as_deref()!=Some(op){return;}
 use std::io::Write;
 let mut ready=fs::File::create(path.parent().unwrap().join("bank-crash-ready")).unwrap();
 ready.write_all(phase.as_bytes()).unwrap();ready.sync_all().unwrap();
 loop{std::thread::park();}
}
fn cancel(f:&AtomicBool)->Result<()>{ensure!(!f.load(Ordering::SeqCst),"CANCELLED: Операция отменена");Ok(())}
fn meta(c:&Connection,k:&str)->Result<Value>{let x:String=c.query_row("SELECT value FROM meta WHERE key=?1",[k],|r|r.get(0))?;Ok(serde_json::from_str(&x)?)}
fn optional_meta(c:&Connection,k:&str)->Result<Value>{
 let raw:Option<String>=c.query_row("SELECT value FROM meta WHERE key=?1",[k],|r|r.get(0)).optional()?;
 Ok(match raw{Some(raw)=>serde_json::from_str(&raw)?,None=>Value::Null})
}
fn ink_key(g:&str,rev:i64)->String{format!("ink:{g}:{rev:012}")}
fn set(c:&Connection,k:&str,v:&Value)->Result<()>{c.execute("INSERT INTO meta(key,value) VALUES(?1,?2) ON CONFLICT(key) DO UPDATE SET value=excluded.value",params![k,v.to_string()])?;Ok(())}
fn gen(c:&Connection)->Result<i64>{meta(c,"generation")?.as_i64().context("CORRUPT: generation")}
// Publish a fully initialized database atomically; never create an empty live file.
fn initialize(path:&Path)->Result<()>{
 let parent=path.parent().context("data directory")?;fs::create_dir_all(parent)?;
 if path.try_exists()?{return Ok(());}
 let tmp=tempfile::Builder::new().prefix(".bank-init-").tempfile_in(parent)?.into_temp_path();
 {
  let mut c=Connection::open(&tmp)?;
  c.pragma_update(None,"journal_mode","DELETE")?;c.pragma_update(None,"synchronous","FULL")?;
  let tx=c.transaction_with_behavior(TransactionBehavior::Immediate)?;tx.execute_batch(include_str!("schema.sql"))?;tx.commit()?;
 }
 fs::OpenOptions::new().write(true).open(&tmp)?.sync_all()?;
 match tmp.persist_noclobber(path){
  Ok(())=>Ok(()),
  Err(e) if e.error.kind()==std::io::ErrorKind::AlreadyExists=>Ok(()),
  Err(e)=>Err(e.into()),
 }
}
pub fn open(path:&Path,create:bool)->Result<Connection>{
 if create{initialize(path)?;}
 ensure!(fs::metadata(path)?.len()>0,"CORRUPT: Пустой файл существующей базы");
 let c=Connection::open_with_flags(path,OpenFlags::SQLITE_OPEN_READ_WRITE)?;
 c.busy_timeout(Duration::from_secs(10))?;c.pragma_update(None,"foreign_keys",true)?;
 c.create_scalar_function("qo_has_grade",2,rusqlite::functions::FunctionFlags::SQLITE_DETERMINISTIC|rusqlite::functions::FunctionFlags::SQLITE_UTF8,|ctx|{
  let grade=ctx.get::<String>(0)?;let wanted=ctx.get::<String>(1)?;
  let parts=grade.split(',').map(str::trim).collect::<Vec<_>>();
  let numeric=parts.iter().all(|s|matches!(*s,"1"|"2"|"3"|"4"|"5"|"6"|"7"|"8"|"9"|"10"|"11"));
  Ok(if numeric{parts.contains(&wanted.as_str())}else{grade.trim()==wanted})
 })?;
 c.create_scalar_function("qo_tag_key",1,rusqlite::functions::FunctionFlags::SQLITE_DETERMINISTIC|rusqlite::functions::FunctionFlags::SQLITE_UTF8,|ctx|Ok(tag_key(&ctx.get::<String>(0)?)))?;
 #[cfg(feature="storage-integration")]
 c.create_scalar_function("qo_storage_v4_writer",0,rusqlite::functions::FunctionFlags::SQLITE_UTF8|rusqlite::functions::FunctionFlags::SQLITE_INNOCUOUS,|_|Ok(1i64))?;
 let version:i64=c.pragma_query_value(None,"user_version",|r|r.get(0))?;
 ensure!(matches!(version,1|2|3|4),"SCHEMA: Неподдерживаемая версия {}",version);
 if create{
  c.execute_batch("CREATE INDEX IF NOT EXISTS idx_tasks_content_id ON tasks(json_extract(body,'$.task.id'))")?;
  let quick:String=c.query_row("PRAGMA quick_check",[],|r|r.get(0))?;
  ensure!(quick=="ok","CORRUPT: {}",quick);
  let bad:i64=c.query_row("SELECT count(*) FROM pragma_foreign_key_check",[],|r|r.get(0))?;
  ensure!(bad==0,"CORRUPT: foreign keys");
 }
 let deadline=std::time::Instant::now()+Duration::from_secs(10);
 loop{
  let mode=c.query_row("PRAGMA journal_mode=WAL",[],|r|r.get::<_,String>(0));
  match mode{
   Ok(mode) if mode.eq_ignore_ascii_case("wal")=>break,
   Ok(_) if std::time::Instant::now()<deadline=>std::thread::sleep(Duration::from_millis(50)),
   Err(rusqlite::Error::SqliteFailure(e,_)) if matches!(e.code,rusqlite::ErrorCode::DatabaseBusy|rusqlite::ErrorCode::DatabaseLocked)&&std::time::Instant::now()<deadline=>std::thread::sleep(Duration::from_millis(50)),
   Ok(_)=>bail!("SQLITE: WAL unavailable"),Err(e)=>return Err(e.into())
  }
 }
 c.pragma_update(None,"synchronous","FULL")?;Ok(c)
}
struct Asset{key:String,mime:String,hash:String,bytes:Vec<u8>,suffix:String}
fn pack(c:&Connection,mut r:Value)->Result<(Value,Option<Asset>)>{
 ensure!(r.is_object()&&r.get("imageAsset").is_none(),"INVALID_RECORD: object");
 let id=s(&r,"id")?;ensure!(!id.trim().is_empty()&&id.encode_utf16().count()<=80,"INVALID_RECORD: id");
 let task=r.get("task").and_then(Value::as_object).context("INVALID_RECORD: task")?;
 for k in ["prompt","answer","comment","criteria","type","figure","image"]{let x=task.get(k).and_then(Value::as_str).context("INVALID_RECORD: field")?;ensure!(x.len()<=if k=="image"{6_000_000}else{64_000},"INVALID_RECORD: length");}
 for k in FILTERS{ensure!(s(&r,k)?.len()<=512,"INVALID_RECORD: metadata");}
 ensure!(r["type"]==r["task"]["type"],"INVALID_RECORD: type");
 if let Some(tags)=task.get("tags"){clean_tags(tags)?;}
 if let Some(flag)=task.get("olympiad"){ensure!(flag.is_boolean(),"INVALID_RECORD: олимпиадная категория");}
 let years=record_years(&r)?;
 if r.get("examYears").is_some(){r["examYears"]=json!(years);}
 let url=s(&r["task"],"image")?;
 let a=if url.is_empty(){ensure!(r["task"]["figure"]!="image","ASSET_MISSING: Пустое изображение");None}else{Some(parse_raster(url,r["task"]["figure"]=="image")?)};
 if let Some(items)=r["task"].get_mut("illustrations"){
  let items=items.as_array_mut().context("INVALID_RECORD: illustrations")?;ensure!(items.len()<=32,"LIMIT: illustrations");
  for item in items{ensure!(item.get("asset").is_none(),"ASSET_REFERENCE: external");if item["kind"]=="image"{
   let image=parse_raster(s(item,"data")?,true)?;store(c,&image)?;
   item["data"]=json!("");item["asset"]=json!({"key":image.key,"suffix":image.suffix});
   if let Some(edit)=item.get_mut("illustration"){
    ensure!(edit.get("asset").is_none(),"ASSET_REFERENCE: original");
    let original=parse_raster(s(edit,"original")?,true)?;store(c,&original)?;
    edit["original"]=json!("");edit["asset"]=json!({"key":original.key,"suffix":original.suffix});
   }
  }}
 }
 r["task"]["image"]=json!("");ensure!(r.to_string().len()<=2_000_000,"INVALID_RECORD: too large");Ok((r,a))
}
fn parse_raster(url:&str,visible:bool)->Result<Asset>{
  let (prefix,body)=url.split_once(";base64,").context("ASSET_FORMAT: Base64")?;
  let mime=prefix.strip_prefix("data:").context("ASSET_FORMAT: MIME")?;
  ensure!(["image/png","image/jpeg","image/webp"].contains(&mime),"ASSET_FORMAT: MIME");
  let bytes=decoder().decode(body)?;ensure!(!bytes.is_empty()&&bytes.len()<=4_500_000,"ASSET_SIZE: image");
  let canonical=STANDARD.encode(&bytes);let split=canonical.len().saturating_sub(4);
  ensure!(body.len()>=split&&body.is_ascii()&&body[..split]==canonical[..split],"ASSET_FORMAT: spelling");
  if visible{
   let format=image::guess_format(&bytes)?;
   let expected=match mime{"image/png"=>image::ImageFormat::Png,"image/jpeg"=>image::ImageFormat::Jpeg,_=>image::ImageFormat::WebP};
   ensure!(format==expected,"ASSET_RASTER: MIME mismatch");
   let mut reader=image::ImageReader::with_format(std::io::Cursor::new(&bytes),format);
   let mut limits=image::Limits::default();limits.max_image_width=Some(16000);limits.max_image_height=Some(16000);limits.max_alloc=Some(256*1024*1024);reader.limits(limits);
   reader.decode().context("ASSET_RASTER: invalid image")?;
  }
  let hash=sha(&bytes);Ok(Asset{key:format!("{}:{}",mime,hash),mime:mime.into(),hash,bytes,suffix:body[split..].into()})
}
fn signature(r:&Value,asset:&Value)->String{let mut v=r.clone();if let Some(o)=v.as_object_mut(){for k in ["id","bankNumber","revision","createdAt","updatedAt","examYears","inkGeneration","inkRevision"]{o.remove(k);}}sha(json!([v,asset]).to_string().as_bytes())}
fn asset_identity(c:&Connection,id:&str)->Result<Value>{
 Ok(c.query_row("SELECT asset_key,suffix FROM task_assets WHERE task_id=? AND role='image'",[id],|r|Ok(json!([r.get::<_,String>(0)?,r.get::<_,String>(1)?]))).optional()?.unwrap_or(Value::Null))
}
fn content_only(record:&Value)->Value{
 let mut value=record.clone();
 if let Some(obj)=value.as_object_mut(){for k in ["id","bankNumber","revision","createdAt","updatedAt","examYears","inkGeneration","inkRevision","subject","grade","exam","year","topic","subtopic","origin","difficulty","slot","part"]{obj.remove(k);}}
 if let Some(t)=value["task"].as_object_mut(){for k in ["subject","grade","exam","topic","subtopic","origin","tags","olympiad","part"]{t.remove(k);}}
 value
}
fn matching_content(c:&Connection,r:&Value,asset:&Value)->Result<Option<Value>>{
 let mut st=c.prepare("SELECT body FROM tasks WHERE json_extract(body,'$.task.id')=? ORDER BY number")?;
 let mut rows=st.query([r["task"]["id"].as_str()])?;let content=content_only(r);
 while let Some(row)=rows.next()?{let old:Value=serde_json::from_str(&row.get::<_,String>(0)?)?;
  if content_only(&old)==content&&asset_identity(c,s(&old,"id")?)?==*asset{return Ok(Some(old));}}
 Ok(None)
}
fn store(c:&Connection,a:&Asset)->Result<()>{
 c.execute("INSERT OR IGNORE INTO assets(key,mime,sha256,size,bytes) VALUES(?1,?2,?3,?4,?5)",params![a.key,a.mime,a.hash,a.bytes.len() as i64,a.bytes])?;
 let old:(String,String,i64,Vec<u8>)=c.query_row("SELECT mime,sha256,size,bytes FROM assets WHERE key=?1",[&a.key],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?,r.get(3)?)))?;
 ensure!(old.0==a.mime&&old.1==a.hash&&old.2==a.bytes.len() as i64&&old.3==a.bytes,"ASSET_COLLISION: stored bytes differ");Ok(())
}
fn search_text(r:&Value,number:i64)->Result<String>{
 let fields=[format!("{number:05}"),number.to_string(),r["task"]["title"].as_str().unwrap_or_default().into(),s(&r["task"],"prompt")?.into(),s(&r["task"],"answer")?.into(),s(&r["task"],"comment")?.into(),s(&r["task"],"criteria")?.into(),s(r,"topic")?.into(),s(r,"subtopic")?.into(),s(r,"grade")?.into()];
 let mut search=fields.join("\n");if let Some(tags)=r["task"]["tags"].as_array(){for tag in tags.iter().filter_map(Value::as_str){search.push('\n');search.push_str(tag);}}
 Ok(search.to_lowercase())
}
fn write(c:&Connection,r:&Value,a:Option<&Asset>,update:bool)->Result<()>{
 let id=s(r,"id")?;let number=n(r,"bankNumber")?;let rev=n(r,"revision")?;
 ensure!((1..=bank_number_limit(c)?).contains(&number)&&rev>0,"INVALID_RECORD: allocation");
 let created=s(r,"createdAt")?;let updated=s(r,"updatedAt")?;ensure!(created.len()<=80&&updated.len()<=80,"INVALID_RECORD: timestamp");
 let search=search_text(r,number)?;let sig=signature(r,&json!(a.map(|x|(&x.key,&x.suffix))));if let Some(a)=a{store(c,a)?;}
 if update{
  c.execute("UPDATE tasks SET number=?2,revision=?3,created_at=?4,updated_at=?5,body=?6,search_text=?7,signature=?8 WHERE id=?1",params![id,number,rev,created,updated,r.to_string(),search,sig])?;
  c.execute("DELETE FROM task_assets WHERE task_id=?1",[id])?;
 }else{c.execute("INSERT INTO tasks(id,number,revision,created_at,updated_at,body,search_text,signature) VALUES(?1,?2,?3,?4,?5,?6,?7,?8)",params![id,number,rev,created,updated,r.to_string(),search,sig])?;}
 if let Some(items)=r["task"]["illustrations"].as_array(){for (i,item) in items.iter().enumerate(){if item["kind"]=="image"{let asset=&item["asset"];
  c.execute("INSERT INTO task_assets(task_id,role,asset_key,suffix) VALUES(?1,?2,?3,?4)",params![id,format!("illustration-{i}"),s(asset,"key")?,s(asset,"suffix")?])?;
   if let Some(original)=item.get("illustration"){
    let source=&original["asset"];
    c.execute("INSERT INTO task_assets(task_id,role,asset_key,suffix) VALUES(?1,?2,?3,?4)",params![id,format!("original-{i}"),s(source,"key")?,s(source,"suffix")?])?;
   }
  }}}
 if let Some(a)=a{c.execute("INSERT INTO task_assets(task_id,role,asset_key,suffix) VALUES(?1,'image',?2,?3)",params![id,a.key,a.suffix])?;}Ok(())
}
fn hydrate(c:&Connection,mut r:Value)->Result<Value>{
 let id=s(&r,"id")?.to_owned();
 if let Some(items)=r["task"].get_mut("illustrations").and_then(Value::as_array_mut){for (i,item) in items.iter_mut().enumerate(){if item["kind"]=="image"{let (key,url)=read_image(c,&id,&format!("illustration-{i}"))?.context("ASSET_MISSING: illustration")?;ensure!(item["asset"]["key"]==key,"ASSET_CHECKSUM: illustration");item.as_object_mut().unwrap().remove("asset");item["data"]=json!(url);
   if let Some(edit)=item.get_mut("illustration"){
    let (key,source)=read_image(c,&id,&format!("original-{i}"))?.context("ASSET_MISSING: original")?;
    ensure!(edit["asset"]["key"]==key,"ASSET_CHECKSUM: original");
    edit.as_object_mut().unwrap().remove("asset");edit["original"]=json!(source);
   }
  }}}
 if let Some((_,url))=read_image(c,&id,"image")?{r["task"]["image"]=json!(url);}else{ensure!(r["task"]["figure"]!="image","ASSET_MISSING: Изображение недоступно");}Ok(r)
}
fn read_image(c:&Connection,id:&str,role:&str)->Result<Option<(String,String)>>{
 let row=c.query_row("SELECT a.key,a.mime,a.sha256,a.size,a.bytes,t.suffix FROM task_assets t JOIN assets a ON a.key=t.asset_key WHERE t.task_id=?1 AND t.role=?2",[id,role],|r|Ok((r.get::<_,String>(0)?,r.get::<_,String>(1)?,r.get::<_,String>(2)?,r.get::<_,i64>(3)?,r.get::<_,Vec<u8>>(4)?,r.get::<_,String>(5)?))).optional()?;
 if let Some((key,mime,hash,size,bytes,suffix))=row{
  ensure!(key==format!("{}:{}",mime,hash)&&size==bytes.len() as i64&&sha(&bytes)==hash,"ASSET_CHECKSUM: повреждённое вложение");
  let encoded=STANDARD.encode(&bytes);let split=encoded.len().saturating_sub(4);
  ensure!(suffix.len()<=4&&decoder().decode(&suffix)?==decoder().decode(&encoded[split..])?,"ASSET_CORRUPT: suffix");
  Ok(Some((key,format!("data:{};base64,{}{}",mime,&encoded[..split],suffix))))
 }else{Ok(None)}
}
fn get(c:&Connection,id:&str,images:bool)->Result<Option<Value>>{let body:Option<String>=c.query_row("SELECT body FROM tasks WHERE id=?1",[id],|r|r.get(0)).optional()?;body.map(|x|{let v=serde_json::from_str(&x)?;if images{hydrate(c,v)}else{Ok(v)}}).transpose()}
fn count(c:&Connection)->Result<i64>{Ok(c.query_row("SELECT count(*) FROM tasks",[],|r|r.get(0))?)}
fn rows(c:&Connection,sql:&str,args:&[rusqlite::types::Value],images:bool,f:&AtomicBool)->Result<Vec<Value>>{
 let mut st=c.prepare(sql)?;let mut q=st.query(params_from_iter(args.iter()))?;let mut out=Vec::new();
 while let Some(r)=q.next()?{cancel(f)?;let x:String=r.get(0)?;let v=serde_json::from_str(&x)?;out.push(if images{hydrate(c,v)?}else{v});}Ok(out)
}
fn organization(c:&Connection)->Result<Value>{let v:Option<String>=c.query_row("SELECT value FROM meta WHERE key='organization'",[],|r|r.get(0)).optional()?;Ok(match v{Some(raw)=>serde_json::from_str(&raw)?,None=>Value::Null})}
fn organization_ids(value:&Value)->Result<std::collections::HashSet<&str>>{
 let mut ids=std::collections::HashSet::new();
 let mut lists=vec![&value["favorites"],&value["recent"]];
 for collection in value["collections"].as_array().context("INVALID_COLLECTIONS")?{lists.push(&collection["ids"]);}
 for list in lists{for id in list.as_array().context("INVALID_COLLECTIONS")?{ids.insert(id.as_str().context("INVALID_COLLECTION_ID")?);}}
 Ok(ids)
}
// Migration is lazy: legacy DBs remain readable by the accepted reader until
// their first v3 commit. All schema DDL shares the writer's transaction.
fn ink_schema(c:&Connection)->Result<i64>{Ok(c.pragma_query_value(None,"user_version",|r|r.get(0))?)}
fn bank_number_limit(c:&Connection)->Result<i64>{Ok(if ink_schema(c)?==4{999_999_999}else{99_999})}
fn catalogue_enabled(c:&Connection)->Result<bool>{
 Ok(ink_schema(c)?==4&&c.query_row("SELECT EXISTS(SELECT 1 FROM sqlite_schema WHERE type='table' AND name='ink_catalogue') AND EXISTS(SELECT 1 FROM sqlite_schema WHERE name='tasks' AND instr(sql,'999999999')>0)",[],|r|r.get::<_,bool>(0))?)
}
fn catalogue_resolve(c:&Connection,row:&Value,condition_hash:Option<&str>,attachment_hash:Option<&str>)->Result<String>{
 let id=s(row,"id")?;let mut state="missing";let mut checked_attachment=None;let mut checked_condition=None;
 let bank=optional_meta(c,"inkBank")?;
 if let Some(g)=row["inkGeneration"].as_str(){
  state="review";
  let a=optional_meta(c,&ink_key(g,n(row,"inkRevision")?))?;
  // The trusted JS adapter independently verifies the exact canonical attachment
  // and hydrated condition. The stored pin/bank and CAS are checked again here.
  if attachment_hash.is_some()&&a["sha256"].as_str()==attachment_hash&&!bank.is_null()&&a["bankId"]==bank&&
     a["taskId"]==row["id"]&&a["born"]==row["createdAt"]&&a["generation"]==row["inkGeneration"]&&a["revision"]==row["inkRevision"]{
   if let Some(pages)=a["ink"]["pages"].as_array(){
    if pages.iter().all(|p|p["strokes"].is_array()){
     checked_attachment=attachment_hash;checked_condition=condition_hash;
     if !pages.iter().any(|p|p["strokes"].as_array().is_some_and(|s|!s.is_empty())){state="missing";}
     else if condition_hash.is_some()&&a["sourceHash"].as_str()==condition_hash{state="ready";}
    }
   }
  }
 }
 ensure!(c.execute("UPDATE ink_catalogue SET state=?1,bank_id=?2,condition_hash=?3,attachment_hash=?4 WHERE task_id=?5 AND revision=?6 AND born=?7",
  params![state,bank.as_str(),checked_condition,checked_attachment,id,n(row,"revision")?,s(row,"createdAt")?])?==1,"CATALOGUE_CONFLICT: projection missing");
 Ok(state.to_owned())
}
fn catalogue_filter(c:&Connection,filters:&serde_json::Map<String,Value>)->Result<(String,String,Vec<rusqlite::types::Value>,String)>{
 let (mut cond,mut args)=filter_sql(filters)?;
 if catalogue_enabled(c)?{
  if let Some(state)=filters.get("inkReady").and_then(Value::as_str).filter(|s|!s.is_empty()&&*s!="all"){
   ensure!(matches!(state,"missing"|"ready"|"review"),"INVALID_INK_STATE: filter");
   let unknown=if let Some(number)=exact_number(filters)?{
    c.query_row("SELECT EXISTS(SELECT 1 FROM ink_catalogue WHERE number=? AND state='unknown')",[number],|r|r.get::<_,bool>(0))?
   }else{c.query_row("SELECT EXISTS(SELECT 1 FROM ink_catalogue WHERE state='unknown')",[],|r|r.get::<_,bool>(0))?};
   ensure!(!unknown,"REVISION_CONFLICT: rebuild catalogue");
   cond.push_str(" AND q.state=?");args.push(state.to_owned().into());
   return Ok(("ink_catalogue q JOIN tasks ON tasks.id=q.task_id".into(),cond,args,"q.number".into()));
  }
 }
 Ok(("tasks".into(),cond,args,"tasks.number".into()))
}
fn ink_upgrade(c:&Connection,version:i64)->Result<()>{
 let old=ink_schema(c)?;
 if version>=3&&old<3{
  c.execute_batch("CREATE TABLE ink_vectors(key TEXT PRIMARY KEY, ref TEXT NOT NULL CHECK(json_valid(ref)), data TEXT NOT NULL CHECK(json_valid(data)));
  CREATE TABLE ink_raster_refs(attachment_key TEXT NOT NULL REFERENCES meta(key) ON DELETE CASCADE, asset_key TEXT NOT NULL REFERENCES assets(key) ON DELETE RESTRICT, ref TEXT NOT NULL CHECK(json_valid(ref)), PRIMARY KEY(attachment_key,asset_key));
  CREATE TABLE ink_vector_refs(attachment_key TEXT NOT NULL REFERENCES meta(key) ON DELETE CASCADE, asset_key TEXT NOT NULL REFERENCES ink_vectors(key) ON DELETE RESTRICT, ref TEXT NOT NULL CHECK(json_valid(ref)), PRIMARY KEY(attachment_key,asset_key));
  CREATE INDEX ink_raster_by_asset ON ink_raster_refs(asset_key);
  CREATE INDEX ink_vector_by_asset ON ink_vector_refs(asset_key);")?;
 }
 if version>=4&&old<4{
  c.execute_batch("CREATE TABLE ink_recovery_raster_refs(draft_key TEXT NOT NULL REFERENCES meta(key) ON DELETE CASCADE, asset_key TEXT NOT NULL REFERENCES assets(key) ON DELETE RESTRICT, ref TEXT NOT NULL CHECK(json_valid(ref)), PRIMARY KEY(draft_key,asset_key));
  CREATE TABLE ink_recovery_vector_refs(draft_key TEXT NOT NULL REFERENCES meta(key) ON DELETE CASCADE, asset_key TEXT NOT NULL REFERENCES ink_vectors(key) ON DELETE RESTRICT, ref TEXT NOT NULL CHECK(json_valid(ref)), PRIMARY KEY(draft_key,asset_key));
  CREATE INDEX ink_recovery_raster_by_asset ON ink_recovery_raster_refs(asset_key);
  CREATE INDEX ink_recovery_vector_by_asset ON ink_recovery_vector_refs(asset_key);")?;
  ensure!(c.pragma_query_value(None,"foreign_keys",|r|r.get::<_,i64>(0))?==0,"MIGRATION_FK: isolated rebuild required");
  c.execute_batch(include_str!("schema-v4-numbers.sql"))?;
  c.execute_batch(include_str!("schema-v4-catalogue.sql"))?;
 }
 if version>old{c.pragma_update(None,"user_version",version)?;}
 Ok(())
}
type InkRefs=std::collections::BTreeMap<String,Value>;
pub(crate) fn ink_ref(v:&Value)->Result<()>{
 let kind=s(v,"kind")?;let hash=s(v,"sha256")?;let size=n(v,"size")?;
 ensure!(hash.len()==64&&hash.bytes().all(|b|b.is_ascii_digit()||matches!(b,b'a'..=b'f')),"INK_RESOURCE: SHA-256");
 let w=v["width"].as_f64().context("INK_RESOURCE: width")?;let h=v["height"].as_f64().context("INK_RESOURCE: height")?;
 ensure!(w.is_finite()&&h.is_finite()&&w>0.0&&h>0.0&&size>0,"INK_RESOURCE: dimensions");
 match kind{
  "raster"=>{let mime=s(v,"mime")?;ensure!(matches!(mime,"image/png"|"image/jpeg"|"image/webp")&&s(v,"key")?==format!("{mime}:{hash}")&&size<=32*1024*1024&&w.fract()==0.0&&h.fract()==0.0&&w*h<=40_000_000.0,"INK_RESOURCE: raster");}
  "vector"=>{ensure!(s(v,"key")?==format!("ink-vector:{hash}")&&v["renderer"]=="qo-vector-v1"&&size<=1024*1024&&w<=100000.0&&h<=100000.0,"INK_RESOURCE: vector");}
  _=>bail!("INK_RESOURCE: kind")
 }
 Ok(())
}
fn ink_add_ref(refs:&mut InkRefs,r:&Value)->Result<()>{
 ink_ref(r)?;let key=s(r,"key")?.to_owned();
 if let Some(old)=refs.get(&key){ensure!(old==r,"INK_RESOURCE: conflicting references");}else{refs.insert(key,r.clone());}Ok(())
}
fn ink_refs(a:&Value)->Result<InkRefs>{
 let mut refs=InkRefs::new();
 if a.is_null(){return Ok(refs);}
 let version=n(a,"version")?;ensure!(matches!(version,2|3),"INK_FORMAT: version");
 if version==3{ensure!(a["ink"]["version"]==3,"INK_FORMAT: model v3");}
 else{ensure!(a["ink"]["version"]!=3,"INK_FORMAT: model mismatch");}
 if let Some(pages)=a["ink"]["pages"].as_array(){
  for page in pages{for stroke in page["strokes"].as_array().context("INK_FORMAT: strokes")?{
   if stroke["tool"]=="image"{ensure!(version==3,"INK_FORMAT: image in legacy attachment");ink_add_ref(&mut refs,&stroke["resource"])?;}
  }}
 }else{ensure!(version==2,"INK_FORMAT: pages");}
 Ok(refs)
}
fn ink_decode_raster(r:&Value,data:&str)->Result<Vec<u8>>{
 ensure!(data.len()<=44_739_244,"INK_RESOURCE: base64 size");
 let bytes=STANDARD.decode(data)?;
 ensure!(STANDARD.encode(&bytes)==data&&bytes.len() as i64==n(r,"size")?&&sha(&bytes)==s(r,"sha256")?,"INK_RESOURCE: raster checksum");
 ink_validate_raster_bytes(r,&bytes)?;
 Ok(bytes)
}
pub(crate) fn ink_validate_raster_bytes(r:&Value,bytes:&[u8])->Result<()>{
 ink_ref(r)?;
 ensure!(bytes.len() as i64==n(r,"size")?&&sha(bytes)==s(r,"sha256")?,"INK_RESOURCE: raster checksum");
 let mime=s(r,"mime")?;
 let format=match mime{"image/png"=>image::ImageFormat::Png,"image/jpeg"=>image::ImageFormat::Jpeg,"image/webp"=>image::ImageFormat::WebP,_=>bail!("INK_RESOURCE: MIME")};
 ensure!(image::guess_format(&bytes)?==format,"INK_RESOURCE: MIME mismatch");
 // Animated PNG and WebP are forbidden as a changing writing background.
 if format==image::ImageFormat::Png{
  let mut i=8usize;while i+12<=bytes.len(){
   let len=u32::from_be_bytes(bytes[i..i+4].try_into()?) as usize;
   ensure!(len<=bytes.len()-i-12,"INK_RESOURCE: PNG chunk");
   let tag=&bytes[i+4..i+8];ensure!(tag!=b"acTL"&&tag!=b"fcTL"&&tag!=b"fdAT","INK_RESOURCE: animated PNG");i+=len+12;if tag==b"IEND"{break;}
  }
 }else if format==image::ImageFormat::WebP{
  ensure!(bytes.len()>=12,"INK_RESOURCE: WebP");
  let mut i=12usize;while i+8<=bytes.len(){
   let len=u32::from_le_bytes(bytes[i+4..i+8].try_into()?) as usize;
   ensure!(len<=bytes.len()-i-8,"INK_RESOURCE: WebP chunk");
   let tag=&bytes[i..i+4];ensure!(tag!=b"ANIM"&&tag!=b"ANMF"&&!(tag==b"VP8X"&&len>0&&bytes[i+8]&2!=0),"INK_RESOURCE: animated WebP");
   i+=8+len+(len%2);
  }
 }
 use image::ImageDecoder;
 let mut reader=image::ImageReader::with_format(std::io::Cursor::new(&bytes),format);
 let mut limits=image::Limits::default();limits.max_alloc=Some(200_000_000);reader.limits(limits);
 let mut decoder=reader.into_decoder()?;
 let (w,h)=decoder.dimensions();ensure!(u64::from(w)*u64::from(h)<=40_000_000,"INK_RESOURCE: pixel limit");
 let orient=decoder.orientation()?;
 let mut decoded=image::DynamicImage::from_decoder(decoder)?;
 decoded.apply_orientation(orient);
 ensure!(f64::from(decoded.width())==r["width"].as_f64().unwrap_or(0.0)&&f64::from(decoded.height())==r["height"].as_f64().unwrap_or(0.0),"INK_RESOURCE: decoded dimensions");
 Ok(())
}
fn ink_vector_payload(r:&Value,data:&str)->Result<()>{
 ensure!(data.len() as i64==n(r,"size")?&&sha(data.as_bytes())==s(r,"sha256")?,"INK_RESOURCE: vector checksum");
 let v:Value=serde_json::from_str(data)?;
 ensure!(v.as_object().map(|o|o.len())==Some(5)&&v["renderer"]==r["renderer"]&&matches!(v["kind"].as_str(),Some("graph"|"diagram"|"equation"))&&v["viewBox"][2]==r["width"]&&v["viewBox"][3]==r["height"]&&s(&v,"witness")?.len()==64,"INK_RESOURCE: vector payload");
 let model=&v["model"];
 let valid=match v["kind"].as_str(){
  Some("graph")=>model.is_object(),
  Some("diagram")=>model.is_array(),
  Some("equation")=>model.as_object().is_some_and(|o|o.len()==3)&&matches!(model["version"].as_u64(),Some(1|2|3))
   &&model["source"].as_str().is_some_and(|s|!s.trim().is_empty()&&s.encode_utf16().count()<=600)
   &&model["color"].as_str().is_some_and(|c|c.len()==7&&c.starts_with('#')&&c.bytes().skip(1).all(|b|b.is_ascii_hexdigit())),
  _=>false,
 };
 ensure!(valid,"INK_RESOURCE: vector model");
 // JS adapter validates normalized model and renderer witness before any IPC;
 // native code stores only immutable JSON and independently verifies its hash.
 Ok(())
}
fn ink_verify_entries(refs:&InkRefs,entries:&Value)->Result<Vec<Value>>{
 let empty=Vec::new();let rows=if entries.is_null(){&empty}else{entries.as_array().context("INK_RESOURCE: entries")?};
 ensure!(rows.len()==refs.len(),"INK_RESOURCE: missing or extra payload");
 let mut seen=std::collections::BTreeSet::new();
 for e in rows{
  let r=&e["ref"];let key=s(r,"key")?;
  ensure!(refs.get(key)==Some(r)&&seen.insert(key),"INK_RESOURCE: conflicting payload");
  let data=s(e,"data")?;
  if r["kind"]=="raster"{ink_decode_raster(r,data)?;}else{ink_vector_payload(r,data)?;}
 }
 Ok(rows.clone())
}
fn ink_store_entries(c:&Connection,entries:&[Value])->Result<()>{
 for e in entries{
  let r=&e["ref"];let data=s(e,"data")?;let key=s(r,"key")?;
  if r["kind"]=="raster"{
   let bytes=STANDARD.decode(data)?;
   store(c,&Asset{key:key.into(),mime:s(r,"mime")?.into(),hash:s(r,"sha256")?.into(),bytes,suffix:String::new()})?;
  }else{
   c.execute("INSERT OR IGNORE INTO ink_vectors(key,ref,data) VALUES(?1,?2,?3)",params![key,r.to_string(),data])?;
   let old:(String,String)=c.query_row("SELECT ref,data FROM ink_vectors WHERE key=?1",[key],|row|Ok((row.get(0)?,row.get(1)?)))?;
   ensure!(serde_json::from_str::<Value>(&old.0)?==*r&&old.1==data,"INK_RESOURCE: vector collision");
  }
 }
 Ok(())
}
fn ink_index(c:&Connection,a:&Value)->Result<()>{
 let key=ink_key(s(a,"generation")?,n(a,"revision")?);
 for (asset,r) in ink_refs(a)?{
  let table=if r["kind"]=="raster"{"ink_raster_refs"}else{"ink_vector_refs"};
  c.execute(&format!("INSERT INTO {table}(attachment_key,asset_key,ref) VALUES(?1,?2,?3)"),params![key,asset,r.to_string()])?;
 }
 Ok(())
}
fn ink_payload(c:&Connection,r:&Value)->Result<Value>{
 let key=s(r,"key")?;
 let data=if r["kind"]=="raster"{
  let (mime,hash,size,bytes):(String,String,i64,Vec<u8>)=c.query_row("SELECT mime,sha256,size,bytes FROM assets WHERE key=?1",[key],|row|Ok((row.get(0)?,row.get(1)?,row.get(2)?,row.get(3)?)))?;
  ensure!(mime==s(r,"mime")?&&hash==s(r,"sha256")?&&size==n(r,"size")?&&size==bytes.len() as i64&&sha(&bytes)==hash,"INK_RESOURCE: missing or corrupt raster");
  STANDARD.encode(bytes)
 }else{
  let (stored,data):(String,String)=c.query_row("SELECT ref,data FROM ink_vectors WHERE key=?1",[key],|row|Ok((row.get(0)?,row.get(1)?)))?;
  ensure!(serde_json::from_str::<Value>(&stored)?==*r,"INK_RESOURCE: conflicting vector ref");ink_vector_payload(r,&data)?;data
 };
 Ok(json!({"ref":r,"data":data}))
}
fn ink_archive_resources(c:&Connection,versions:&[Value])->Result<Vec<Value>>{
 let mut refs=InkRefs::new();let mut expected=std::collections::BTreeMap::new();
 for a in versions{
  let key=ink_key(s(a,"generation")?,n(a,"revision")?);
  for (asset,r) in ink_refs(a)?{ink_add_ref(&mut refs,&r)?;expected.insert((key.clone(),asset),r);}
 }
 if ink_schema(c)?<3{ensure!(expected.is_empty(),"INK_RESOURCE: schema mismatch");return Ok(Vec::new());}
 let mut actual=std::collections::BTreeMap::new();
 for (table,kind) in [("ink_raster_refs","raster"),("ink_vector_refs","vector")]{
  let mut stmt=c.prepare(&format!("SELECT attachment_key,asset_key,ref FROM {table}"))?;
  let mut q=stmt.query([])?;while let Some(row)=q.next()?{
   let key:String=row.get(0)?;let asset:String=row.get(1)?;let r:Value=serde_json::from_str(&row.get::<_,String>(2)?)?;
   ensure!(r["kind"]==kind&&actual.insert((key,asset),r).is_none(),"INK_RESOURCE: duplicate index");
  }
 }
 ensure!(actual==expected,"INK_RESOURCE: historical resource index differs from revisions");
 refs.values().map(|r|ink_payload(c,r)).collect()
}
fn snapshot(c:&Connection,f:&AtomicBool)->Result<Value>{let mut snap=json!({"records":rows(c,"SELECT body FROM tasks ORDER BY id",&[],true,f)?,"meta":{"sequence":meta(c,"sequence")?,"legacyMigration":meta(c,"legacyMigration")?,"legacyBackup":meta(c,"legacyBackup")?},"generation":gen(c)?});let org=organization(c)?;if !org.is_null(){snap["meta"]["organization"]=org;}
 let bank=optional_meta(c,"inkBank")?;
 let versions=rows(c,"SELECT value FROM meta WHERE key LIKE 'ink:%' ORDER BY key",&[],false,f)?;
 let resources=ink_archive_resources(c,&versions)?;
 if !bank.is_null(){snap["meta"]["ink"]=json!({"bankId":bank,"versions":versions});if versions.iter().any(|a|a["version"]==3){snap["meta"]["ink"]["resources"]=json!(resources);}}
 else{ensure!(versions.is_empty(),"INK_FORMAT: archive without bank");}
 Ok(snap)}
fn next(c:&Connection)->Result<i64>{Ok(meta(c,"sequence")?.as_i64().context("CORRUPT: sequence")?.max(c.query_row("SELECT coalesce(max(number),0) FROM tasks",[],|r|r.get(0))?))}
// Experimental transport changes only the route by which bytes arrive in
// the existing assets table; the attachment and archive schemas are unchanged.
pub(crate) type BinaryInputs=std::collections::BTreeMap<String,(Value,tempfile::NamedTempFile)>;
pub(crate) fn binary_known(c:&Connection,r:&Value)->Result<bool>{
 ink_ref(r)?;ensure!(r["kind"]=="raster","INK_RESOURCE: binary raster only");
 if ink_schema(c)?<3{return Ok(false);}
 let sql=if ink_schema(c)?>=4{"SELECT EXISTS(SELECT 1 FROM (SELECT asset_key,ref FROM ink_raster_refs UNION ALL SELECT asset_key,ref FROM ink_recovery_raster_refs) i JOIN assets a ON a.key=i.asset_key WHERE a.key=?1 AND a.mime=?2 AND a.sha256=?3 AND a.size=?4 AND i.ref=?5)"}else{"SELECT EXISTS(SELECT 1 FROM ink_raster_refs i JOIN assets a ON a.key=i.asset_key WHERE a.key=?1 AND a.mime=?2 AND a.sha256=?3 AND a.size=?4 AND i.ref=?5)"};
 Ok(c.query_row(sql,params![s(r,"key")?,s(r,"mime")?,s(r,"sha256")?,n(r,"size")?,r.to_string()],|row|row.get(0))?)
}
fn ink_store_binary(c:&Connection,refs:&InkRefs,entries:&Value,inputs:&mut BinaryInputs,f:&AtomicBool)->Result<()>{
 use std::io::{Read,Seek,SeekFrom,Write};
 let empty=Vec::new();let rows=if entries.is_null(){&empty}else{entries.as_array().context("INK_RESOURCE: entries")?};
 ensure!(rows.len()==refs.len(),"INK_RESOURCE: missing or extra payload");
 let mut seen=std::collections::BTreeSet::new();
 for e in rows{
  cancel(f)?;let r=&e["ref"];let key=s(r,"key")?;
  ensure!(refs.get(key)==Some(r)&&seen.insert(key),"INK_RESOURCE: conflicting payload");
  if r["kind"]=="vector"{ink_vector_payload(r,s(e,"data")?)?;ink_store_entries(c,&[e.clone()])?;continue;}
  ensure!(e.get("data").is_none(),"INK_RESOURCE: Base64 forbidden on binary route");
  if let Some((staged,file))=inputs.remove(key){
   ensure!(staged==*r,"INK_RESOURCE: staged reference differs");
   // Staging is already independently decoded and hashed. Rehash while
   // writing to protect against changes between validation and transaction.
   let inserted=c.execute("INSERT OR IGNORE INTO assets(key,mime,sha256,size,bytes) VALUES(?1,?2,?3,?4,zeroblob(?4))",params![key,s(r,"mime")?,s(r,"sha256")?,n(r,"size")?])?;
   let (rowid,mime,hash,size):(i64,String,String,i64)=c.query_row("SELECT rowid,mime,sha256,size FROM assets WHERE key=?1",[key],|row|Ok((row.get(0)?,row.get(1)?,row.get(2)?,row.get(3)?)))?;
   ensure!(mime==s(r,"mime")?&&hash==s(r,"sha256")?&&size==n(r,"size")?,"ASSET_COLLISION: stored metadata differs");
   let mut file=file;let source=file.as_file_mut();source.seek(SeekFrom::Start(0))?;
   let mut blob=c.blob_open("main","assets","bytes",rowid,inserted==0)?;
   let mut buf=vec![0u8;256*1024];let mut old=vec![0u8;256*1024];let mut digest=Sha256::new();let mut remaining=size as usize;
   while remaining>0{
    cancel(f)?;let len=remaining.min(buf.len());source.read_exact(&mut buf[..len])?;digest.update(&buf[..len]);
    if inserted==1{blob.write_all(&buf[..len])?;}else{blob.read_exact(&mut old[..len])?;ensure!(old[..len]==buf[..len],"ASSET_COLLISION: stored bytes differ");}
    remaining-=len;
   }
   ensure!(format!("{:x}",digest.finalize())==hash,"INK_RESOURCE: changed staging file");
  }else{ensure!(binary_known(c,r)?,"INK_RESOURCE: unverified or missing binary resource");}
 }
 ensure!(inputs.is_empty(),"INK_RESOURCE: unused staged payload");
 Ok(())
}
// A manifest's reference inventory is derived from the exact checksummed
// body. It is not accepted from an independently supplied GC index.
fn recovery_body(id:&str,e:&Value)->Result<Value>{
 let raw=s(e,"body")?;let token=s(e,"token")?;
 ensure!(!token.is_empty()&&token.len()<=100&&raw.len()<=160*1024*1024&&sha(raw.as_bytes())==s(e,"sha256")?,"DRAFT_CHECKSUM: recovery");
 let d:Value=serde_json::from_str(raw)?;let a=&d["inkDraft"]["record"];
 ensure!(d["version"]==1&&d["candidate"]["id"]==id&&a["taskId"]==id&&n(&d,"baseRevision")?>=0&&e["info"]["id"]==id&&e["info"]["token"]==token&&e["info"]["baseRevision"]==d["baseRevision"]&&e["info"]["updatedAt"]==d["updatedAt"],"INVALID_REQUEST: recovery identity");
 if e["format"]=="refs-v1"{ensure!(d["inkDraft"].get("resources").is_none(),"DRAFT_FORMAT: inline resources in compact manifest");}
 else{ensure!(e.get("format").is_none(),"DRAFT_FORMAT: unsupported");}
 Ok(d)
}
fn recovery_index(c:&Connection,key:&str,refs:&InkRefs)->Result<()>{
 for (asset,r) in refs{
  let table=if r["kind"]=="raster"{"ink_recovery_raster_refs"}else{"ink_recovery_vector_refs"};
  c.execute(&format!("INSERT INTO {table}(draft_key,asset_key,ref) VALUES(?1,?2,?3)"),params![key,asset,r.to_string()])?;
 }
 Ok(())
}
fn recovery_index_for(c:&Connection,key:&str)->Result<InkRefs>{
 let mut actual=InkRefs::new();
 for (table,kind) in [("ink_recovery_raster_refs","raster"),("ink_recovery_vector_refs","vector")]{
  let mut st=c.prepare(&format!("SELECT asset_key,ref FROM {table} WHERE draft_key=?"))?;
  let mut q=st.query([key])?;while let Some(row)=q.next()?{
   let asset:String=row.get(0)?;let r:Value=serde_json::from_str(&row.get::<_,String>(1)?)?;
   ink_ref(&r)?;ensure!(r["kind"]==kind&&r["key"]==asset&&actual.insert(asset,r).is_none(),"DRAFT_INDEX: conflicting reference");
  }
 }
 Ok(actual)
}
fn recovery_validate_index(c:&Connection,f:&AtomicBool,verify_bytes:bool)->Result<()>{
 if ink_schema(c)?<4{return Ok(());}
 let mut st=c.prepare("SELECT key,value FROM meta WHERE key LIKE 'inkRecovery:%'")?;
 let mut q=st.query([])?;let mut total=0usize;
 while let Some(row)=q.next()?{
  cancel(f)?;let key:String=row.get(0)?;let e:Value=serde_json::from_str(&row.get::<_,String>(1)?)?;
  let id=key.strip_prefix("inkRecovery:").context("DRAFT_INDEX")?;
  let d=recovery_body(id,&e)?;
  ensure!(optional_meta(c,&format!("inkRecoveryInfo:{id}"))?==e["info"],"DRAFT_INDEX: info mismatch");
  let refs=if e["format"]=="refs-v1"{ink_refs(&d["inkDraft"]["record"])?}else{InkRefs::new()};
  ensure!(recovery_index_for(c,&key)?==refs,"DRAFT_INDEX: manifest mismatch");
  total+=refs.len();
  if verify_bytes{for r in refs.values(){cancel(f)?;ink_payload(c,r)?;}}
 }
 let indexed:i64=c.query_row("SELECT (SELECT count(*) FROM ink_recovery_raster_refs)+(SELECT count(*) FROM ink_recovery_vector_refs)",[],|r|r.get(0))?;
 ensure!(indexed==total as i64,"DRAFT_INDEX: orphan reference");
 Ok(())
}
fn recovery_store(c:&Connection,refs:&InkRefs,entries:&Value,known:&InkRefs,binary:Option<&mut BinaryInputs>,f:&AtomicBool)->Result<()>{
 let rows=entries.as_array().context("DRAFT_RESOURCE: entries")?;
 ensure!(rows.len()==refs.len(),"DRAFT_RESOURCE: missing or extra payload");
 let mut seen=std::collections::BTreeSet::new();
 let mut supplied=Vec::new();
 for e in rows{
  cancel(f)?;let r=&e["ref"];let key=s(r,"key")?;
  ensure!(refs.get(key)==Some(r)&&seen.insert(key),"DRAFT_RESOURCE: conflicting payload");
  // A ref-only vector is allowed only from the last ACK of this draft.
  // Raster binary refs may also have a freshly verified staging token or
  // a verified reference in the existing immutable history.
  if e.get("data").is_none()&&(binary.is_none()||r["kind"]=="vector"){
   ensure!(known.get(key)==Some(r),"DRAFT_RESOURCE: unacknowledged reference");
   // FK insertion subsequently checks the resource still exists.
   continue;
  }
  supplied.push(e.clone());
 }
 let supplied_refs:InkRefs=supplied.iter().map(|e|(e["ref"]["key"].as_str().unwrap().to_owned(),e["ref"].clone())).collect();
 if let Some(inputs)=binary{ink_store_binary(c,&supplied_refs,&json!(supplied),inputs,f)?;}
 else{let verified=ink_verify_entries(&supplied_refs,&json!(supplied))?;ink_store_entries(c,&verified)?;}
 Ok(())
}
fn ink_store_request(c:&Connection,a:&Value,p:&Value,binary:Option<&mut BinaryInputs>,f:&AtomicBool)->Result<()>{
 let refs=ink_refs(a)?;
 if let Some(inputs)=binary{
  ink_upgrade(c,n(a,"version")?)?;
  ink_store_binary(c,&refs,&p["resources"],inputs,f)?;
 }else{
  let entries=ink_verify_entries(&refs,&p["resources"])?;
  ink_upgrade(c,n(a,"version")?)?;ink_store_entries(c,&entries)?;
 }
 Ok(())
}
// Called inside the same immediate transaction as task creation/update.
fn attach_draft(c:&Connection,row:&mut Value,p:&Value,binary:Option<&mut BinaryInputs>,f:&AtomicBool)->Result<()>{
 if p.is_null(){return Ok(());}
 let canonical=s(p,"canonical")?;let hash=s(p,"sha256")?;
 ensure!(sha(canonical.as_bytes())==hash,"INK_CHECKSUM: SHA-256");
 let mut a:Value=serde_json::from_str(canonical)?;a["sha256"]=json!(hash);
 let g=s(&a,"generation")?;let rev=n(&a,"revision")?;
 ensure!(matches!(a["version"].as_i64(),Some(2|3))&&a["kind"]=="quantum-ink-attachment"&&!g.is_empty()&&g.len()<=100,"INK_FORMAT: attachment");
 let bank=optional_meta(c,"inkBank")?;
 let previous:Option<String>=c.query_row("SELECT json_extract(value,'$.sha256') FROM meta WHERE key=?1",[ink_key(g,rev.checked_sub(1).context("invalid revision")?)],|r|r.get(0)).optional()?;
 ensure!(row["id"]==a["taskId"]&&row["createdAt"]==a["born"]&&(bank.is_null()||bank==a["bankId"])&&
  (row["inkGeneration"].is_null()||row["inkGeneration"]==g)&&rev==row["inkRevision"].as_i64().unwrap_or(0)+1&&previous.as_deref()==p["previousHash"].as_str(),"REVISION_CONFLICT: Откройте рукопись заново");
 ink_store_request(c,&a,p,binary,f)?;
 c.execute("INSERT INTO meta(key,value) VALUES(?1,?2)",params![ink_key(g,rev),a.to_string()])?;
 if a["version"]==3{ink_index(c,&a)?;}
 if bank.is_null(){set(c,"inkBank",&a["bankId"])?;}
 row["inkGeneration"]=json!(g);row["inkRevision"]=json!(rev);Ok(())
}
fn alloc(r:&mut Value,n:i64,rev:i64,created:&str,now:&str){r["bankNumber"]=json!(n);r["revision"]=json!(rev);r["createdAt"]=json!(created);r["updatedAt"]=json!(now);}
fn backup(c:&Connection,path:&Path,protect:bool)->Result<PathBuf>{
 let dir=path.parent().context("data path")?.join("snapshots");fs::create_dir_all(&dir)?;
 let dest=dir.join(format!("{}-{}.sqlite3",if protect{"protect"}else{"bank"},uuid::Uuid::new_v4()));
 let pending=tempfile::Builder::new().prefix(".snapshot-").suffix(".partial").tempfile_in(&dir)?.into_temp_path();
 let result=(||->Result<()>{c.execute("VACUUM INTO ?1",[pending.to_str().context("backup path")?])?;let check=Connection::open_with_flags(&pending,OpenFlags::SQLITE_OPEN_READ_ONLY)?;let integrity:String=check.query_row("PRAGMA quick_check",[],|r|r.get(0))?;ensure!(integrity=="ok","BACKUP_INVALID: native snapshot");drop(check);fs::OpenOptions::new().write(true).open(&pending)?.sync_all()?;Ok(())})();
 result?;pending.persist_noclobber(&dest)?;
 // Never prune a recovery snapshot from another process. Explicit offline retention only.
 Ok(dest)
}
#[cfg(feature="storage-scale-experiment")]
pub(crate) fn run_archive_selected(path:&Path,op:&str,p:&Value,f:&AtomicBool,selected:Option<&Path>,progress:impl Fn(&str,u64,Option<u64>)+'static)->Result<Value>{
 cancel(f)?;ensure!(p.is_object(),"INVALID_REQUEST: payload");
 archive::with_progress(progress,||{let mut conn=open(path,false)?;archive::command_selected(&mut conn,path,op,p,f,selected)})
}
pub fn run(path:&Path,op:&str,p:&Value,f:&AtomicBool)->Result<Value>{run_with_binary(path,op,p,f,None)}
pub(crate) fn run_with_binary(path:&Path,op:&str,p:&Value,f:&AtomicBool,mut binary:Option<&mut BinaryInputs>)->Result<Value>{
 cancel(f)?;ensure!(p.is_object(),"INVALID_REQUEST: payload");
 let mut conn=open(path,op=="open")?;
 #[cfg(feature="storage-scale-experiment")]
 if matches!(op,"zip_export"|"zip_verify"|"zip_restore"|"zip_protect_list"|"zip_protect_export"|"zip_protect_draft"){return archive::command(&mut conn,path,op,p,f);}
 if op=="open"{return Ok(json!({"storage":"SQLite","schema":ink_schema(&conn)?,"compactRecovery":ink_schema(&conn)?==4,"indexedInkCatalogue":catalogue_enabled(&conn)?,"archiveEpoch":optional_meta(&conn,"archiveEpoch")?}));}
 // Only the guarded test command in main.rs may invoke this on a desktop.
 if op=="migrate_v4"{
  if ink_schema(&conn)?==4{ensure!(catalogue_enabled(&conn)?,"EXPERIMENTAL_SCHEMA: intermediate v4; use a new synthetic database");return Ok(json!({"schema":4,"changed":false}));}
  let protective=backup(&conn,path,true)?;
  // FK enforcement is connection-local. Disable only for the transactional table rebuild;
  // foreign_key_check below verifies every preserved reference before commit.
  conn.pragma_update(None,"foreign_keys",false)?;
  let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
  ink_upgrade(&tx,4)?;
  recovery_validate_index(&tx,f,false)?;
  #[cfg(feature="storage-scale-experiment")]
  archive::catalogue_build(&tx,f,false)?;
  ensure!(tx.query_row("PRAGMA quick_check",[],|r|r.get::<_,String>(0))?=="ok","MIGRATION_CHECK");
  ensure!(tx.query_row("SELECT count(*) FROM pragma_foreign_key_check",[],|r|r.get::<_,i64>(0))?==0,"MIGRATION_FK");
  cancel(f)?;
  #[cfg(test)]bank_crash_barrier(path,op,"before-commit");
  tx.commit()?;
  conn.pragma_update(None,"foreign_keys",true)?;
  #[cfg(test)]bank_crash_barrier(path,op,"after-commit");
  return Ok(json!({"schema":4,"changed":true,"protectiveSnapshot":protective}));
 }
 if op=="native_backup"{return Ok(json!({"path":backup(&conn,path,false)?}));}
 let protective=if op=="restore"&&p["mode"]=="replace"{ensure!(gen(&conn)?==n(p,"generation")?,"RESTORE_CONFLICT: Банк изменился");Some(backup(&conn,path,true)?)}else{None};
 let writable=matches!(op,"create"|"update"|"delete"|"import"|"ink_save"|"restore"|"year_update"|"class_update"|"save_organization"|"ink_recovery_write"|"ink_recovery_write_compact"|"ink_recovery_discard"|"ink_catalogue_publish"|"ink_catalogue_publish_batch")||(op=="diagnostics"&&p["clean"]==true);
 let tx=conn.transaction_with_behavior(if writable{TransactionBehavior::Immediate}else{TransactionBehavior::Deferred})?;let c=&*tx;
 if p.get("archiveEpoch").is_some(){ensure!(p["archiveEpoch"]==optional_meta(c,"archiveEpoch")?,"RESTORE_CONFLICT: reopen bank after restore");}
 let result=match op{
  "state"=>json!({"generation":gen(c)?,"count":count(c)?,"hasInk":!optional_meta(c,"inkBank")?.is_null()}),
  "statistics"=>{let pages:i64=c.pragma_query_value(None,"page_count",|r|r.get(0))?;let free:i64=c.pragma_query_value(None,"freelist_count",|r|r.get(0))?;let page_size:i64=c.pragma_query_value(None,"page_size",|r|r.get(0))?;let bytes=fs::metadata(path)?.len()+fs::metadata(format!("{}-wal",path.display())).map(|m|m.len()).unwrap_or(0);json!({"count":count(c)?,"storage":"SQLite","path":path,"estimatedBytes":bytes,"usedPageBytes":(pages-free)*page_size,"freePageBytes":free*page_size,"migration":"none","assetMigrationError":null,"lastBackupAt":null})},
  "coverage"=>json!(rows(c,"SELECT json_object('subject',body->>'$.subject','grade',body->>'$.grade','exam',body->>'$.exam','topic',body->>'$.topic','subtopic',body->>'$.subtopic','difficulty',body->>'$.difficulty','illustrated',coalesce(body->>'$.task.figure','none')!='none' OR coalesce(json_array_length(body,'$.task.illustrations'),0)>0,'solution',length(trim(coalesce(body->>'$.task.comment','')))>0 OR EXISTS(SELECT 1 FROM json_each(body,'$.task.illustrations') WHERE value->>'$.part'='solution'),'criteria',length(trim(coalesce(body->>'$.task.criteria','')))>0 OR EXISTS(SELECT 1 FROM json_each(body,'$.task.illustrations') WHERE value->>'$.part'='criteria'),'olympiad',coalesce(body->>'$.task.olympiad',0)) FROM tasks",&[],false,f)?),
  "organization"=>organization(c)?,
  "save_organization"=>{let mut old=organization(c)?;if old.is_null(){old=json!({"favorites":[],"recent":[],"collections":[]});}ensure!(old==p["before"],"REVISION_CONFLICT: Подборки изменились");let previous=organization_ids(&old)?;
   let mut exists=c.prepare("SELECT EXISTS(SELECT 1 FROM tasks WHERE id=?)")?;
   for id in organization_ids(&p["value"])?.difference(&previous){ensure!(exists.query_row([*id],|r|r.get::<_,bool>(0))?,"Задание уже удалено. Обновите список.");}
   set(c,"organization",&p["value"])?;p["value"].clone()},
  "number_target"=>{let number=n(p,"number")?;ensure!((1..=999_999_999).contains(&number),"INVALID_BANK_NUMBER");json!(c.query_row("SELECT id FROM tasks WHERE number=?",[number],|r|r.get::<_,String>(0)).optional()?)},
  "summaries"=>{let ids=p["ids"].as_array().context("INVALID_REQUEST: ids")?;ensure!(ids.len()<=80,"LIMIT: ids");let mut out=Vec::new();for id in ids{if let Some(row)=get(c,id.as_str().context("INVALID_REQUEST: id")?,false)?{out.push(row);}}json!(out)},
  "snapshot"=>snapshot(c,f)?,
  "metadata"=>{ensure!(count(c)?<=500,"LIMIT: metadata");json!(rows(c,"SELECT body FROM tasks ORDER BY number",&[],false,f)?)},
  "get"=>get(c,s(p,"id")?,true)?.unwrap_or(Value::Null),
  "facets"=>{let mut result=serde_json::Map::new();for k in p["fields"].as_array().context("INVALID_REQUEST: fields")?{let k=k.as_str().context("INVALID_REQUEST: field")?;if k=="tags"{
    let mut st=c.prepare("SELECT DISTINCT j.value FROM tasks,json_each(body,'$.task.tags') j ORDER BY j.value")?;
    let names=st.query_map([],|r|r.get::<_,String>(0))?.collect::<rusqlite::Result<Vec<_>>>()?;
    let mut seen=std::collections::HashSet::new();result.insert(k.into(),json!(names.into_iter().filter(|v|seen.insert(tag_key(v))).collect::<Vec<_>>()));continue;
   }if k=="examYear"{let mut st=c.prepare("SELECT DISTINCT value FROM tasks,json_each(tasks.body,'$.examYears') ORDER BY value")?;let vals=st.query_map([],|r|r.get::<_,i64>(0))?.collect::<rusqlite::Result<Vec<_>>>()?;result.insert(k.into(),json!(vals.iter().map(|v|v.to_string()).collect::<Vec<_>>()));continue;}if !FILTERS.contains(&k){continue;}let sql=format!("SELECT DISTINCT json_extract(body,'$.{}') AS val FROM tasks WHERE val IS NOT NULL AND val!='' ORDER BY val",k);let mut st=c.prepare(&sql)?;let vals=st.query_map([],|r|r.get::<_,String>(0))?.collect::<rusqlite::Result<Vec<_>>>()?;result.insert(k.into(),json!(vals));}Value::Object(result)},
  "list"=>{
   let (from,cond,mut args,order)=catalogue_filter(c,p["filters"].as_object().context("INVALID_REQUEST: filters")?)?;
   let total:i64=c.query_row(&format!("SELECT count(*) FROM {from} WHERE {cond}"),params_from_iter(args.iter()),|r|r.get(0))?;
   let offset=n(p,"offset")?.clamp(0,if ink_schema(c)?==4{999_999_999}else{100_000});let limit=n(p,"limit")?.clamp(1,80);args.push(limit.into());args.push(offset.into());
   let direction=if p["descending"]==true{"DESC"}else{"ASC"};
   let items=rows(c,&format!("SELECT body FROM {from} WHERE {cond} ORDER BY {order} {direction} LIMIT ? OFFSET ?"),&args,p["includeImages"]!=false,f)?;
   json!({"total":total,"offset":offset,"limit":limit,"hasMore":offset+(items.len() as i64)<total,"items":items})
  },
  "year_targets"=>{
   let (from,cond,args,order)=catalogue_filter(c,p["filters"].as_object().context("INVALID_REQUEST: filters")?)?;
   let mut st=c.prepare(&format!("SELECT tasks.id,tasks.revision,json_extract(body,'$.exam'),json_extract(body,'$.inkGeneration') FROM {from} WHERE {cond} ORDER BY {order}"))?;
   let items=st.query_map(params_from_iter(args.iter()),|r|Ok(json!({"id":r.get::<_,String>(0)?,"revision":r.get::<_,i64>(1)?,"exam":r.get::<_,String>(2)?,"inkGeneration":r.get::<_,Option<String>>(3)?})))?.collect::<rusqlite::Result<Vec<_>>>()?;
   json!(items)
  },
  "class_update"=>{
   let targets=p["targets"].as_array().context("INVALID_REQUEST: targets")?;ensure!(targets.len()<=20000,"LIMIT: targets");
   let now=s(p,"now")?;let mode=s(p,"mode")?;let mut seen=std::collections::HashSet::new();let mut changed=0;
   for target in targets{
    cancel(f)?;let id=s(target,"id")?;ensure!(seen.insert(id),"INVALID_REQUEST: duplicate target");
    let mut r=get(c,id,false)?.context("REVISION_CONFLICT: Запись удалена")?;
    let revision=n(&r,"revision")?;ensure!(revision==n(target,"revision")?,"REVISION_CONFLICT: Запись изменена");
    let before=r.clone();let values=&p["values"];
    match mode{
     "grades"=>{let mut grades=Vec::new();for v in values.as_array().context("INVALID_GRADES")?{
      grades.push(v.as_u64().filter(|n|(1..=11).contains(n)).context("INVALID_GRADES")?);}
      grades.sort_unstable();grades.dedup();let grade=grades.iter().map(u64::to_string).collect::<Vec<_>>().join(",");
      r["grade"]=json!(grade);r["task"]["grade"]=json!(grade);}
     "olympiad"=>r["task"]["olympiad"]=json!(true),
     "add"|"remove"=>{let requested=clean_tags(values)?;ensure!(!requested.is_empty(),"INVALID_TAGS: пустой список");
      let mut old=r["task"]["tags"].as_array().cloned().unwrap_or_default();
      if mode=="add"{old.extend(requested.into_iter().map(Value::String));old=clean_tags(&json!(old))?.into_iter().map(Value::String).collect();}
      else{let keys=requested.iter().map(|v|tag_key(v)).collect::<std::collections::HashSet<_>>();old.retain(|v|!keys.contains(&tag_key(v.as_str().unwrap_or_default())));}
      if old.is_empty(){r["task"].as_object_mut().context("INVALID_RECORD: task")?.remove("tags");}else{r["task"]["tags"]=json!(old);}}
     _=>bail!("INVALID_REQUEST: операция классификации"),
    }
    if before==r{continue;}let rev=revision.checked_add(1).context("revision overflow")?;r["revision"]=json!(rev);r["updatedAt"]=json!(now);
    c.execute("UPDATE tasks SET body=?,revision=?,updated_at=?,search_text=?,signature=? WHERE id=?",params![r.to_string(),rev,now,search_text(&r,n(&r,"bankNumber")?)?,signature(&r,&asset_identity(c,id)?),id])?;changed+=1;
   }
   json!({"changed":changed})
  },
  "year_update"=>{
   let targets=p["targets"].as_array().context("INVALID_REQUEST: targets")?;ensure!(targets.len()<=20000,"LIMIT: targets");
   ensure!(p.get("years").is_some(),"INVALID_EXAM_YEARS: Массив годов");let years=exam_years(p.get("years"))?;let mode=s(p,"mode")?;ensure!(matches!(mode,"add"|"remove"|"replace"),"INVALID_REQUEST: mode");
   let now=s(p,"now")?;let mut seen=std::collections::HashSet::new();let mut changed=0;
   for target in targets{
    cancel(f)?;let id=s(target,"id")?;ensure!(seen.insert(id),"INVALID_REQUEST: duplicate target");
    let mut r=get(c,id,false)?.context("REVISION_CONFLICT: Запись удалена")?;
    let rev=n(&r,"revision")?;ensure!(rev==n(target,"revision")?,"REVISION_CONFLICT: Запись изменена");
    let old=record_years(&r)?;let mut next=match mode{"add"=>{let mut all=old.clone();all.extend(&years);all},"remove"=>old.iter().copied().filter(|y|!years.contains(y)).collect(),_=>years.clone()};
    next.sort_unstable();next.dedup();if next==old{continue;}
    r["examYears"]=json!(next);record_years(&r)?;let rev=rev.checked_add(1).context("revision overflow")?;
    r["revision"]=json!(rev);r["updatedAt"]=json!(now);
    c.execute("UPDATE tasks SET revision=?2,updated_at=?3,body=?4 WHERE id=?1",params![id,rev,now,r.to_string()])?;changed+=1;
   }
   json!({"changed":changed})
  },
  "ink_catalogue_unknown"=>{
   ensure!(catalogue_enabled(c)?,"CATALOGUE: v4 required");
   let mut st=c.prepare("SELECT task_id FROM ink_catalogue WHERE state='unknown' ORDER BY number LIMIT 64")?;
   let ids=st.query_map([],|r|r.get::<_,String>(0))?.collect::<rusqlite::Result<Vec<_>>>()?;json!(ids)
  },
  "ink_catalogue_probe"=>{
   ensure!(catalogue_enabled(c)?,"CATALOGUE: v4 required");
   let ids=p["ids"].as_array().context("INVALID_REQUEST: ids")?;ensure!(ids.len()<=64,"LIMIT: catalogue probe");
   let stamp=gen(c)?;let bank=optional_meta(c,"inkBank")?;let mut out=Vec::new();let mut bytes=0usize;
   for value in ids{cancel(f)?;let id=value.as_str().context("INVALID_REQUEST: id")?;
    let state:Option<String>=c.query_row("SELECT state FROM ink_catalogue WHERE task_id=?",[id],|r|r.get(0)).optional()?;
    match state.as_deref(){
     None=>{ensure!(get(c,id,false)?.is_none(),"CATALOGUE_CONFLICT: projection missing");out.push(json!({"id":id,"state":"missing"}));},
     Some("unknown")=>{
      let mut entry=get(c,id,false)?.context("CATALOGUE_CONFLICT: task missing")?;
      let pin=if let Some(g)=entry["inkGeneration"].as_str(){optional_meta(c,&ink_key(g,n(&entry,"inkRevision")?))?}else{Value::Null};
      if pin["ink"]["pages"].as_array().is_some_and(|pages|pages.iter().any(|p|p["strokes"].as_array().is_some_and(|s|!s.is_empty()))){entry=hydrate(c,entry)?;}
      let item=json!({"id":id,"entry":entry,"pin":pin,"bankId":bank,"stamp":stamp});let size=item.to_string().len();if !out.is_empty()&&bytes.saturating_add(size)>8*1024*1024{break;}bytes=bytes.saturating_add(size);out.push(item);
     },
     Some(state)=>out.push(json!({"id":id,"state":state}))
    }
   }json!(out)
  },
  "ink_catalogue_publish_batch"=>{
   ensure!(catalogue_enabled(c)?,"CATALOGUE: v4 required");
   let entries=p["entries"].as_array().context("INVALID_REQUEST: entries")?;ensure!(entries.len()<=64,"LIMIT: catalogue publish");
   let stamp=gen(c)?;let mut out=serde_json::Map::new();
   for proof in entries{cancel(f)?;let id=s(proof,"id")?;let row=get(c,id,false)?;
    let state=if stamp!=n(proof,"stamp")?||row.as_ref().is_none_or(|r|r["revision"]!=proof["revision"]||r["createdAt"]!=proof["born"]||r["inkGeneration"]!=proof["inkGeneration"]||r["inkRevision"]!=proof["inkRevision"]){ "unknown".to_owned() }
    else{catalogue_resolve(c,&row.unwrap(),proof["conditionHash"].as_str(),proof["attachmentHash"].as_str())?};
    out.insert(id.to_owned(),json!(state));
   }
   json!(out)
  },
  "ink_catalogue_publish"=>{
   ensure!(catalogue_enabled(c)?,"CATALOGUE: v4 required");
   let row=get(c,s(p,"id")?,false)?;
   if gen(c)?!=n(p,"stamp")?||row.as_ref().is_none_or(|r|r["revision"]!=p["revision"]||r["createdAt"]!=p["born"]||r["inkGeneration"]!=p["inkGeneration"]||r["inkRevision"]!=p["inkRevision"]){json!("unknown")}
   else{json!(catalogue_resolve(c,&row.unwrap(),p["conditionHash"].as_str(),p["attachmentHash"].as_str())?)}
  },
  "ink_readiness"=>{
   let ids=p["ids"].as_array().context("INVALID_REQUEST: ids")?;ensure!(ids.len()<=8,"LIMIT: readiness");let mut out=Vec::new();
   for value in ids{let id=value.as_str().context("INVALID_REQUEST: id")?;let mut entry=get(c,id,false)?.unwrap_or(Value::Null);let mut ink=Value::Null;
    if let Some(g)=entry["inkGeneration"].as_str(){
     let a=optional_meta(c,&ink_key(g,n(&entry,"inkRevision")?))?;
     if !a.is_null(){let has=a["ink"]["pages"].as_array().is_some_and(|pages|pages.iter().any(|page|page["strokes"].as_array().is_some_and(|s|!s.is_empty())));
      ink=json!({"taskId":a["taskId"],"born":a["born"],"generation":a["generation"],"revision":a["revision"],"sourceHash":a["sourceHash"],"ink":{"pages":[{"strokes":if has{json!([1])}else{json!([])}}]}});
      if has{entry=hydrate(c,entry)?;}
     }
    }
    out.push(json!({"id":id,"entry":entry,"ink":ink}));
   }json!(out)
  },
  "ink_recovery_list"=>{
   let mut st=c.prepare("SELECT value FROM meta WHERE key LIKE 'inkRecoveryInfo:%' ORDER BY key")?;
   let rows=st.query_map([],|r|r.get::<_,String>(0))?.collect::<rusqlite::Result<Vec<_>>>()?;
   json!(rows.iter().map(|raw|serde_json::from_str::<Value>(raw)).collect::<serde_json::Result<Vec<_>>>()?)
  },
  "ink_recovery_read"|"ink_recovery_read_parts"|"ink_recovery_write"|"ink_recovery_write_compact"|"ink_recovery_discard"=>{
   let id=s(p,"id")?;ensure!(!id.trim().is_empty()&&id.encode_utf16().count()<=80,"INVALID_REQUEST: draft id");
   let key=format!("inkRecovery:{id}");let info_key=format!("inkRecoveryInfo:{id}");let old=optional_meta(c,&key)?;
   let compact=ink_schema(c)?>=4;
   if op=="ink_recovery_read"||op=="ink_recovery_read_parts"{
    if old.is_null(){Value::Null}
    else if old["format"]=="refs-v1"{
     ensure!(compact&&op=="ink_recovery_read_parts","DRAFT_FORMAT: compact reader required");
     let d=recovery_body(id,&old)?;let refs=ink_refs(&d["inkDraft"]["record"])?;
     ensure!(recovery_index_for(c,&key)?==refs&&optional_meta(c,&info_key)?==old["info"],"DRAFT_INDEX: manifest mismatch");
     let resources=refs.values().map(|r|if binary.is_some()&&r["kind"]=="raster"{Ok(json!({"ref":r}))}else{ink_payload(c,r)}).collect::<Result<Vec<_>>>()?;
     json!({"envelope":old,"resources":resources})
    }else if op=="ink_recovery_read_parts"{json!({"envelope":old})}else{old}
   }else{
    ensure!(old["token"]==p["expected"],"DRAFT_CONFLICT: Черновик изменён в другом окне");
    let known=if compact{
     let refs=if old["format"]=="refs-v1"{let d=recovery_body(id,&old)?;ink_refs(&d["inkDraft"]["record"])?}else{InkRefs::new()};
     ensure!(recovery_index_for(c,&key)?==refs,"DRAFT_INDEX: manifest mismatch");refs
    }else{InkRefs::new()};
    if op=="ink_recovery_discard"{c.execute("DELETE FROM meta WHERE key IN (?1,?2)",params![key,info_key])?;json!(true)}
    else{
     let e=&p["envelope"];let d=recovery_body(id,e)?;let refs=ink_refs(&d["inkDraft"]["record"])?;
     if op=="ink_recovery_write_compact"{
      ensure!(compact&&e["format"]=="refs-v1","DRAFT_FORMAT: migration required");
      recovery_store(c,&refs,&p["resources"],&known,binary.as_deref_mut(),f)?;
      set(c,&key,e)?;
      c.execute("DELETE FROM ink_recovery_raster_refs WHERE draft_key=?",[&key])?;
      c.execute("DELETE FROM ink_recovery_vector_refs WHERE draft_key=?",[&key])?;
      recovery_index(c,&key,&refs)?;
     }else{
      ensure!(e.get("format").is_none(),"DRAFT_FORMAT: inline required");
      ink_verify_entries(&refs,&d["inkDraft"]["resources"])?;
      if compact{
       c.execute("DELETE FROM ink_recovery_raster_refs WHERE draft_key=?",[&key])?;
       c.execute("DELETE FROM ink_recovery_vector_refs WHERE draft_key=?",[&key])?;
      }
      set(c,&key,e)?;
     }
     set(c,&info_key,&e["info"])?;json!(s(e,"token")?)
    }
   }
  },
  "ink_identity"=>optional_meta(c,"inkBank")?,
  "ink_read"|"ink_read_refs"=>{
   ensure!(op!="ink_read_refs"||binary.is_some(),"INVALID_REQUEST: binary route required");
   let entry=get(c,s(p,"id")?,true)?.context("NOT_FOUND: Задание удалено")?;
   let ink=if let Some(g)=entry["inkGeneration"].as_str(){meta(c,&ink_key(g,n(&entry,"inkRevision")?))?}else{Value::Null};
   let refs=ink_refs(&ink)?;let resources:Vec<Value>=refs.values().map(|r|if op=="ink_read_refs"&&r["kind"]=="raster"{Ok(json!({"ref":r}))}else{ink_payload(c,r)}).collect::<Result<_>>()?;
   json!({"entry":entry,"bank":optional_meta(c,"inkBank")?,"ink":ink,"resources":resources})
  },
  "ink_save"=>{
   let canonical=s(p,"canonical")?;let hash=s(p,"sha256")?;
   ensure!(sha(canonical.as_bytes())==hash,"INK_CHECKSUM: SHA-256");
   let mut attachment:Value=serde_json::from_str(canonical)?;attachment["sha256"]=json!(hash);
   let a=&attachment;let id=s(a,"taskId")?;let g=s(a,"generation")?;let rev=n(a,"revision")?;
   let mut row=get(c,id,false)?.context("NOT_FOUND: Задание удалено")?;
   let bank=optional_meta(c,"inkBank")?;
   ensure!(matches!(a["version"].as_i64(),Some(2|3))&&a["kind"]=="quantum-ink-attachment"&&s(a,"sha256")?.len()==64&&!g.is_empty()&&g.len()<=100,"INK_FORMAT: Вложение повреждено");
   let previous_hash:Option<String>=c.query_row("SELECT json_extract(value,'$.sha256') FROM meta WHERE key=?1",[ink_key(g,rev.checked_sub(1).context("invalid revision")?)],|r|r.get(0)).optional()?;
   ensure!(previous_hash.as_deref()==p["previousHash"].as_str()&&row["revision"]==p["revision"]&&row["createdAt"]==a["born"]&&
      (bank.is_null()||bank==a["bankId"])&&(row["inkGeneration"].is_null()||row["inkGeneration"]==g)&&
      rev==row["inkRevision"].as_i64().unwrap_or(0)+1,"REVISION_CONFLICT: Откройте рукопись заново");
   ink_store_request(c,a,p,binary.as_deref_mut(),f)?;
   c.execute("INSERT INTO meta(key,value) VALUES(?1,?2)",params![ink_key(g,rev),a.to_string()])?;
   if a["version"]==3{ink_index(c,a)?;}
   if bank.is_null(){set(c,"inkBank",&a["bankId"])?;}
   let next_rev=n(&row,"revision")?.checked_add(1).context("revision overflow")?;
   row["inkGeneration"]=json!(g);row["inkRevision"]=json!(rev);row["revision"]=json!(next_rev);row["updatedAt"]=p["now"].clone();
   c.execute("UPDATE tasks SET body=?,revision=?,updated_at=? WHERE id=?",params![row.to_string(),next_rev,s(p,"now")?,id])?;
   json!(next_rev)
  },
  "create"|"update"=>{
   let (mut r,a)=pack(c,p["record"].clone())?;let id=s(&r,"id")?.to_owned();let now=s(p,"now")?;
   if op=="create"{ensure!(get(c,&id,false)?.is_none(),"DUPLICATE_ID: existing");let seq=next(c)?.checked_add(1).context("BANK_NUMBERS_EXHAUSTED: overflow")?;ensure!(seq<=bank_number_limit(c)?,"BANK_NUMBERS_EXHAUSTED: limit");let born=if p["inkDraft"].is_null(){now.to_owned()}else{let a:Value=serde_json::from_str(s(&p["inkDraft"],"canonical")?)?;s(&a,"born")?.to_owned()};alloc(&mut r,seq,1,&born,now);set(c,"sequence",&json!(seq))?;}
   else{let old=get(c,&id,false)?.context("NOT_FOUND: Запись удалена")?;ensure!(n(p,"revision")?==n(&old,"revision")?,"REVISION_CONFLICT: Задание изменено");if old["exam"]==r["exam"]&&r.get("examYears").is_none(){if let Some(years)=old.get("examYears"){r["examYears"]=years.clone();}}
   if !old["inkGeneration"].is_null(){r["inkGeneration"]=old["inkGeneration"].clone();r["inkRevision"]=old["inkRevision"].clone();}
   ensure!(old["exam"]==r["exam"]||record_years(&old)?.is_empty()||p["confirmExamReset"]==true,"EXAM_RESET_REQUIRED: Подтвердите сброс годов");alloc(&mut r,n(&old,"bankNumber")?,n(&old,"revision")?.checked_add(1).context("revision overflow")?,s(&old,"createdAt")?,now);}
   attach_draft(c,&mut r,&p["inkDraft"],binary.as_deref_mut(),f)?;
   write(c,&r,a.as_ref(),op=="update")?;
   if catalogue_enabled(c)?&&!p["inkDraft"].is_null()&&p["inkDraft"]["conditionHash"].is_string(){catalogue_resolve(c,&r,p["inkDraft"]["conditionHash"].as_str(),p["inkDraft"]["sha256"].as_str())?;}
   hydrate(c,r)?
  },
  "delete"=>{let id=s(p,"id")?;let old=get(c,id,true)?.context("NOT_FOUND: Запись удалена")?;ensure!(p["revision"].is_null()||n(p,"revision")?==n(&old,"revision")?,"REVISION_CONFLICT: Запись изменена");c.execute("DELETE FROM tasks WHERE id=?1",[id])?;let mut org=organization(c)?;if !org.is_null(){for key in ["favorites","recent"]{if let Some(ids)=org[key].as_array_mut(){ids.retain(|v|v!=id);}}if let Some(groups)=org["collections"].as_array_mut(){for group in groups{if let Some(ids)=group["ids"].as_array_mut(){ids.retain(|v|v!=id);}}}set(c,"organization",&org)?;}old},
  "import"=>{
   let input=p["records"].as_array().context("INVALID_REQUEST: records")?;ensure!(input.len()<=20000,"LIMIT: import");
   let now=s(p,"now")?;let mut seq=next(c)?;let(mut imported,mut skipped,mut year_conflicts,mut classification_conflicts)=(0,0,0,0);
   for v in input{cancel(f)?;let(mut r,a)=pack(c,v.clone())?;let asset=json!(a.as_ref().map(|x|(&x.key,&x.suffix)));let sig=signature(&r,&asset);
    let found:Option<String>=c.query_row("SELECT body FROM tasks WHERE signature=?1 ORDER BY number LIMIT 1",[sig],|r|r.get(0)).optional()?;let found=match found{Some(body)=>Some(serde_json::from_str(&body)?),None=>{let old=matching_content(c,&r,&asset)?;if old.is_some(){classification_conflicts+=1;}old}};if let Some(old)=found{if record_years(&old)?!=record_years(&r)?{year_conflicts+=1;}skipped+=1;continue;}
    let requested=r["bankNumber"].as_i64().unwrap_or(0);ensure!(requested<=99_999,"LEGACY_NUMBER_LIMIT: QWBANK");seq=if requested>seq{requested}else{seq.checked_add(1).context("BANK_NUMBERS_EXHAUSTED: overflow")?};ensure!(seq<=bank_number_limit(c)?,"BANK_NUMBERS_EXHAUSTED: limit");
    let id=s(&r,"id")?.to_owned();if get(c,&id,false)?.is_some(){r["id"]=json!(format!("b{}",uuid::Uuid::new_v4()));}
    alloc(&mut r,seq,1,now,now);write(c,&r,a.as_ref(),false)?;imported+=1;
   }
   set(c,"sequence",&json!(seq))?;let mut result=json!({"imported":imported,"skipped":skipped});if year_conflicts>0{result["yearConflicts"]=json!(year_conflicts);}if classification_conflicts>0{result["classificationConflicts"]=json!(classification_conflicts);}result
  },
  "restore"=>{
   ensure!(gen(c)?==n(p,"generation")?,"RESTORE_CONFLICT: Банк изменился");
   let mode=s(p,"mode")?;ensure!(mode=="replace"||mode=="empty"&&count(c)?==0&&optional_meta(c,"inkBank")?.is_null(),"RESTORE_MODE: mode");
   let canonical=s(p,"canonical")?;ensure!(canonical.len()<=260_000_000&&sha(canonical.as_bytes())==s(p,"sha256")?,"BACKUP_CHECKSUM: SHA-256");
   let body:Value=serde_json::from_str(canonical)?;ensure!(body["format"]=="quantum-work-bank-backup"&&body["version"]==3&&matches!(body["schema"].as_i64(),Some(1|2|3|4)),"BACKUP_FORMAT: version");
   let input=body["records"].as_array().context("BACKUP_FORMAT: rows")?;ensure!(input.len()<=20000&&n(&body,"count")?==input.len() as i64,"BACKUP_COUNT: count");
   let seq=n(&body["meta"],"sequence")?;ensure!((0..=99999).contains(&seq),"BACKUP_SEQUENCE: sequence");
   let mut refs=InkRefs::new();
   let ink=&body["meta"]["ink"];
   if body["schema"]==4{for a in ink["versions"].as_array().context("INK_FORMAT: versions")?{for r in ink_refs(a)?.values(){ink_add_ref(&mut refs,r)?;}}}
   let entries=ink_verify_entries(&refs,&ink["resources"])?;
   if body["schema"]==4{ink_upgrade(c,3)?;}
   recovery_validate_index(c,f,true)?;
   let v4=ink_schema(c)?>=4;
   if ink_schema(c)?>=3{
    c.execute("DELETE FROM ink_raster_refs",[])?;c.execute("DELETE FROM ink_vector_refs",[])?;
    c.execute(if v4{"DELETE FROM ink_vectors WHERE NOT EXISTS(SELECT 1 FROM ink_recovery_vector_refs WHERE asset_key=ink_vectors.key)"}else{"DELETE FROM ink_vectors"},[])?;
   }
   c.execute("DELETE FROM tasks",[])?;
   c.execute(if v4{"DELETE FROM assets WHERE NOT EXISTS(SELECT 1 FROM ink_recovery_raster_refs WHERE asset_key=assets.key)"}else{"DELETE FROM assets"},[])?;
   ink_store_entries(c,&entries)?;
   for v in input{cancel(f)?;let(r,a)=pack(c,v.clone())?;ensure!(n(&r,"bankNumber")?<=seq,"BACKUP_SEQUENCE: number");write(c,&r,a.as_ref(),false)?;ensure!(get(c,s(&r,"id")?,true)?.as_ref()==Some(v),"RESTORE_VERIFY: row mismatch");}
   c.execute("DELETE FROM meta WHERE key='inkBank' OR key LIKE 'ink:%'",[])?;
   if body["schema"]==3||body["schema"]==4{
    let ink=&body["meta"]["ink"];set(c,"inkBank",&ink["bankId"])?;
    for a in ink["versions"].as_array().context("INK_FORMAT: versions")?{cancel(f)?;
     ensure!(body["schema"]==4||a["version"]==2,"INK_FORMAT: archive schema mismatch");
     c.execute("INSERT INTO meta(key,value) VALUES(?1,?2)",params![ink_key(s(a,"generation")?,n(a,"revision")?),a.to_string()])?;
     if a["version"]==3{ink_index(c,a)?;}
    }
    ink_upgrade(c,2)?;
   }
   for k in ["sequence","legacyMigration","legacyBackup","organization"]{set(c,k,&body["meta"][k])?;}
   recovery_validate_index(c,f,true)?;
   ensure!(count(c)?==input.len() as i64,"RESTORE_VERIFY: count");json!({"restored":input.len(),"sequence":seq,"verified":true,"protectiveSnapshot":protective})
  },
  "diagnostics"=>{
   let bad:i64=c.query_row("SELECT count(*) FROM pragma_foreign_key_check",[],|r|r.get(0))?;ensure!(bad==0,"ASSET_MISSING: invalid links");
   let versions=rows(c,"SELECT value FROM meta WHERE key LIKE 'ink:%' ORDER BY key",&[],false,f)?;
   let _resources=ink_archive_resources(c,&versions)?;
   if let Some(g)=p["generation"].as_i64(){ensure!(gen(c)?==g,"ASSET_CONFLICT: bank changed");}
   let v3=ink_schema(c)?>=3;let v4=ink_schema(c)?==4;
   recovery_validate_index(c,f,p["clean"]==true)?;
   let(mut num,mut bytes):(i64,i64)=c.query_row("SELECT count(*),coalesce(sum(size),0) FROM assets",[],|r|Ok((r.get(0)?,r.get(1)?)))?;
   let mut refs:i64=c.query_row("SELECT count(*) FROM task_assets",[],|r|r.get(0))?;
   if v3{
    let (n,b):(i64,i64)=c.query_row("SELECT count(*),coalesce(sum(length(CAST(data AS BLOB))),0) FROM ink_vectors",[],|r|Ok((r.get(0)?,r.get(1)?)))?;num+=n;bytes+=b;
    refs+=c.query_row("SELECT (SELECT count(*) FROM ink_raster_refs)+(SELECT count(*) FROM ink_vector_refs)",[],|r|r.get::<_,i64>(0))?;
   }
   if p["clean"]==true{let mut stmt=c.prepare("SELECT key,mime,sha256,size,bytes FROM assets")?;let mut q=stmt.query([])?;while let Some(row)=q.next()?{cancel(f)?;let key:String=row.get(0)?;let mime:String=row.get(1)?;let hash:String=row.get(2)?;let size:i64=row.get(3)?;let bytes:Vec<u8>=row.get(4)?;ensure!(key==format!("{}:{}",mime,hash)&&size==bytes.len() as i64&&sha(&bytes)==hash,"ASSET_CHECKSUM: cleanup blocked");}}
   if v4{refs+=c.query_row("SELECT (SELECT count(*) FROM ink_recovery_raster_refs)+(SELECT count(*) FROM ink_recovery_vector_refs)",[],|r|r.get::<_,i64>(0))?;}
   let extra=if v4{" AND NOT EXISTS(SELECT 1 FROM ink_raster_refs i WHERE i.asset_key=assets.key) AND NOT EXISTS(SELECT 1 FROM ink_recovery_raster_refs i WHERE i.asset_key=assets.key)"}else if v3{" AND NOT EXISTS(SELECT 1 FROM ink_raster_refs i WHERE i.asset_key=assets.key)"}else{""};
   let condition=format!("NOT EXISTS(SELECT 1 FROM task_assets WHERE asset_key=assets.key){extra}");
   let (mut orphans,mut orphan_bytes):(i64,i64)=c.query_row(&format!("SELECT count(*),coalesce(sum(size),0) FROM assets WHERE {condition}"),[],|r|Ok((r.get(0)?,r.get(1)?)))?;
   let mut deleted=0;
   if v3{
    let mut stmt=c.prepare("SELECT ref,data FROM ink_vectors")?;let mut q=stmt.query([])?;
    while let Some(row)=q.next()?{cancel(f)?;ink_vector_payload(&serde_json::from_str(&row.get::<_,String>(0)?)?,&row.get::<_,String>(1)?)?;}
    let condition=if v4{"NOT EXISTS(SELECT 1 FROM ink_vector_refs WHERE asset_key=ink_vectors.key) AND NOT EXISTS(SELECT 1 FROM ink_recovery_vector_refs WHERE asset_key=ink_vectors.key)"}else{"NOT EXISTS(SELECT 1 FROM ink_vector_refs WHERE asset_key=ink_vectors.key)"};
    let (n,b):(i64,i64)=c.query_row(&format!("SELECT count(*),coalesce(sum(length(CAST(data AS BLOB))),0) FROM ink_vectors WHERE {condition}"),[],|r|Ok((r.get(0)?,r.get(1)?)))?;orphans+=n;orphan_bytes+=b;
    if p["clean"]==true{deleted+=c.execute(&format!("DELETE FROM ink_vectors WHERE {condition}"),[])?;}
   }
   if p["clean"]==true{deleted+=c.execute(&format!("DELETE FROM assets WHERE {condition}"),[])?;}
   json!({"count":num,"bytes":bytes,"references":refs,"orphans":orphans,"orphanBytes":orphan_bytes,"deleted":deleted,"inline":0})
  },
  _=>bail!("INVALID_REQUEST: unknown operation")
 };
 if let Some(inputs)=binary{ensure!(inputs.is_empty(),"INK_RESOURCE: unused staged payload");}
 cancel(f)?;if writable&&!matches!(op,"ink_recovery_write"|"ink_recovery_write_compact"|"ink_recovery_discard"|"ink_catalogue_publish"|"ink_catalogue_publish_batch")&&(!matches!(op,"year_update"|"class_update")||result["changed"]!=0){set(c,"generation",&json!(gen(c)?.checked_add(1).context("generation overflow")?))?;}
 #[cfg(test)]bank_crash_barrier(path,op,"before-commit");
 tx.commit()?;
 #[cfg(test)]bank_crash_barrier(path,op,"after-commit");
 Ok(result)
}
#[cfg(test)]mod tests{
 use super::*;
 #[test]
 fn ink_equation_payload(){
  let check=|model:Value|{
   let data=json!({"kind":"equation","renderer":"qo-vector-v1","model":model,"viewBox":[0,0,124.5,32.7],"witness":"a".repeat(64)}).to_string();
   let r=json!({"renderer":"qo-vector-v1","width":124.5,"height":32.7,"sha256":sha(data.as_bytes()),"size":data.len()});
   ink_vector_payload(&r,&data)
  };
  check(json!({"version":1,"source":"\\frac{1}{2}","color":"#17395d"})).unwrap();
  assert!(check(json!({"version":1,"source":"x","color":"red"})).is_err());
  check(json!({"version":2,"source":"x","color":"#111111"})).unwrap();
  check(json!({"version":3,"source":"x","color":"#111111"})).unwrap();
  assert!(check(json!({"version":4,"source":"x","color":"#111111"})).is_err());
  assert!(check(json!([])).is_err());
 }
 fn record(id:&str)->Value{json!({"id":id,"bankNumber":0,"subject":"physics","grade":"8","exam":"general","year":"","part":"","slot":"","difficulty":"","type":"short","topic":"Механика","subtopic":"","origin":"original","task":{"id":id,"type":"short","figure":"none","image":"","prompt":"Скорость","answer":"2","comment":"решение","criteria":"1"}})}

 // Migration tests are real bank databases in tempdir, not the isolated
 // experimental storage schema. Pin historical hashes across v1/v2/v3.
 #[test]
 fn compact_v4_number_range()->Result<()>{
  let dir=tempfile::tempdir()?;let path=dir.path().join("bank.db");let flag=AtomicBool::new(false);
  let call=|op:&str,p:Value|run(&path,op,&p,&flag);
  call("open",json!({}))?;
  {let c=open(&path,false)?;set(&c,"sequence",&json!(99_998))?;}
  let create=|id:&str|call("create",json!({"record":record(id),"now":"2026-12-14"}));
  assert_eq!(create("old")?["bankNumber"],99_999);
  assert!(create("blocked").is_err());
  call("migrate_v4",json!({}))?;
  let first=create("new")?;assert_eq!(first["bankNumber"],100_000);
  call("delete",json!({"id":"new","revision":1}))?;
  assert_eq!(create("next")?["bankNumber"],100_001);
  assert_eq!(call("get",json!({"id":"old"}))?["bankNumber"],99_999);
  {let c=open(&path,false)?;set(&c,"sequence",&json!(999_999_998))?;}
  assert_eq!(create("last")?["bankNumber"],999_999_999);
  assert!(create("overflow").unwrap_err().to_string().contains("BANK_NUMBERS_EXHAUSTED"));
  let c=open(&path,false)?;
  assert_eq!(meta(&c,"sequence")?,json!(999_999_999));
  assert_eq!(c.query_row("SELECT count(*) FROM tasks",[],|r|r.get::<_,i64>(0))?,3);
  assert_eq!(c.query_row("SELECT count(*) FROM pragma_foreign_key_check",[],|r|r.get::<_,i64>(0))?,0);
  Ok(())
 }
 #[test]
 fn compact_v4_catalogue_transactions()->Result<()>{
  let dir=tempfile::tempdir()?;let path=dir.path().join("bank.db");let flag=AtomicBool::new(false);
  let call=|op:&str,p:Value|run(&path,op,&p,&flag);
  call("open",json!({}))?;
  call("create",json!({"record":record("pinned"),"now":"2026-12-14"}))?;
  call("create",json!({"record":record("empty"),"now":"2026-12-14"}))?;
  let source="a".repeat(64);
  let canonical=json!({"kind":"quantum-ink-attachment","version":2,"taskId":"pinned","bankId":"bank","born":"2026-12-14","generation":"g","revision":1,"sourceHash":source,"ink":{"version":1,"pages":[{"strokes":[{"tool":"pen"}]}]}}).to_string();
  let hash=sha(canonical.as_bytes());
  call("ink_save",json!({"canonical":canonical,"sha256":hash,"revision":1,"now":"2026-12-14"}))?;
  call("migrate_v4",json!({}))?;
  assert_eq!(call("open",json!({}))?["indexedInkCatalogue"],true);
  #[cfg(feature="storage-scale-experiment")]
  {assert_eq!(call("ink_catalogue_unknown",json!({}))?,json!([]));let c=open(&path,false)?;assert_eq!(c.query_row("SELECT state FROM ink_catalogue WHERE task_id='pinned'",[],|r|r.get::<_,String>(0))?,"review");c.execute("UPDATE ink_catalogue SET state='unknown' WHERE task_id='pinned'",[])?;}
  assert_eq!(call("ink_catalogue_unknown",json!({}))?,json!(["pinned"]));
  let probe=call("ink_catalogue_probe",json!({"ids":["pinned","empty"]}))?;
  assert_eq!(probe[1]["state"],"missing");
  let mut checked=json!({"id":"pinned","stamp":probe[0]["stamp"],"revision":probe[0]["entry"]["revision"],"born":probe[0]["entry"]["createdAt"],
    "inkGeneration":"g","inkRevision":1,"attachmentHash":hash,"conditionHash":source});
  assert_eq!(call("ink_catalogue_publish_batch",json!({"entries":[checked.clone()]}))?["pinned"],"ready");
  let list=|state:&str|call("list",json!({"filters":{"inkReady":state},"offset":0,"limit":30,"includeImages":false}));
  assert_eq!(list("ready")?["items"][0]["id"],"pinned");
  assert_eq!(list("missing")?["total"],1);
  let mut edited=record("pinned");edited["task"]["prompt"]=json!("Изменённое условие");
  let row=call("update",json!({"record":edited,"revision":2,"now":"2026-12-14"}))?;
  assert_eq!(row["revision"],3);
  assert_eq!(call("ink_catalogue_publish_batch",json!({"entries":[checked.clone()]}))?["pinned"],"unknown");
  assert!(list("ready").is_err());
  let probe=call("ink_catalogue_probe",json!({"ids":["pinned"]}))?;
  checked["stamp"]=probe[0]["stamp"].clone();checked["revision"]=json!(3);checked["conditionHash"]=json!("b".repeat(64));
  assert_eq!(call("ink_catalogue_publish",checked)?,"review");
  assert_eq!(list("ready")?["total"],0);assert_eq!(list("review")?["total"],1);
  call("delete",json!({"id":"pinned","revision":3}))?;
  assert_eq!(list("review")?["total"],0);
  let c=open(&path,false)?;assert_eq!(c.query_row("SELECT count(*) FROM ink_catalogue",[],|r|r.get::<_,i64>(0))?,1);
  assert_eq!(c.query_row("SELECT count(*) FROM pragma_foreign_key_check",[],|r|r.get::<_,i64>(0))?,0);
  Ok(())
 }
 #[test]
 fn compact_v4_prior_schemas()->Result<()>{
  for version in [1,2,3]{
   let dir=tempfile::tempdir()?;let path=dir.path().join("bank.db");let flag=AtomicBool::new(false);
   let call=|op:&str,p:Value|run(&path,op,&p,&flag);
   call("open",json!({}))?;
   call("create",json!({"record":record("prior"),"now":"2026-12-12"}))?;
   if version>=2{
    let canonical=json!({"kind":"quantum-ink-attachment","version":2,"taskId":"prior","bankId":"bank","born":"2026-12-12","generation":"g","revision":1,"ink":{"version":1,"pages":[{"strokes":[]}]}}).to_string();
    call("ink_save",json!({"canonical":canonical,"sha256":sha(canonical.as_bytes()),"revision":1,"now":"2026-12-12"}))?;
   }
   if version==3{
    let previous=call("ink_read",json!({"id":"prior"}))?["ink"]["sha256"].clone();
    let mut out=std::io::Cursor::new(Vec::new());
    image::DynamicImage::new_rgba8(8,4).write_to(&mut out,image::ImageFormat::Png)?;
    let bytes=out.into_inner();let hash=sha(&bytes);
    let r=json!({"kind":"raster","key":format!("image/png:{hash}"),"mime":"image/png","sha256":hash,"size":bytes.len(),"width":8,"height":4});
    let canonical=json!({"kind":"quantum-ink-attachment","version":3,"taskId":"prior","bankId":"bank","born":"2026-12-12","generation":"g","revision":2,"ink":{"version":3,"pages":[{"strokes":[{"tool":"image","resource":r}]}]}}).to_string();
    call("ink_save",json!({"canonical":canonical,"sha256":sha(canonical.as_bytes()),"previousHash":previous,"revision":2,"now":"2026-12-12","resources":[{"ref":r,"data":STANDARD.encode(bytes)}]}))?;
   }
   assert_eq!(call("open",json!({}))?["schema"],version);
   let before=call("snapshot",json!({}))?;
   let migrated=call("migrate_v4",json!({}))?;assert_eq!(migrated["schema"],4);
   let protect=PathBuf::from(migrated["protectiveSnapshot"].as_str().unwrap());
   assert!(protect.exists());assert_eq!(call("snapshot",json!({}))?,before);
   assert_eq!(run(&protect,"snapshot",&json!({}),&flag)?,before);
   assert_eq!(call("migrate_v4",json!({}))?["changed"],false);
   assert_eq!(call("diagnostics",json!({"clean":true}))?["deleted"],0);
  }
  Ok(())
 }
 fn compact_crash_request(token:&str,expected:Value)->Result<Value>{
  let mut out=std::io::Cursor::new(Vec::new());
  let mut image=image::RgbaImage::new(8,4);image.put_pixel(0,0,image::Rgba([if token=="first"{1}else{2},0,0,255]));
  image::DynamicImage::ImageRgba8(image).write_to(&mut out,image::ImageFormat::Png)?;
  let bytes=out.into_inner();let hash=sha(&bytes);
  let r=json!({"kind":"raster","key":format!("image/png:{hash}"),"mime":"image/png","sha256":hash,"size":bytes.len(),"width":8,"height":4});
  let d=json!({"version":1,"candidate":{"id":"crash","task":{"prompt":"Draft"}},"baseRevision":0,"baseHash":null,"baseBank":null,"updatedAt":"2026-12-13","inkDraft":{"record":{"taskId":"crash","version":3,"ink":{"version":3,"pages":[{"strokes":[{"tool":"image","resource":r}]}]}},"previousHash":null}});
  let body=d.to_string();
  let envelope=json!({"format":"refs-v1","token":token,"body":body,"sha256":sha(body.as_bytes()),"info":{"id":"crash","token":token,"baseRevision":0,"updatedAt":"2026-12-13","title":"Draft"}});
  Ok(json!({"id":"crash","expected":expected,"envelope":envelope,"resources":[{"ref":r,"data":STANDARD.encode(bytes)}]}))
 }
 #[test]
 fn bank_crash_child()->Result<()>{
  let Some(path)=std::env::var_os("QO_BANK_CRASH_PATH") else{return Ok(())};
  let op=std::env::var("QO_BANK_CRASH_OP")?;
  let request=if op=="migrate_v4"{json!({})}else{compact_crash_request("second",json!("first"))?};
  run(Path::new(&path),&op,&request,&AtomicBool::new(false))?;
  bail!("crash barrier not reached")
 }
 #[test]
 fn compact_v4_forced_exit()->Result<()>{
  use std::{process::{Command,Stdio},time::Instant};
  for op in ["migrate_v4","ink_recovery_write_compact"]{
   for phase in ["before-commit","after-commit"]{
    let dir=tempfile::tempdir()?;let path=dir.path().join("bank.db");let flag=AtomicBool::new(false);
    let call=|op:&str,p:Value|run(&path,op,&p,&flag);
    call("open",json!({}))?;
    call("create",json!({"record":record("retained"),"now":"2026-12-12"}))?;
    if op!="migrate_v4"{
     call("migrate_v4",json!({}))?;
     call("ink_recovery_write_compact",compact_crash_request("first",Value::Null)?)?;
    }
    let before=call("snapshot",json!({}))?;
    let mut child=Command::new(std::env::current_exe()?).args(["--exact","bank::tests::bank_crash_child","--nocapture"])
      .env("QO_BANK_CRASH_PATH",&path).env("QO_BANK_CRASH_OP",op).env("QO_BANK_CRASH_PHASE",phase).stdout(Stdio::null()).stderr(Stdio::null()).spawn()?;
    let deadline=Instant::now()+Duration::from_secs(30);let marker=dir.path().join("bank-crash-ready");
    let reached=loop{
     if fs::read_to_string(&marker).ok().as_deref()==Some(phase){break true;}
     if child.try_wait()?.is_some()||Instant::now()>=deadline{break false;}
     std::thread::sleep(Duration::from_millis(20));
    };
    let _=child.kill();let _=child.wait();ensure!(reached,"bank crash barrier {op}/{phase}");
    assert_eq!(call("snapshot",json!({}))?,before);
    if op=="migrate_v4"{
     assert_eq!(call("open",json!({}))?["schema"],if phase=="before-commit"{1}else{4});
    }else{
     let expected=if phase=="before-commit"{"first"}else{"second"};
     let restored=call("ink_recovery_read_parts",json!({"id":"crash"}))?;
     assert_eq!(restored["envelope"]["token"],expected);
     assert_eq!(restored["resources"],compact_crash_request(expected,Value::Null)?["resources"]);
     // First resource can be freed only after the second ACK.
     assert_eq!(call("diagnostics",json!({"clean":true}))?["deleted"],if expected=="first"{0}else{1});
     assert_eq!(call("diagnostics",json!({}))?["count"],1);
    }
    let c=open(&path,false)?;assert_eq!(c.query_row("PRAGMA quick_check",[],|r|r.get::<_,String>(0))?,"ok");
    assert_eq!(c.query_row("SELECT count(*) FROM pragma_foreign_key_check",[],|r|r.get::<_,i64>(0))?,0);
   }
  }
  Ok(())
 }
 #[test]
 fn compact_v4_migration_gc_restore()->Result<()>{
  let dir=tempfile::tempdir()?;let path=dir.path().join("bank.db");let flag=AtomicBool::new(false);
  let call=|op:&str,p:Value|run(&path,op,&p,&flag);
  call("open",json!({}))?;
  call("create",json!({"record":record("a"),"now":"2026-12-12"}))?;
  let mut out=std::io::Cursor::new(Vec::new());
  image::DynamicImage::new_rgba8(8,4).write_to(&mut out,image::ImageFormat::Png)?;
  let bytes=out.into_inner();let hash=sha(&bytes);
  let reference=json!({"kind":"raster","key":format!("image/png:{hash}"),"mime":"image/png","sha256":hash,"size":bytes.len(),"width":8,"height":4});
  let resource=json!({"ref":reference,"data":STANDARD.encode(&bytes)});
  let obj=json!({"id":"image","tool":"image","resource":reference,"x":10,"y":20,"width":40,"height":20,"rotation":0,"crop":{"left":0,"top":0,"right":1,"bottom":1}});
  let mut data=json!({"version":1,"candidate":{"id":"a","task":{"prompt":"Draft"}},"baseRevision":1,"baseHash":null,"baseBank":null,"updatedAt":"2026-12-13","inkDraft":{"record":{"taskId":"a","version":3,"ink":{"version":3,"pages":[{"strokes":[obj]}]}},"resources":[resource],"previousHash":null}});
  let envelope=|data:&Value,token:&str,compact:bool|{let body=data.to_string();let mut e=json!({"token":token,"body":body,"sha256":sha(body.as_bytes()),"info":{"id":"a","token":token,"baseRevision":1,"updatedAt":"2026-12-13","title":"Draft"}});if compact{e["format"]=json!("refs-v1");}e};
  let old=envelope(&data,"first",false);
  assert_eq!(call("ink_recovery_write",json!({"id":"a","expected":null,"envelope":old}))?,"first");
  let before=call("snapshot",json!({}))?;
  assert_eq!(call("migrate_v4",json!({}))?["schema"],4);
  assert_eq!(call("open",json!({}))?["compactRecovery"],true);
  assert_eq!(call("snapshot",json!({}))?,before);
  assert_eq!(call("ink_recovery_read_parts",json!({"id":"a"}))?["envelope"],old);
  data["inkDraft"].as_object_mut().unwrap().remove("resources");
  let compact=envelope(&data,"second",true);
  assert_eq!(call("ink_recovery_write_compact",json!({"id":"a","expected":"first","envelope":compact,"resources":[resource]}))?,"second");
  let read=call("ink_recovery_read_parts",json!({"id":"a"}))?;
  assert_eq!(read["envelope"],compact);assert_eq!(read["resources"],json!([resource]));
  let third=envelope(&data,"third",true);
  let request=json!({"id":"a","expected":"second","envelope":third,"resources":[{"ref":reference}]});
  assert_eq!(call("ink_recovery_write_compact",request.clone())?,"third");
  assert!(call("ink_recovery_write_compact",request).is_err());
  assert_eq!(call("diagnostics",json!({"clean":true}))?["deleted"],0);
  let archive=json!({"format":"quantum-work-bank-backup","version":3,"schema":1,"records":[],"count":0,"meta":{"sequence":0,"legacyMigration":null,"legacyBackup":null}}).to_string();
  call("restore",json!({"canonical":archive,"sha256":sha(archive.as_bytes()),"mode":"replace","generation":call("state",json!({}))?["generation"]}))?;
  assert_eq!(call("state",json!({}))?["count"],0);
  assert_eq!(call("ink_recovery_read_parts",json!({"id":"a"}))?["resources"],json!([resource]));
  assert_eq!(call("diagnostics",json!({"clean":true}))?["deleted"],0);
  let c=open(&path,false)?;c.execute("DELETE FROM ink_recovery_raster_refs",[])?;drop(c);
  assert!(call("diagnostics",json!({"clean":true})).is_err());
  let c=open(&path,false)?;recovery_index(&c,"inkRecovery:a",&ink_refs(&data["inkDraft"]["record"])?)?;drop(c);
  assert_eq!(call("ink_recovery_discard",json!({"id":"a","expected":"third"}))?,true);
  assert_eq!(call("diagnostics",json!({"clean":true}))?["deleted"],1);
  // The actual original schema gates reject versions beyond 3. No downgrade.
  assert_eq!(call("open",json!({}))?["schema"],4);
  Ok(())
 }
 #[test]
 fn protected_ink_checkpoint_cas_and_restart()->Result<()>{
  let dir=tempfile::tempdir()?;let path=dir.path().join("bank.db");let flag=AtomicBool::new(false);
  let call=|op:&str,p:Value|run(&path,op,&p,&flag);
  call("open",json!({}))?;
  let before=call("state",json!({}))?;
  let body=json!({"version":1,"candidate":{"id":"new","task":{"prompt":"Draft"}},"baseRevision":0,"baseHash":null,"baseBank":null,"updatedAt":"2026-12-13","inkDraft":{"record":{"taskId":"new","version":2,"ink":{"pages":[{"strokes":[]}]}},"resources":[],"previousHash":null}}).to_string();
  let envelope=json!({"token":"first","body":body,"sha256":sha(body.as_bytes()),"info":{"id":"new","token":"first","baseRevision":0,"updatedAt":"2026-12-13","title":"Draft"}});
  assert_eq!(call("ink_recovery_write",json!({"id":"new","expected":null,"envelope":envelope}))?,"first");
  assert_eq!(call("state",json!({}))?,before);
  assert_eq!(call("ink_recovery_read",json!({"id":"new"}))?,envelope);
  assert_eq!(call("ink_recovery_list",json!({}))?,json!([envelope["info"]]));
  assert!(call("ink_recovery_write",json!({"id":"new","expected":null,"envelope":envelope})).is_err());
  assert!(call("ink_recovery_discard",json!({"id":"new","expected":"wrong"})).is_err());
  let mut corrupt=envelope.clone();corrupt["body"]=json!("changed");
  assert!(call("ink_recovery_write",json!({"id":"new","expected":"first","envelope":corrupt})).is_err());
  assert_eq!(call("ink_recovery_read",json!({"id":"new"}))?,envelope);
  assert_eq!(call("ink_recovery_discard",json!({"id":"new","expected":"first"}))?,true);
  assert!(call("ink_recovery_read",json!({"id":"new"}))?.is_null());
  assert_eq!(call("state",json!({}))?,before);Ok(())
 }

 #[test]
 fn bank06_additional_raster_roundtrip()->Result<()>{
  let dir=tempfile::tempdir()?;let path=dir.path().join("bank.db");let flag=AtomicBool::new(false);
  let call=|op:&str,p:Value|run(&path,op,&p,&flag);
  call("open",json!({}))?;
  let mut task=record("figures");let mut pics=json!([{"id":"a","kind":"image","data":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAMAAAADCAIAAADZSiLoAAAAE0lEQVR4nGP8//8/AxgwQSgUFgBUJAMDB977AAAAAABJRU5ErkJggg=="},{"id":"b","kind":"diagram","model":[]}]);
  let original=pics[0]["data"].clone();
  pics[0]["part"]=json!("solution");
  pics[0]["illustration"]=json!({"version":1,"original":original,"crop":{"x":0,"y":0,"w":1,"h":1},"layers":[]});
  pics[1]["part"]=json!("criteria");
  pics.as_array_mut().unwrap().push(json!({"id":"c","part":"answer","kind":"image","data":original}));
  task["task"]["figure"]=json!("graph");task["task"]["graph"]=json!({"points":[{"x":0,"y":2},{"x":4,"y":6}]});
  task["task"]["comment"]=json!("");task["task"]["criteria"]=json!("");
  task["task"]["illustrations"]=pics.clone();call("create",json!({"record":task,"now":"2026-12-03"}))?;
  assert_eq!(call("get",json!({"id":"figures"}))?["task"]["illustrations"],pics);
  let coverage=call("coverage",json!({}))?;
  for key in ["illustrated","solution","criteria"]{assert_eq!(coverage[0][key],1);}
  let diag=call("diagnostics",json!({}))?;assert_eq!(diag["references"],3);
  let db=open(&path,false)?;assert_eq!(db.query_row("SELECT count(*) FROM assets",[],|r|r.get::<_,i64>(0))?,1);drop(db);
  let snap=call("snapshot",json!({}))?;let canonical=json!({"format":"quantum-work-bank-backup","version":3,"schema":2,"count":1,"records":snap["records"],"meta":snap["meta"]}).to_string();
  call("delete",json!({"id":"figures"}))?;call("diagnostics",json!({"clean":true}))?;
  let generation=call("snapshot",json!({}))?["generation"].clone();
  call("restore",json!({"mode":"empty","generation":generation,"canonical":canonical,"sha256":sha(canonical.as_bytes())}))?;
  assert_eq!(call("get",json!({"id":"figures"}))?["task"]["illustrations"],pics);
  assert_eq!(call("get",json!({"id":"figures"}))?["task"]["graph"],task["task"]["graph"]);
  task["task"]["illustrations"][0]["data"]=json!("data:image/png;base64,QUJD");assert!(call("update",json!({"record":task,"revision":1,"now":"2026-12-03"})).is_err());
  assert_eq!(call("get",json!({"id":"figures"}))?["task"]["illustrations"],pics);Ok(())
 }
 #[test]
 fn bank06_matching_backup()->Result<()>{
  let dir=tempfile::tempdir()?; let path=dir.path().join("bank.db"); let flag=AtomicBool::new(false);
  let call=|op:&str,p:Value|run(&path,op,&p,&flag);
  call("open",json!({}))?;
  let mut task=record("matching");
  let sample:Value=serde_json::from_str(include_str!("../../content/author-kit/bank-06-school.qwbank"))?;
  task["task"]=sample["items"][2]["task"].clone(); task["type"]=json!("matching");
  call("create",json!({"record":task,"now":"2026-12-03"}))?;
  let empty=json!({"favorites":[],"recent":[],"collections":[]});let mut stale=empty.clone();stale["favorites"]=json!(["deleted"]);
  assert!(call("save_organization",json!({"before":empty,"value":stale})).is_err());
  let original=call("get",json!({"id":"matching"}))?;
  let snap=call("snapshot",json!({}))?;
  let canonical=json!({"format":"quantum-work-bank-backup","version":3,"schema":2,"count":1,"records":snap["records"],"meta":snap["meta"]}).to_string();
  call("delete",json!({"id":"matching"}))?;
  let generation=call("snapshot",json!({}))?["generation"].clone();
  call("restore",json!({"mode":"empty","generation":generation,"canonical":canonical,"sha256":sha(canonical.as_bytes())}))?;
  let restored=call("get",json!({"id":"matching"}))?;assert_eq!(restored,original);
  assert_eq!(restored["task"]["type"],"matching"); assert_eq!(restored["task"]["answer"],"21"); Ok(())
 }
 #[test]
 fn bank06_coverage()->Result<()>{
  let dir=tempfile::tempdir()?;let p=dir.path().join("bank.db");let flag=AtomicBool::new(false);
  run(&p,"open",&json!({}),&flag)?;
  run(&p,"create",&json!({"record":record("a"),"now":"2026-12-03"}),&flag)?;
  let out=run(&p,"coverage",&json!({}),&flag)?;assert_eq!(out[0]["solution"],1);assert_eq!(out[0]["illustrated"],0);assert_eq!(out[0]["topic"],"Механика");assert!(out[0].get("task").is_none());Ok(())
 }
 #[test]
 fn bank06_organization_snapshot_and_restore()->Result<()>{
  let dir=tempfile::tempdir()?;let path=dir.path().join("bank.sqlite3");let flag=AtomicBool::new(false);
  let call=|op:&str,p:Value|run(&path,op,&p,&flag);
  call("open",json!({}))?;
  call("create",json!({"record":record("a"),"now":"2026-12-02"}))?;
  let empty=json!({"favorites":[],"recent":[],"collections":[]});let org=json!({"favorites":["a"],"recent":["a"],"collections":[{"id":"g","name":"Работа","ids":["a"]}]});
  call("save_organization",json!({"before":empty,"value":org}))?;
  assert!(call("save_organization",json!({"before":empty,"value":empty})).is_err());
  let snap=call("snapshot",json!({}))?;assert_eq!(snap["meta"]["organization"],org);
  let canonical=json!({"format":"quantum-work-bank-backup","version":3,"schema":1,"count":1,"records":snap["records"],"meta":snap["meta"]}).to_string();
  call("delete",json!({"id":"a"}))?;assert_eq!(call("organization",json!({}))?["favorites"],json!([]));
  let generation=call("snapshot",json!({}))?["generation"].clone();
  call("restore",json!({"mode":"empty","generation":generation,"canonical":canonical,"sha256":sha(canonical.as_bytes())}))?;
  assert_eq!(call("organization",json!({}))?,org);Ok(())
 }
 #[test]
 fn bank05_classification_filters_transactions_and_restore()->Result<()>{
  let dir=tempfile::tempdir()?;let path=dir.path().join("bank.sqlite3");let flag=AtomicBool::new(false);
  let call=|op:&str,p:Value|run(&path,op,&p,&flag);
  call("open",json!({}))?;
  let mut input=record("a");input["task"]["image"]=json!("data:image/png;base64,YWJj");input["task"]["tags"]=json!(["Энергия"]);
  let mut second=record("b");second["task"]["tags"]=json!(["Сила"]);
  call("import",json!({"records":[input,second],"now":"2026-11-28"}))?;
  let targets=||call("year_targets",json!({"filters":{}}));
  let update=|mode:&str,values:Value|call("class_update",json!({"targets":targets()?,"mode":mode,"values":values,"now":"2026-11-28"}));
  let before=call("snapshot",json!({}))?;let mut stale=targets()?;stale[1]["revision"]=json!(999);
  assert!(call("class_update",json!({"targets":stale,"mode":"add","values":["Метод"],"now":"2026-11-28"})).is_err());
  assert_eq!(before,call("snapshot",json!({}))?);
  assert_eq!(update("add",json!(["  Общая  тема ","общая тема","Разбор"]))?["changed"],2);
  assert_eq!(update("grades",json!([8,7,8]))?["changed"],2);
  assert_eq!(update("olympiad",json!([]))?["changed"],2);
  let filters=json!({"subject":"physics","grade":"8","olympiad":"yes","tags":["ОБЩАЯ ТЕМА","энергия"]});
  let page=|f:Value,offset:i64|call("list",json!({"filters":f,"limit":1,"offset":offset}));
  assert_eq!(page(filters.clone(),0)?["total"],1);
  let mut any=filters.clone();any["tagMode"]=json!("any");
  let later=page(any.clone(),1)?;assert_eq!(later["total"],2);assert_eq!(later["items"][0]["id"],"b");
  any["search"]=json!("00001");assert_eq!(page(any,0)?["total"],1);
  assert_eq!(update("remove",json!(["разбор"]))?["changed"],2);
  assert_eq!(call("import",json!({"records":[input],"now":"2026-11-28"}))?,json!({"imported":0,"skipped":1,"classificationConflicts":1}));
  let saved=call("get",json!({"id":"a"}))?;assert_eq!(saved["task"]["image"],input["task"]["image"]);assert_eq!(saved["grade"],"7,8");
  let snap=call("snapshot",json!({}))?;let body=json!({"format":"quantum-work-bank-backup","version":3,"schema":1,"count":2,"meta":snap["meta"],"records":snap["records"]}).to_string();
  let other=dir.path().join("restored.sqlite3");run(&other,"open",&json!({}),&flag)?;
  run(&other,"restore",&json!({"mode":"empty","generation":0,"canonical":body,"sha256":sha(body.as_bytes())}),&flag)?;
  assert_eq!(run(&other,"get",&json!({"id":"a"}),&flag)?,saved);
  Ok(())
 }
 #[test]
 fn bank03_exam_years_atomic_and_compatible()->Result<()>{
  let dir=tempfile::tempdir()?;let path=dir.path().join("bank.sqlite3");let other=dir.path().join("other.sqlite3");let f=AtomicBool::new(false);
  let run_here=|op:&str,p:Value|run(&path,op,&p,&f);
  run_here("open",json!({}))?;
  let mut old=record("a");old["exam"]=json!("ege");old["year"]=json!("2019");old["task"]["image"]=json!("data:image/png;base64,YWJj");
  let a=run_here("create",json!({"record":old,"now":"2026-11-27"}))?;
  assert!(a.get("examYears").is_none());
  assert_eq!(run_here("list",json!({"filters":{"examYear":"none"},"offset":0,"limit":30}))?["total"],1);
  assert_eq!(run_here("list",json!({"filters":{"examYear":"2019"},"offset":0,"limit":30}))?["total"],0);
  let mut b=record("b");b["exam"]=json!("ege");b["examYears"]=json!([2027,2026,2027]);
  let b=run_here("create",json!({"record":b,"now":"2026-11-27"}))?;assert_eq!(b["examYears"],json!([2026,2027]));
  let targets=run_here("year_targets",json!({"filters":{"exam":"ege"}}))?;
  let before=run_here("snapshot",json!({}))?;
  let mut stale=targets.clone();stale[1]["revision"]=json!(999);
  assert!(run_here("year_update",json!({"targets":stale,"mode":"replace","years":[2028],"now":"2026-11-27"})).is_err());
  assert_eq!(before,run_here("snapshot",json!({}))?);
  assert_eq!(run_here("year_update",json!({"targets":targets,"mode":"add","years":[2027],"now":"2026-11-27"}))?["changed"],1);
  let changed=run_here("get",json!({"id":"a"}))?;
  assert_eq!(changed["examYears"],json!([2027]));assert_eq!(changed["task"],a["task"]);assert_eq!(changed["bankNumber"],a["bankNumber"]);assert_eq!(changed["createdAt"],a["createdAt"]);assert_eq!(changed["year"],"2019");
  assert_eq!(run_here("import",json!({"records":[a],"now":"2026-11-27"}))?,json!({"imported":0,"skipped":1,"yearConflicts":1}));
  assert_eq!(run_here("get",json!({"id":"a"}))?,changed);
  let filtered=run_here("list",json!({"filters":{"subject":"physics","exam":"ege","examYear":"2027","search":"скорость"},"offset":1,"limit":1,"includeImages":false}))?;
  assert_eq!(filtered["total"],2);assert_eq!(filtered["items"][0]["id"],"b");
  assert_eq!(run_here("facets",json!({"fields":["examYear"]}))?["examYear"],json!(["2026","2027"]));
  let targets=run_here("year_targets",json!({"filters":{"examYear":"2027"}}))?;
  let before=run_here("snapshot",json!({}))?;
  assert_eq!(run_here("year_update",json!({"targets":targets,"mode":"add","years":[2027],"now":"2026-11-27"}))?["changed"],0);
  assert_eq!(before,run_here("snapshot",json!({}))?);
  assert_eq!(run_here("year_update",json!({"targets":targets,"mode":"remove","years":[2027],"now":"2026-11-27"}))?["changed"],2);
  let after=run_here("get",json!({"id":"a"}))?;assert_eq!(after["examYears"],json!([]));
  let refs=run_here("year_targets",json!({"filters":{"exam":"ege"}}))?;
  assert_eq!(run_here("year_update",json!({"targets":refs,"mode":"replace","years":[2028,2027],"now":"2026-11-27"}))?["changed"],2);
  let snap=run_here("snapshot",json!({}))?;
  for bad in [json!(null),json!([1899]),json!([2100]),json!([2027.5]),json!(["2027"])]{
   let mut input=record("invalid");input["exam"]=json!("ege");input["examYears"]=bad;
   assert!(run_here("create",json!({"record":input,"now":"2026-11-27"})).is_err());
  }
  assert_eq!(snap,run_here("snapshot",json!({}))?);
  let mut input=run_here("get",json!({"id":"a"}))?;let rev=input["revision"].clone();input["exam"]=json!("oge");input["examYears"]=json!([]);
  assert!(run_here("update",json!({"record":input,"revision":rev,"now":"2026-11-27"})).is_err());
  let reset=run_here("update",json!({"record":input,"revision":rev,"confirmExamReset":true,"now":"2026-11-27"}))?;
  assert_eq!(reset["exam"],"oge");assert_eq!(reset["examYears"],json!([]));
  let snapshot=run_here("snapshot",json!({}))?;
  run(&other,"open",&json!({}),&f)?;
  let body=json!({"format":"quantum-work-bank-backup","version":3,"schema":1,"count":2,"records":snapshot["records"],"meta":snapshot["meta"]}).to_string();
  run(&other,"restore",&json!({"canonical":body,"sha256":sha(body.as_bytes()),"mode":"empty","generation":0}),&f)?;
  let restored=run(&other,"snapshot",&json!({}),&f)?;
  assert_eq!(restored["records"],snapshot["records"]);assert_eq!(restored["meta"],snapshot["meta"]);
  assert_eq!(run_here("get",json!({"id":"b"}))?["examYears"],json!([2027,2028]));
  assert_eq!(run_here("diagnostics",json!({}))?["references"],1);
  Ok(())
 }

 #[test]
 fn math01_author_formulae_survive_sqlite_reopen_and_repeat_import() -> Result<()> {
  let dir = tempfile::tempdir()?;
  let path = dir.path().join("bank.sqlite3");
  let flag = AtomicBool::new(false);
  let call = |op: &str, payload: Value| run(&path, op, &payload, &flag);
  let kit: Value = serde_json::from_str(include_str!("../../content/author-kit/math-01-spring.qwbank"))?;
  let mut input = record("spring");
  input["task"] = kit["items"][0]["task"].clone();
  input["task"]["image"] = json!("");
  input["type"] = json!("choice");
  call("open", json!({}))?;
  let batch = json!({"records":[input],"now":"2026-12-02"});
  assert_eq!(call("import", batch.clone())?["imported"], 1);
  let saved = call("get", json!({"id":"spring"}))?;
  assert_eq!(saved["task"]["choices"], input["task"]["choices"]);
  assert_eq!(saved["task"]["answer"], "31");
  assert_eq!(call("import", batch)?["skipped"], 1);
  assert_eq!(call("get", json!({"id":"spring"}))?, saved);
  Ok(())
 }
 #[test]fn persistence_cas_and_rollback()->Result<()>{
  let d=tempfile::tempdir()?;let p=d.path().join("bank.sqlite3");let f=AtomicBool::new(false);
  run(&p,"open",&json!({}),&f)?;let a=run(&p,"create",&json!({"record":record("a"),"now":"2026-11-24"}),&f)?;assert_eq!(a["bankNumber"],1);assert_eq!(run(&p,"get",&json!({"id":"a"}),&f)?,a);
  let b=run(&p,"update",&json!({"record":record("a"),"revision":1,"now":"2026-11-24"}),&f)?;assert_eq!(b["revision"],2);
  assert!(run(&p,"update",&json!({"record":record("a"),"revision":1,"now":"2026-11-24"}),&f).is_err());
  let before=run(&p,"snapshot",&json!({}),&f)?;assert!(run(&p,"import",&json!({"records":[record("b"),{}],"now":"2026-11-24"}),&f).is_err());assert_eq!(run(&p,"snapshot",&json!({}),&f)?,before);
  run(&p,"delete",&json!({"id":"a","revision":2}),&f)?;let c=run(&p,"create",&json!({"record":record("c"),"now":"2026-11-24"}),&f)?;assert_eq!(c["bankNumber"],2);
  assert_eq!(run(&p,"list",&json!({"filters":{"search":"скорость"},"offset":0,"limit":30,"includeImages":false}),&f)?["total"],1);
  let snap=run(&p,"native_backup",&json!({}),&f)?;assert!(Path::new(snap["path"].as_str().unwrap()).is_file());Ok(())
 }
 #[test]
 fn filtered_catalogue_pages_follow_permanent_numbers() -> Result<()> {
  let dir = tempfile::tempdir()?;
  let path = dir.path().join("bank.sqlite3");
  let cancel = AtomicBool::new(false);
  run(&path, "open", &json!({}), &cancel)?;
  for id in ["z-first", "a-second", "other", "y-fourth", "b-fifth"] {
   let mut item = record(id);
   if id == "other" {
    item["subject"] = json!("math");
   }
   run(&path, "create", &json!({"record": item, "now": "2026-11-25"}), &cancel)?;
  }
  for (offset, numbers, has_more) in [(0, vec![1, 2], true), (2, vec![4, 5], false), (4, vec![], false)] {
   let result = run(&path, "list", &json!({
    "filters": {"subject": "physics", "topic": "Механика", "search": "скорость"},
    "offset": offset, "limit": 2, "includeImages": false
   }), &cancel)?;
   assert_eq!(result["total"], 4);
   assert_eq!(result["hasMore"], has_more);
   let actual: Vec<_> = result["items"].as_array().unwrap().iter()
    .map(|item| item["bankNumber"].as_i64().unwrap()).collect();
   assert_eq!(actual, numbers);
  }
  Ok(())
 }
 #[test]
 fn catalogue_metadata_and_publishing_round_trip()->Result<()> {
  let temp=tempfile::tempdir()?;
  let path=temp.path().join("bank.sqlite3");
  let cancel=AtomicBool::new(false);
  run(&path,"open",&json!({}),&cancel)?;
  let legacy=run(&path,"create",&json!({"record":record("legacy"),"now":"2026-11-25"}),&cancel)?;
  let mut item=record("layout");
  item["task"]["title"]=json!("Наклонная плоскость");
  item["task"]["tags"]=json!(["сила трения"]);
  item["task"]["publishing"]=json!({"figure":{"width":38,"position":"below"}});
  let saved=run(&path,"create",&json!({"record":item,"now":"2026-11-25"}),&cancel)?;
  assert_eq!(saved["task"],item["task"]);
  assert_ne!(legacy["bankNumber"],saved["bankNumber"]);
  for term in ["НАКЛОННАЯ ПЛОСКОСТЬ","СИЛА ТРЕНИЯ"] {
   let result=run(&path,"list",&json!({"filters":{"search":term},"offset":0,"limit":10}),&cancel)?;
   assert_eq!(result["items"][0]["task"],item["task"]);
  }
  assert_eq!(run(&path,"get",&json!({"id":"layout"}),&cancel)?,saved);
  assert_eq!(run(&path,"get",&json!({"id":"legacy"}),&cancel)?,legacy);
  for field in ["title","tags","publishing"] {
   assert!(legacy["task"].get(field).is_none(),"{field} must remain optional in existing records");
  }
  Ok(())
 }
 #[test]
 fn ink_revisions_backup_and_legacy_gate()->Result<()>{
  let dir=tempfile::tempdir()?;let path=dir.path().join("bank.db");let flag=AtomicBool::new(false);
  let call=|op:&str,p:Value|run(&path,op,&p,&flag);
  call("open",json!({}))?;
  call("create",json!({"record":record("a"),"now":"2026-12-12"}))?;
  let version=||->Result<i64>{Ok(Connection::open(&path)?.pragma_query_value(None,"user_version",|r|r.get(0))?)};
  assert_eq!(version()?,1);
  let body=json!({"kind":"quantum-ink-attachment","version":2,"taskId":"a","bankId":"bank","born":"2026-12-12","generation":"g","revision":1}).to_string();
  let save=json!({"canonical":body,"sha256":sha(body.as_bytes()),"revision":1,"now":"2026-12-12"});
  let mut corrupt=save.clone();corrupt["sha256"]=json!("bad");assert!(call("ink_save",corrupt).is_err());assert_eq!(version()?,1);
  assert_eq!(call("ink_save",save.clone())?,2);assert_eq!(version()?,2);
  assert!(call("ink_save",save).is_err());
  let old=call("ink_read",json!({"id":"a"}))?;
  call("update",json!({"record":record("a"),"revision":2,"now":"2026-12-13"}))?;
  assert_eq!(call("ink_read",json!({"id":"a"}))?["ink"],old["ink"]);
  let snap=call("snapshot",json!({}))?;let archive=json!({"format":"quantum-work-bank-backup","version":3,"schema":3,"records":snap["records"],"count":1,"meta":snap["meta"]}).to_string();
  call("delete",json!({"id":"a","revision":3}))?;assert_eq!(call("snapshot",json!({}))?["meta"]["ink"],snap["meta"]["ink"]);
  call("restore",json!({"canonical":archive,"sha256":sha(archive.as_bytes()),"mode":"replace","generation":call("state",json!({}))?["generation"]}))?;
  assert_eq!(call("ink_read",json!({"id":"a"}))?["ink"],old["ink"]);Ok(())
 }
 #[test]
 fn ink_v3_resource_history_and_restore()->Result<()>{
  let dir=tempfile::tempdir()?;let path=dir.path().join("bank.db");let flag=AtomicBool::new(false);
  let call=|op:&str,p:Value|run(&path,op,&p,&flag);
  call("open",json!({}))?;
  call("create",json!({"record":record("a"),"now":"2026-12-12"}))?;
  let mut out=std::io::Cursor::new(Vec::new());
  image::DynamicImage::new_rgba8(8,4).write_to(&mut out,image::ImageFormat::Png)?;
  let bytes=out.into_inner();let hash=sha(&bytes);
  let reference=json!({"kind":"raster","key":format!("image/png:{hash}"),"mime":"image/png","sha256":hash,"size":bytes.len(),"width":8,"height":4});
  let resource=json!({"ref":reference,"data":STANDARD.encode(&bytes)});
  let obj=json!({"id":"image","tool":"image","resource":reference,"x":10,"y":20,"width":40,"height":20,"rotation":0,"crop":{"left":0,"top":0,"right":1,"bottom":1}});
  let make=|version:i64,revision:i64,strokes:Vec<Value>|json!({"kind":"quantum-ink-attachment","version":version,"taskId":"a","bankId":"bank","born":"2026-12-12","generation":"g","revision":revision,"ink":{"version":if version==3{3}else{1},"pages":[{"id":"p","grid":true,"strokes":strokes}]}}).to_string();
  let first=make(3,1,vec![obj.clone()]);let first_hash=sha(first.as_bytes());
  let input=json!({"canonical":first,"sha256":first_hash,"revision":1,"now":"2026-12-12","resources":[resource]});
  let mut bad=input.clone();bad["resources"][0]["data"]=json!("YWJj");assert!(call("ink_save",bad).is_err());
  assert_eq!(Connection::open(&path)?.pragma_query_value(None,"user_version",|r|r.get::<_,i64>(0))?,1);
  assert_eq!(call("ink_save",input.clone())?,2);assert!(call("ink_save",input).is_err());
  let read=call("ink_read",json!({"id":"a"}))?;assert_eq!(read["resources"].as_array().unwrap().len(),1);
  let second=make(2,2,vec![]);let second_hash=sha(second.as_bytes());
  call("ink_save",json!({"canonical":second,"sha256":second_hash,"previousHash":first_hash,"revision":2,"now":"2026-12-12"}))?;
  assert_eq!(Connection::open(&path)?.pragma_query_value(None,"user_version",|r|r.get::<_,i64>(0))?,3);
  assert_eq!(call("diagnostics",json!({"clean":true}))?["deleted"],0);
  let snapshot=call("snapshot",json!({}))?;
  assert_eq!(snapshot["meta"]["ink"]["versions"].as_array().unwrap().len(),2);
  assert_eq!(snapshot["meta"]["ink"]["resources"].as_array().unwrap().len(),1);
  call("delete",json!({"id":"a","revision":3}))?;assert_eq!(call("diagnostics",json!({"clean":true}))?["deleted"],0);
  let archive=json!({"format":"quantum-work-bank-backup","version":3,"schema":4,"records":snapshot["records"],"count":1,"meta":snapshot["meta"]}).to_string();
  call("restore",json!({"canonical":archive,"sha256":sha(archive.as_bytes()),"mode":"replace","generation":call("state",json!({}))?["generation"]}))?;
  assert_eq!(call("snapshot",json!({}))?["meta"]["ink"],snapshot["meta"]["ink"]);
  // Foreign keys still pass if a valid reference row is silently removed.
  // Cleanup must compare the index to the actual historical model and refuse.
  let c=Connection::open(&path)?;c.execute("DELETE FROM ink_raster_refs",[])?;drop(c);
  assert!(call("diagnostics",json!({"clean":true})).is_err());
  let c=Connection::open(&path)?;let count:i64=c.query_row("SELECT count(*) FROM assets",[],|r|r.get(0))?;assert_eq!(count,1);
  Ok(())
 }
 #[test]
 fn binary_existing_bank_transactions()->Result<()>{
  use std::io::Write;
  let dir=tempfile::tempdir()?;let path=dir.path().join("bank.db");let flag=AtomicBool::new(false);
  let call=|op:&str,p:Value|run(&path,op,&p,&flag);
  call("open",json!({}))?;
  let mut out=std::io::Cursor::new(Vec::new());
  image::DynamicImage::new_rgba8(8,4).write_to(&mut out,image::ImageFormat::Png)?;
  let bytes=out.into_inner();let hash=sha(&bytes);
  let reference=json!({"kind":"raster","key":format!("image/png:{hash}"),"mime":"image/png","sha256":hash,"size":bytes.len(),"width":8,"height":4});
  ink_validate_raster_bytes(&reference,&bytes)?;
  let obj=json!({"id":"image","tool":"image","resource":reference,"x":10,"y":20,"width":40,"height":20,"rotation":0,"crop":{"left":0,"top":0,"right":1,"bottom":1}});
  let make=|revision:i64|json!({"kind":"quantum-ink-attachment","version":3,"taskId":"a","bankId":"bank","born":"2026-12-12","generation":"g","revision":revision,"ink":{"version":3,"pages":[{"id":"p","grid":true,"strokes":[obj]}]}}).to_string();
  let first=make(1);let first_hash=sha(first.as_bytes());
  let draft=json!({"canonical":first,"sha256":first_hash,"previousHash":null,"resources":[{"ref":reference}]});
  let mut stage=BinaryInputs::new();
  let mut file=tempfile::NamedTempFile::new_in(dir.path())?;file.write_all(&bytes)?;
  stage.insert(s(&reference,"key")?.into(),(reference.clone(),file));
  // Failed create with mismatched identity rolls back the task, sequence,
  // schema upgrade and asset rows together.
  assert!(run_with_binary(&path,"create",&json!({"record":record("wrong"),"inkDraft":draft,"now":"2026-12-12"}),&flag,Some(&mut stage)).is_err());
  assert_eq!(call("state",json!({}))?["count"],0);
  assert_eq!(run_with_binary(&path,"create",&json!({"record":record("a"),"inkDraft":draft,"now":"2026-12-12"}),&flag,Some(&mut stage))?["revision"],1);
  assert!(stage.is_empty());
  assert!(binary_known(&open(&path,false)?,&reference)?);
  let old=call("ink_read",json!({"id":"a"}))?;
  assert_eq!(old["resources"][0]["data"],STANDARD.encode(&bytes));
  let second=make(2);let second_hash=sha(second.as_bytes());
  let request=json!({"canonical":second,"sha256":second_hash,"previousHash":first_hash,"revision":1,"resources":[{"ref":reference}],"now":"2026-12-13"});
  assert_eq!(run_with_binary(&path,"ink_save",&request,&flag,Some(&mut stage))?,2);
  assert!(run_with_binary(&path,"ink_save",&request,&flag,Some(&mut stage)).is_err());
  let new=call("ink_read",json!({"id":"a"}))?;
  assert_eq!(new["resources"],old["resources"]);assert_eq!(new["ink"]["revision"],2);
  let metadata=run_with_binary(&path,"ink_read_refs",&json!({"id":"a"}),&flag,Some(&mut stage))?;
  assert_eq!(metadata["resources"],json!([{"ref":reference}]));
  let archive=call("snapshot",json!({}))?;
  assert_eq!(archive["meta"]["ink"]["versions"].as_array().unwrap().len(),2);
  assert_eq!(archive["meta"]["ink"]["resources"].as_array().unwrap().len(),1);
  assert_eq!(call("diagnostics",json!({"clean":true}))?["deleted"],0);
  Ok(())
 }
 #[test]
 fn ink_4k_serialized_command_load()->Result<()>{
  let dir=tempfile::tempdir()?;let path=dir.path().join("bank.db");let flag=AtomicBool::new(false);
  let call=|op:&str,p:Value|run(&path,op,&p,&flag);
  call("open",json!({}))?;call("create",json!({"record":record("a"),"now":"2026-12-12"}))?;
  let mut entries=Vec::new();let mut strokes=Vec::new();let mut sizes=Vec::new();
  for j in 0..3u32{
   let mut image=image::RgbImage::from_pixel(3840,2160,image::Rgb([235,240,245]));
   let mut seed=1234567+j*1723;
   for y in 0..720{for x in 0..3840{
    seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;
    image.put_pixel(x,y+j*720,image::Rgb([(seed>>24) as u8,(seed>>16) as u8,(seed>>8) as u8]));
   }}
   let mut out=std::io::Cursor::new(Vec::new());
   image::DynamicImage::ImageRgb8(image).write_to(&mut out,image::ImageFormat::Png)?;
   let bytes=out.into_inner();let hash=sha(&bytes);sizes.push(bytes.len());
   let reference=json!({"kind":"raster","key":format!("image/png:{hash}"),"mime":"image/png","sha256":hash,"size":bytes.len(),"width":3840,"height":2160});
   entries.push(json!({"ref":reference,"data":STANDARD.encode(&bytes)}));
   strokes.push(json!({"id":format!("img{j}"),"tool":"image","resource":reference,"x":10,"y":10+j*70,"width":100,"height":56.25,"rotation":0,"crop":{"left":0,"top":0,"right":1,"bottom":1}}));
  }
  assert!(sizes.iter().all(|n|*n>4_500_000));
  let canonical=json!({"kind":"quantum-ink-attachment","version":3,"taskId":"a","bankId":"bank","born":"2026-12-12","generation":"g","revision":1,"ink":{"version":3,"pages":[{"id":"p","grid":true,"strokes":strokes}]}}).to_string();
  let hash=sha(canonical.as_bytes());
  let command=json!({"operation":"ink_save","payload":{"canonical":canonical,"sha256":hash,"revision":1,"now":"2026-12-12","resources":entries},"requestId":"load-4k"});
  let start=std::time::Instant::now();let wire=serde_json::to_vec(&command)?;let parsed:Value=serde_json::from_slice(&wire)?;let serialize_ms=start.elapsed().as_millis();let wire_bytes=wire.len();drop(wire);drop(command);
  let start=std::time::Instant::now();run(&path,"ink_save",&parsed["payload"],&flag)?;let save_ms=start.elapsed().as_millis();drop(parsed);
  let start=std::time::Instant::now();let read=call("ink_read",json!({"id":"a"}))?;let read_ms=start.elapsed().as_millis();
  assert_eq!(read["resources"].as_array().unwrap().len(),3);assert_eq!(read["ink"]["sha256"],hash);
  let start=std::time::Instant::now();let snapshot=call("snapshot",json!({}))?;let snapshot_ms=start.elapsed().as_millis();
  let body=json!({"format":"quantum-work-bank-backup","version":3,"schema":4,"records":snapshot["records"],"count":1,"meta":snapshot["meta"]}).to_string();
  let target=dir.path().join("restore.db");run(&target,"open",&json!({}),&flag)?;
  let start=std::time::Instant::now();run(&target,"restore",&json!({"canonical":body,"sha256":sha(body.as_bytes()),"mode":"empty","generation":0}),&flag)?;let restore_ms=start.elapsed().as_millis();
  assert_eq!(run(&target,"ink_read",&json!({"id":"a"}),&flag)?["ink"]["sha256"],hash);
  println!("INK4K native JSON boundary bytes={wire_bytes} sizes={sizes:?} serialize_ms={serialize_ms} save_ms={save_ms} read_ms={read_ms} snapshot_ms={snapshot_ms} restore_ms={restore_ms}");
  Ok(())
 }
 #[test]
 fn unified_task_ink_commit_is_atomic()->Result<()>{
  let dir=tempfile::tempdir()?;let path=dir.path().join("bank.db");let flag=AtomicBool::new(false);
  let call=|op:&str,p:Value|run(&path,op,&p,&flag);
  call("open",json!({}))?;
  let draft=|revision:i64,previous:Value|{
   let body=json!({"kind":"quantum-ink-attachment","version":2,"taskId":"a","bankId":"bank","born":"2026-12-13","generation":"g","revision":revision,"ink":{"version":1,"pages":[{"id":"p","grid":true,"strokes":[]}]}}).to_string();
   let hash=sha(body.as_bytes());json!({"canonical":body,"sha256":hash,"previousHash":previous,"resources":[]})
  };
  let first=draft(1,Value::Null);let mut invalid=first.clone();invalid["sha256"]=json!("bad");
  assert!(call("create",json!({"record":record("a"),"now":"2026-12-13","inkDraft":invalid})).is_err());
  assert_eq!(call("state",json!({}))?["count"],0);
  assert!(call("ink_identity",json!({}))?.is_null());
  let saved=call("create",json!({"record":record("a"),"now":"2026-12-13","inkDraft":first}))?;
  assert_eq!(saved["revision"],1);assert_eq!(saved["inkRevision"],1);
  let before=call("snapshot",json!({}))?;
  let mut changed=record("a");changed["task"]["prompt"]=json!("Changed prompt");
  assert!(call("update",json!({"record":changed,"revision":1,"now":"2026-12-13","inkDraft":draft(2,json!("wrong previous hash"))})).is_err());
  assert_eq!(call("snapshot",json!({}))?,before);
  let second=draft(2,first["sha256"].clone());
  assert!(call("update",json!({"record":changed,"revision":0,"now":"2026-12-13","inkDraft":second})).is_err());
  assert_eq!(call("snapshot",json!({}))?,before);
  let updated=call("update",json!({"record":changed,"revision":1,"now":"2026-12-13","inkDraft":second}))?;
  assert_eq!(updated["revision"],2);assert_eq!(updated["inkRevision"],2);
  assert_eq!(call("ink_read",json!({"id":"a"}))?["ink"]["sha256"],second["sha256"]);
  assert_eq!(call("snapshot",json!({}))?["meta"]["ink"]["versions"].as_array().unwrap().len(),2);
  Ok(())
 }
 #[test]fn corrupt_file_is_not_replaced()->Result<()>{let d=tempfile::tempdir()?;let p=d.path().join("bank.sqlite3");fs::write(&p,b"not SQLite")?;assert!(open(&p,true).is_err());assert_eq!(fs::read(&p)?,b"not SQLite");Ok(())}
 #[test]fn shared_binary_restore()->Result<()>{
  let d=tempfile::tempdir()?;let p=d.path().join("bank.sqlite3");let q=d.path().join("other.sqlite3");let f=AtomicBool::new(false);run(&p,"open",&json!({}),&f)?;run(&q,"open",&json!({}),&f)?;
  let mut a=record("a");a["task"]["image"]=json!("data:image/png;base64,YWJj");let mut b=a.clone();b["id"]=json!("b");b["task"]["id"]=json!("b");
  for r in [a,b]{run(&p,"create",&json!({"record":r,"now":"2026-11-24"}),&f)?;}
  let diag=run(&p,"diagnostics",&json!({}),&f)?;assert_eq!(diag["count"],1);assert_eq!(diag["references"],2);
  let snap=run(&p,"snapshot",&json!({}),&f)?;let body=json!({"format":"quantum-work-bank-backup","version":3,"schema":1,"count":2,"records":snap["records"],"meta":snap["meta"]}).to_string();let digest=sha(body.as_bytes());
  run(&q,"restore",&json!({"canonical":body,"sha256":digest,"mode":"empty","generation":0}),&f)?;
  let restored=run(&q,"snapshot",&json!({}),&f)?;assert_eq!(restored["records"],snap["records"]);assert_eq!(restored["meta"],snap["meta"]);
  run(&p,"delete",&json!({"id":"a","revision":1}),&f)?;assert_eq!(run(&p,"diagnostics",&json!({"clean":true}),&f)?["deleted"],0);
  run(&p,"delete",&json!({"id":"b","revision":1}),&f)?;assert_eq!(run(&p,"diagnostics",&json!({"clean":true}),&f)?["deleted"],1);Ok(())
 }
 #[test]fn concurrent_writers_and_stale_restore()->Result<()>{
  let d=tempfile::tempdir()?;let p=d.path().join("bank.sqlite3");let f=AtomicBool::new(false);run(&p,"open",&json!({}),&f)?;
  let mut handles=vec![];for i in 0..8{let q=p.clone();handles.push(std::thread::spawn(move||run(&q,"create",&json!({"record":record(&format!("c{i}")),"now":"2026-11-24"}),&AtomicBool::new(false))));}
  let mut nums=vec![];for h in handles{nums.push(h.join().expect("writer panic")?["bankNumber"].as_i64().unwrap());}nums.sort();assert_eq!(nums,(1..=8).collect::<Vec<_>>());
  let snap=run(&p,"snapshot",&json!({}),&f)?;let body=json!({"format":"quantum-work-bank-backup","version":3,"schema":1,"count":8,"records":snap["records"],"meta":snap["meta"]}).to_string();
  run(&p,"create",&json!({"record":record("new"),"now":"2026-11-24"}),&f)?;
  let before=run(&p,"snapshot",&json!({}),&f)?;assert!(run(&p,"restore",&json!({"canonical":body,"sha256":sha(body.as_bytes()),"generation":snap["generation"],"mode":"replace"}),&f).is_err());
  assert_eq!(before,run(&p,"snapshot",&json!({}),&f)?);
  let mut invalid:Value=serde_json::from_str(&body)?;invalid["records"][7]["bankNumber"]=invalid["records"][0]["bankNumber"].clone();let invalid=invalid.to_string();
  assert!(run(&p,"restore",&json!({"canonical":invalid,"sha256":sha(invalid.as_bytes()),"generation":before["generation"],"mode":"replace"}),&f).is_err());
  assert_eq!(before,run(&p,"snapshot",&json!({}),&f)?);
  f.store(true,Ordering::SeqCst);assert!(run(&p,"delete",&json!({"id":"new"}),&f).is_err());f.store(false,Ordering::SeqCst);
  assert_eq!(before,run(&p,"snapshot",&json!({}),&f)?);Ok(())
 }
 #[test]fn unknown_schema_and_disk_full_preserve_data()->Result<()>{
  let d=tempfile::tempdir()?;let p=d.path().join("bank.sqlite3");let f=AtomicBool::new(false);run(&p,"open",&json!({}),&f)?;
  let mut c=open(&p,false)?;let before=count(&c)?;let pages:i64=c.pragma_query_value(None,"page_count",|r|r.get(0))?;c.pragma_update(None,"max_page_count",pages)?;
  {let tx=c.transaction_with_behavior(TransactionBehavior::Immediate)?;let error=tx.execute("INSERT INTO meta(key,value) VALUES('huge',json_quote(hex(zeroblob(8000000))))",[]);assert!(error.is_err());}
  assert_eq!(count(&c)?,before);assert_eq!(c.query_row("SELECT count(*) FROM meta WHERE key='huge'",[],|r|r.get::<_,i64>(0))?,0);
  c.pragma_update(None,"user_version",99)?;drop(c);assert!(open(&p,true).is_err());let c=Connection::open(&p)?;assert_eq!(c.pragma_query_value(None,"user_version",|r|r.get::<_,i64>(0))?,99);Ok(())
 }

 #[test]fn simultaneous_first_open_preserves_existing_files()->Result<()>{
  let d=tempfile::tempdir()?;let p=d.path().join("bank.sqlite3");let barrier=std::sync::Arc::new(std::sync::Barrier::new(8));
  let mut handles=vec![];
  for i in 0..8{let q=p.clone();let gate=barrier.clone();handles.push(std::thread::spawn(move||->Result<Value>{gate.wait();let f=AtomicBool::new(false);run(&q,"open",&json!({}),&f)?;run(&q,"create",&json!({"record":record(&format!("init{i}")),"now":"2026-11-24"}),&f)}));}
  for h in handles{h.join().expect("first-open panic")?;}
  assert_eq!(count(&open(&p,false)?)?,8);
  let zero=d.path().join("zero.sqlite3");fs::write(&zero,[])?;assert!(open(&zero,true).is_err());assert_eq!(fs::metadata(&zero)?.len(),0);
  let blocked=d.path().join("directory.sqlite3");fs::create_dir(&blocked)?;assert!(open(&blocked,true).is_err());assert!(blocked.is_dir());Ok(())
 }
 #[test]fn concurrent_snapshots_cannot_prune_protection()->Result<()>{
  let d=tempfile::tempdir()?;let p=d.path().join("bank.sqlite3");let f=AtomicBool::new(false);run(&p,"open",&json!({}),&f)?;
  run(&p,"create",&json!({"record":record("original"),"now":"2026-11-24"}),&f)?;
  let c=open(&p,false)?;let protect=backup(&c,&p,true)?;
  let mut handles=vec![];for _ in 0..6{let q=p.clone();handles.push(std::thread::spawn(move||run(&q,"native_backup",&json!({}),&AtomicBool::new(false))));}
  for h in handles{let result=h.join().expect("snapshot panic")?;assert!(Path::new(result["path"].as_str().unwrap()).is_file());}
  assert!(protect.is_file());assert!(get(&Connection::open(&protect)?,"original",true)?.is_some());Ok(())
 }

}
