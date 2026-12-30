//! Experimental logical bank archive. Standard ZIP64, stored entries only.
//! Never execute SQL or extract paths supplied by an archive.
use super::*;
use std::io::{BufRead,BufReader,Read,Seek,SeekFrom,Write};
use rusqlite::types::{Value as SqlValue,ValueRef};
use zip::{ZipArchive,ZipWriter,CompressionMethod,write::SimpleFileOptions};
// Scoped per worker thread; normal unit/API calls have no observer.
// An event delivery failure never changes the archive result.
type Progress=Box<dyn Fn(&str,u64,Option<u64>)>;
thread_local!{static PROGRESS:std::cell::RefCell<Option<Progress>>=std::cell::RefCell::new(None);}
pub(super) fn with_progress<T>(progress:impl Fn(&str,u64,Option<u64>)+'static,work:impl FnOnce()->T)->T{
 struct Reset;impl Drop for Reset{fn drop(&mut self){PROGRESS.with(|p|{p.borrow_mut().take();});}}
 PROGRESS.with(|p|*p.borrow_mut()=Some(Box::new(progress)));let _reset=Reset;work()
}
fn progress(stage:&str,done:u64,total:Option<u64>){PROGRESS.with(|p|{if let Some(f)=p.borrow().as_ref(){f(stage,done,total);}});}
const CHUNK:usize=1024*1024;
const MAX_TOTAL:u64=128*1024*1024*1024;
const MAX_ENTRIES:u64=1_000_000;
const MAX_CENTRAL:u64=128*1024*1024;
const MAX_META:u64=384*1024*1024; // escaped legacy inline checkpoint, not a bulk buffer
const RESERVE:u64=64*1024*1024;
struct Table { name:&'static str, columns:&'static str, order:&'static str, width:usize }
const TABLES:&[Table]=&[
 Table{name:"meta",columns:"key,value",order:"key",width:2},
 Table{name:"tasks",columns:"id,number,revision,created_at,updated_at,body,search_text,signature",order:"id",width:8},
 Table{name:"assets",columns:"key,mime,sha256,size",order:"key",width:4},
 Table{name:"ink_vectors",columns:"key,ref,data",order:"key",width:3},
 Table{name:"task_assets",columns:"task_id,role,asset_key,suffix",order:"task_id,role",width:4},
 Table{name:"ink_raster_refs",columns:"attachment_key,asset_key,ref",order:"attachment_key,asset_key",width:3},
 Table{name:"ink_vector_refs",columns:"attachment_key,asset_key,ref",order:"attachment_key,asset_key",width:3},
 Table{name:"ink_recovery_raster_refs",columns:"draft_key,asset_key,ref",order:"draft_key,asset_key",width:3},
 Table{name:"ink_recovery_vector_refs",columns:"draft_key,asset_key,ref",order:"draft_key,asset_key",width:3},
];
fn opts()->SimpleFileOptions{SimpleFileOptions::default().compression_method(CompressionMethod::Stored).large_file(true)}
fn table_name(t:&Table)->String{format!("tables/{}.jsonl",t.name)}
fn hash_ok(s:&str)->bool{s.len()==64&&s.bytes().all(|b|b.is_ascii_digit()||matches!(b,b'a'..=b'f'))}
fn raster_name(key:&str,mime:&str,hash:&str,size:i64)->Result<String>{
 let ext=match mime{"image/png"=>"png","image/jpeg"=>"jpeg","image/webp"=>"webp",_=>bail!("ARCHIVE_RESOURCE: MIME")};
 ensure!(hash_ok(hash)&&key==format!("{mime}:{hash}")&&(1..=32*1024*1024).contains(&size),"ARCHIVE_RESOURCE: identity");
 Ok(format!("raster/{ext}/{hash}"))
}
fn checked_space(dir:&Path,bytes:u64)->Result<()>{
 ensure!(fs2::available_space(dir)? >= bytes.checked_add(RESERVE).context("ARCHIVE_LIMIT: space")?,"ARCHIVE_SPACE: недостаточно свободного места");
 Ok(())
}
fn row_limit(t:&Table)->u64{if t.name=="meta"{MAX_META}else{8*1024*1024}}
fn size(v:&Value,k:&str)->Result<u64>{v[k].as_u64().context("ARCHIVE_MANIFEST: integer")}
fn total_add(total:&mut u64,n:u64)->Result<()>{*total=total.checked_add(n).context("ARCHIVE_LIMIT: size overflow")?;ensure!(*total<=MAX_TOTAL,"ARCHIVE_LIMIT: size");Ok(())}
fn sum_table<W:Write>(c:&Connection,t:&Table,out:&mut W,f:&AtomicBool)->Result<Value>{
 let mut st=c.prepare(&format!("SELECT {} FROM {} ORDER BY {}",t.columns,t.name,t.order))?;
 let mut rows=st.query([])?;let mut digest=Sha256::new();let(mut count,mut bytes)=(0u64,0u64);
 while let Some(row)=rows.next()?{
  cancel(f)?;let mut fields=Vec::with_capacity(t.width);
  for i in 0..t.width{fields.push(match row.get_ref(i)?{
   ValueRef::Integer(x)=>json!(x),ValueRef::Text(x)=>json!(std::str::from_utf8(x)?),_=>bail!("ARCHIVE_ROW: unexpected SQLite type")
  });}
  let mut line=serde_json::to_vec(&fields)?;line.push(b'\n');
  ensure!(line.len() as u64<=row_limit(t),"ARCHIVE_LIMIT: row");
  count+=1;ensure!(count<=10*MAX_ENTRIES,"ARCHIVE_LIMIT: rows");total_add(&mut bytes,line.len() as u64)?;
  digest.update(&line);out.write_all(&line)?;
 }
 Ok(json!({"name":table_name(t),"rows":count,"bytes":bytes,"sha256":format!("{:x}",digest.finalize())}))
}
fn copy_hash<R:Read,W:Write>(input:&mut R,output:&mut W,expected:u64,f:&AtomicBool)->Result<String>{
 let mut buf=vec![0u8;CHUNK];let mut bytes=0u64;let mut hash=Sha256::new();
 loop{cancel(f)?;let n=input.read(&mut buf)?;if n==0{break;}bytes=bytes.checked_add(n as u64).context("ARCHIVE_LIMIT")?;
  ensure!(bytes<=expected,"ARCHIVE_SIZE: extra payload");hash.update(&buf[..n]);output.write_all(&buf[..n])?;
 }
 ensure!(bytes==expected,"ARCHIVE_SIZE: truncated payload");Ok(format!("{:x}",hash.finalize()))
}
fn write_archive(c:&Connection,file:&mut fs::File,f:&AtomicBool)->Result<Value>{
 let mut zip=ZipWriter::new(file);let mut tables=Vec::new();let(mut bytes,mut raster_count,mut raster_bytes)=(0u64,0u64,0u64);
 for (i,t) in TABLES.iter().enumerate(){cancel(f)?;progress(&format!("export-{}",t.name),i as u64,Some(TABLES.len() as u64));zip.start_file(table_name(t),opts())?;let d=sum_table(c,t,&mut zip,f)?;total_add(&mut bytes,size(&d,"bytes")?)?;tables.push(d);}
 let mut st=c.prepare("SELECT rowid,key,mime,sha256,size FROM assets ORDER BY key")?;
 let mut q=st.query([])?;
 while let Some(row)=q.next()?{
  cancel(f)?;let (id,key,mime,hash,len):(i64,String,String,String,i64)=(row.get(0)?,row.get(1)?,row.get(2)?,row.get(3)?,row.get(4)?);
  let name=raster_name(&key,&mime,&hash,len)?;raster_count+=1;ensure!(raster_count+TABLES.len() as u64+1<=MAX_ENTRIES,"ARCHIVE_LIMIT: entries");
  total_add(&mut bytes,len as u64)?;total_add(&mut raster_bytes,len as u64)?;
  zip.start_file(name,opts())?;
  let mut blob=c.blob_open("main","assets","bytes",id,true)?;
  ensure!(copy_hash(&mut blob,&mut zip,len as u64,f)?==hash,"ARCHIVE_CHECKSUM: stored raster");progress("export-raster",raster_bytes,None);
 }
 let manifest=json!({"format":"quantum-office-bank-zip","version":1,"scope":"bank","schema":4,"tables":tables,
  "rasterCount":raster_count,"rasterBytes":raster_bytes,"payloadBytes":bytes,"tasks":count(c)?,"sequence":meta(c,"sequence")?});
 zip.start_file("manifest.json",opts())?;zip.write_all(&serde_json::to_vec(&manifest)?)?;
 zip.finish()?.sync_all()?;Ok(manifest)
}
// The ZIP library's name map can collapse duplicate central records. Check the
// standard directory structure and count before asking it to allocate metadata.
// Only single-disk, no-comment archives with ordinary/ZIP64 end records are v1.
fn le16(x:&[u8])->u16{u16::from_le_bytes(x.try_into().unwrap())}
fn le32(x:&[u8])->u32{u32::from_le_bytes(x.try_into().unwrap())}
fn le64(x:&[u8])->u64{u64::from_le_bytes(x.try_into().unwrap())}
fn at(file:&mut fs::File,offset:u64,buf:&mut[u8])->Result<()>{file.seek(SeekFrom::Start(offset))?;file.read_exact(buf)?;Ok(())}
fn directory(file:&mut fs::File)->Result<(u64,u64)>{
 let len=file.metadata()?.len();ensure!((22..=MAX_TOTAL+MAX_CENTRAL+CHUNK as u64).contains(&len),"ARCHIVE_LIMIT: file");
 let mut end=[0u8;22];at(file,len-22,&mut end)?;
 ensure!(&end[..4]==b"PK\x05\x06"&&end[4..8]==[0;4]&&end[20..22]==[0;2],"ARCHIVE_ZIP: end record");
 let (n1,n2)=(le16(&end[8..10]),le16(&end[10..12]));ensure!(n1==n2,"ARCHIVE_ZIP: multidisk");
 let (mut entries,mut bytes,mut offset,mut boundary)=(n2 as u64,le32(&end[12..16]) as u64,le32(&end[16..20]) as u64,len-22);
 if entries==u16::MAX as u64||bytes==u32::MAX as u64||offset==u32::MAX as u64{
  ensure!(len>=98,"ARCHIVE_ZIP: ZIP64 length");let mut loc=[0u8;20];at(file,len-42,&mut loc)?;
  ensure!(&loc[..4]==b"PK\x06\x07"&&loc[4..8]==[0;4]&&le32(&loc[16..20])==1,"ARCHIVE_ZIP: ZIP64 locator");
  boundary=le64(&loc[8..16]);ensure!(boundary.checked_add(56)==Some(len-42),"ARCHIVE_ZIP: ZIP64 location");
  let mut e=[0u8;56];at(file,boundary,&mut e)?;
  ensure!(&e[..4]==b"PK\x06\x06"&&le64(&e[4..12])==44&&e[16..24]==[0;8]&&le64(&e[24..32])==le64(&e[32..40]),"ARCHIVE_ZIP: ZIP64 record");
  let (nn,bb,oo)=(le64(&e[32..40]),le64(&e[40..48]),le64(&e[48..56]));
  ensure!((entries==u16::MAX as u64||entries==nn)&&(bytes==u32::MAX as u64||bytes==bb)&&(offset==u32::MAX as u64||offset==oo),"ARCHIVE_ZIP: conflicting directory");
  entries=nn;bytes=bb;offset=oo;
 }
 ensure!((1..=MAX_ENTRIES).contains(&entries)&&bytes<=MAX_CENTRAL&&offset.checked_add(bytes)==Some(boundary),"ARCHIVE_ZIP: directory bounds");
 let mut cursor=offset;let mut header=[0u8;46];
 for _ in 0..entries{
  ensure!(cursor.checked_add(46).is_some_and(|x|x<=boundary),"ARCHIVE_ZIP: central header");at(file,cursor,&mut header)?;
  ensure!(&header[..4]==b"PK\x01\x02"&&le16(&header[10..12])==0&&le16(&header[8..10])&1==0&&le16(&header[34..36])==0,"ARCHIVE_ZIP: stored single disk only");
  let name=le16(&header[28..30]) as u64;let extra=le16(&header[30..32]) as u64;let comment=le16(&header[32..34]) as u64;
  ensure!((1..=128).contains(&name)&&extra<=1024&&comment==0,"ARCHIVE_ZIP: name or extra bounds");
  cursor=cursor.checked_add(46+name+extra).context("ARCHIVE_ZIP: overflow")?;
 }
 ensure!(cursor==boundary,"ARCHIVE_ZIP: unexpected central records");Ok((entries,offset))
}
fn open_archive(mut file:fs::File)->Result<ZipArchive<fs::File>>{
 let(entries,central)=directory(&mut file)?;file.seek(SeekFrom::Start(0))?;
 let mut z=ZipArchive::new(file)?;
 ensure!(z.len() as u64==entries&&z.offset()==0&&z.central_directory_start()==central,"ARCHIVE_ZIP: duplicate or hidden records");
 let mut spans=Vec::with_capacity(z.len());let mut total=0;
 for i in 0..z.len(){
  let e=z.by_index(i)?;let name=e.name();
  let allowed=name=="manifest.json"||TABLES.iter().any(|t|table_name(t)==name)||
   ["raster/png/","raster/jpeg/","raster/webp/"].iter().any(|p|name.strip_prefix(*p).is_some_and(hash_ok));
  ensure!(allowed&&e.is_file()&&!e.encrypted()&&e.compression()==CompressionMethod::Stored&&e.compressed_size()==e.size(),"ARCHIVE_ZIP: entry not allowed");
  total_add(&mut total,e.size())?;
  let start=e.header_start();let data=e.data_start();let end=data.checked_add(e.size()).context("ARCHIVE_ZIP: overflow")?;
  ensure!(start<data&&end<=central,"ARCHIVE_ZIP: local entry bounds");spans.push((start,end));
 }
 spans.sort_unstable();ensure!(spans.windows(2).all(|p|p[0].1<=p[1].0),"ARCHIVE_ZIP: overlapping entries");Ok(z)
}
fn read_manifest(z:&mut ZipArchive<fs::File>)->Result<Value>{
 let mut entry=z.by_name("manifest.json")?;ensure!(entry.size()<=64*1024,"ARCHIVE_MANIFEST: size");
 let mut raw=Vec::new();entry.read_to_end(&mut raw)?;drop(entry);let m:Value=serde_json::from_slice(&raw)?;
 ensure!(serde_json::to_vec(&m)?==raw,"ARCHIVE_MANIFEST: noncanonical or duplicate keys");
 ensure!(m.as_object().map(|o|o.len())==Some(10)&&m["format"]=="quantum-office-bank-zip"&&m["version"]==1&&m["scope"]=="bank"&&matches!(m["schema"].as_i64(),Some(4|6)),"ARCHIVE_MANIFEST: version");
 let list=m["tables"].as_array().context("ARCHIVE_MANIFEST: tables")?;
 ensure!(list.len()==TABLES.len(),"ARCHIVE_MANIFEST: tables");
 let mut bytes=size(&m,"rasterBytes")?;ensure!(bytes<=MAX_TOTAL,"ARCHIVE_LIMIT");
 for(t,d)in TABLES.iter().zip(list){
  ensure!(d.as_object().map(|o|o.len())==Some(4)&&d["name"]==table_name(t)&&hash_ok(s(d,"sha256")?)&&size(d,"rows")?<=10*MAX_ENTRIES,"ARCHIVE_MANIFEST: table descriptor");
  total_add(&mut bytes,size(d,"bytes")?)?;
 }
 ensure!(bytes==size(&m,"payloadBytes")?&&size(&m,"rasterCount")?.checked_add(TABLES.len() as u64+1)==Some(z.len() as u64)&&size(&m,"tasks")?<=10*MAX_ENTRIES&&size(&m,"sequence")?<=999_999_999,"ARCHIVE_MANIFEST: totals");
 Ok(m)
}
fn read_table(c:&Connection,z:&mut ZipArchive<fs::File>,t:&Table,d:&Value,f:&AtomicBool)->Result<()>{
 let entry=z.by_name(&table_name(t))?;let declared=size(d,"bytes")?;
 ensure!(entry.size()==declared,"ARCHIVE_SIZE: table");
 let mut input=BufReader::with_capacity(CHUNK,entry);let mut hash=Sha256::new();let(mut bytes,mut rows)=(0u64,0u64);
 let sql=if t.name=="assets"{"INSERT INTO assets(key,mime,sha256,size,bytes) VALUES(?1,?2,?3,?4,zeroblob(?4))".into()}
  else{format!("INSERT INTO {}({}) VALUES({})",t.name,t.columns,vec!["?";t.width].join(","))};
 let mut st=c.prepare(&sql)?;let mut line=Vec::new();
 loop{
  cancel(f)?;line.clear();let got=input.by_ref().take(row_limit(t)+1).read_until(b'\n',&mut line)?;
  if got==0{break;}ensure!(got as u64<=row_limit(t)&&line.last()==Some(&b'\n'),"ARCHIVE_ROW: length");
  total_add(&mut bytes,got as u64)?;rows+=1;ensure!(bytes<=declared&&rows<=size(d,"rows")?,"ARCHIVE_SIZE: table rows");
  hash.update(&line);let fields:Vec<Value>=serde_json::from_slice(&line)?;ensure!(fields.len()==t.width,"ARCHIVE_ROW: columns");
  if t.name=="assets"{raster_name(fields[0].as_str().context("key")?,fields[1].as_str().context("mime")?,fields[2].as_str().context("hash")?,fields[3].as_i64().context("size")?)?;}
  let args=fields.into_iter().map(|x|match x{Value::String(s)=>Ok(SqlValue::Text(s)),Value::Number(n)=>Ok(SqlValue::Integer(n.as_i64().context("ARCHIVE_ROW: integer")?)),_=>bail!("ARCHIVE_ROW: type")}).collect::<Result<Vec<_>>>()?;
  st.execute(params_from_iter(args.iter()))?;
 }
 ensure!(rows==size(d,"rows")?&&bytes==declared&&format!("{:x}",hash.finalize())==s(d,"sha256")?,"ARCHIVE_CHECKSUM: table {}",t.name);Ok(())
}
// Match JS InkContract.canonical (UTF-16 key ordering and ECMAScript number spelling).
fn js_digest(v:&Value)->Result<String>{
 fn emit(v:&Value,h:&mut Sha256)->Result<()>{
  match v{
   Value::Array(a)=>{h.update(b"[");for(i,x)in a.iter().enumerate(){if i>0{h.update(b",");}emit(x,h)?;}h.update(b"]");}
   Value::Object(o)=>{let mut fields=o.iter().collect::<Vec<_>>();fields.sort_by(|a,b|a.0.encode_utf16().cmp(b.0.encode_utf16()));h.update(b"{");for(i,(k,x))in fields.into_iter().enumerate(){if i>0{h.update(b",");}h.update(serde_json::to_string(k)?.as_bytes());h.update(b":");emit(x,h)?;}h.update(b"}");}
   Value::Number(n)=>{let x=n.as_f64().context("ARCHIVE_NUMBER")?;ensure!(x.is_finite(),"ARCHIVE_NUMBER");if x==0.0{h.update(b"0");}else{h.update(ryu_js::Buffer::new().format_finite(x).as_bytes());}}
   _=>h.update(serde_json::to_string(v)?.as_bytes()),
  }Ok(())
 }
 let mut h=Sha256::new();emit(v,&mut h)?;Ok(format!("{:x}",h.finalize()))
}
fn bounded(v:&Value,min:f64,max:f64)->bool{v.as_f64().is_some_and(|x|x.is_finite()&&x>=min&&x<=max)}
fn ink_id(v:&Value,ids:&mut std::collections::BTreeSet<String>)->Result<()>{
 let id=v.as_str().context("ARCHIVE_INK: id")?;
 ensure!(!id.is_empty()&&id.len()<=100&&id.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_'||b==b'-')&&ids.insert(id.to_owned()),"ARCHIVE_INK: id");
 Ok(())
}
#[path="bank_ink_solids.rs"] mod bank_ink_solids;
#[path="bank_ink_geometry2d.rs"] mod bank_ink_geometry2d;
fn points_ok(points:&Value,shape:bool)->bool{
 points.as_array().is_some_and(|p|!p.is_empty()&&(!shape||p.len()==2)&&p.iter().all(|v|v.as_array().is_some_and(|xy|xy.len()==2&&bounded(&xy[0],0.,210.)&&bounded(&xy[1],0.,297.))))
}
fn ink_color(v:&Value)->bool{v.as_str().is_some_and(|s|s.len()==7&&s.starts_with('#')&&s.as_bytes()[1..].iter().all(|b|b.is_ascii_hexdigit()))}
fn model_check(ink:&Value)->Result<()>{
 let version=n(ink,"version")?;ensure!((1..=3).contains(&version),"ARCHIVE_INK: model version");
 let pages=ink["pages"].as_array().context("ARCHIVE_INK: pages")?;ensure!(!pages.is_empty()&&pages.len()<=100,"ARCHIVE_INK: pages");
 let mut ids=std::collections::BTreeSet::new();
 for page in pages{
  ink_id(&page["id"],&mut ids)?;ensure!(page["grid"].is_boolean(),"ARCHIVE_INK: grid");
  if let Some(style)=page.get("inkPaperStyle"){
   ensure!(matches!(style["kind"].as_str(),Some("blank"|"grid"|"ruled"|"dots"|"millimetre"|"color"))&&ink_color(&style["ink"])&&ink_color(&style["background"])&&bounded(&style["step"],1.,50.)&&bounded(&style["weight"],0.05,2.)&&bounded(&style["alpha"],0.,1.)&&(style["kind"]!="millimetre"||style["step"].as_f64()==Some(1.))&&(style["kind"]!="blank"||style["background"].as_str().is_some_and(|c|c.eq_ignore_ascii_case("#ffffff"))),"ARCHIVE_INK: paper style");
  }
  for stroke in page["strokes"].as_array().context("ARCHIVE_INK: strokes")?{
   ink_id(&stroke["id"],&mut ids)?;
   if let Some(group)=stroke.get("groupId"){
    ensure!(version==3,"ARCHIVE_INK: group version");
    ink_id(group,&mut std::collections::BTreeSet::new())?;
   }
   match s(stroke,"tool")?{
    tool @ ("pencil"|"brush"|"nib"|"flat"|"inkPen")=>{
     ensure!(version==3&&(stroke["profile"]==format!("{tool}-v1")||matches!(tool,"brush"|"nib")&&stroke["profile"]==format!("{tool}-v2"))&&ink_color(&stroke["color"])&&bounded(&stroke["widthMm"],0.1,25.)&&bounded(&stroke["captureScale"],0.01,100.)&&points_ok(&stroke["points"],false),"ARCHIVE_INK: pen profile");
     ensure!(bounded(&stroke["opacity"],0.05,1.)&&bounded(&stroke["angle"],0.,360.)&&stroke["pressure"].as_array().is_some_and(|p|p.len()==stroke["points"].as_array().unwrap().len()&&p.iter().all(|v|bounded(v,0.,1.))),"ARCHIVE_INK: pen pressure");
    },
    "shape" if stroke["shape"]=="art"=>{
     let kind=s(stroke,"kind")?;
     let closed=matches!(kind,"rectangle"|"ellipse"|"triangle"|"rightTriangle"|"circle"|"roundRect"|"polygon"|"geometry2d");
     ensure!(version==3&&ink_color(&stroke["color"])&&ink_color(&stroke["second"])&&stroke.get("fill").is_some()&&(stroke["fill"].is_null()||closed&&ink_color(&stroke["fill"]))&&bounded(&stroke["widthMm"],0.1,25.)&&points_ok(&stroke["points"],false),"ARCHIVE_INK: art");
     let count=stroke["points"].as_array().unwrap().len();
     let valid=match kind {
      "solid3d"=>bank_ink_solids::valid_solid(stroke),
      "geometry2d"=>bank_ink_geometry2d::valid_geometry2d(stroke),
      "line"|"arrow"|"doubleArrow"=>count==2,
      "circle"|"ellipse"|"rectangle"|"roundRect"=>count==4,
      "polygon"=>(3..=128).contains(&count),
      "polyline"=>(2..=128).contains(&count),
      "triangle"|"rightTriangle"|"arc"|"curve"|"angle"|"rightAngle"=>count==3,
      _=>false,
     };
     ensure!(valid&&matches!(s(stroke,"lineStyle")?,"solid"|"dash"|"dot"|"dashDot")&&matches!(s(stroke,"head")?,"open"|"solid"|"bar")&&matches!(s(stroke,"paint")?,"solid"|"diagonal"|"cross"|"horizontal"|"vertical"|"linear"|"radial"),"ARCHIVE_INK: shape profile");
     ensure!(bounded(&stroke["opacity"],0.05,1.)&&bounded(&stroke["fillAlpha"],0.,1.)&&bounded(&stroke["angle"],0.,360.)&&bounded(&stroke["spacing"],0.5,20.)&&bounded(&stroke["hatchWidth"],0.05,4.),"ARCHIVE_INK: shape style");
    },
    "pen"|"marker"=>{
     let marker=stroke["tool"]=="marker";let profile=if marker{"shared-smooth-centerline-v1"}else{"adaptive-pen-v1"};
     let exact=!marker&&version==3&&matches!(stroke["profile"].as_str(),Some("formula-pen-v1"|"pressure-pen-v1"));
     if exact{
      if let Some(p)=stroke.get("pressure"){ensure!(p.as_array().is_some_and(|p|stroke["points"].as_array().is_some_and(|pts|p.len()==pts.len())&&p.iter().all(|v|bounded(v,0.,1.))),"ARCHIVE_INK: pressure values");}
      else{ensure!(stroke["profile"]!="pressure-pen-v1","ARCHIVE_INK: missing pressure");}
     }
     ensure!((stroke["profile"]==profile||exact)&&ink_color(&stroke["color"])&&bounded(&stroke["widthMm"],0.1,25.)&&bounded(&stroke["captureScale"],0.01,100.)&&points_ok(&stroke["points"],false),"ARCHIVE_INK: stroke");
     if let Some(o)=stroke.get("opacity"){ensure!(marker&&bounded(o,0.05,1.),"ARCHIVE_INK: opacity");}
    },
    "shape"=>{
     let kind=s(stroke,"shape")?;let closed=matches!(kind,"rectangle"|"ellipse"|"triangle"|"rightTriangle");
     ensure!(version>=2&&(closed||matches!(kind,"line"|"arrow"|"doubleArrow"))&&ink_color(&stroke["color"])&&stroke.get("fill").is_some()&&(stroke["fill"].is_null()||closed&&ink_color(&stroke["fill"]))&&bounded(&stroke["widthMm"],0.1,25.)&&points_ok(&stroke["points"],true),"ARCHIVE_INK: shape");
     if let Some(l)=stroke.get("lineStyle"){ensure!(matches!(l.as_str(),Some("solid"|"dash"|"dot")),"ARCHIVE_INK: line style");}
    },
    "image"=>{
     ensure!(version==3&&stroke.as_object().map(|o|o.len())==Some(if stroke.get("groupId").is_some(){10}else{9}),"ARCHIVE_INK: image fields");let r=&stroke["resource"];ink_ref(r)?;ensure!(r.as_object().map(|o|o.len())==Some(7),"ARCHIVE_INK: resource fields");
     let crop=&stroke["crop"];ensure!(crop.as_object().map(|o|o.len())==Some(4)&&["left","right","top","bottom"].iter().all(|k|bounded(&crop[*k],0.,1.)),"ARCHIVE_INK: crop");
     let cw=crop["right"].as_f64().unwrap()-crop["left"].as_f64().unwrap();let ch=crop["bottom"].as_f64().unwrap()-crop["top"].as_f64().unwrap();
     ensure!(cw>=0.001&&ch>=0.001&&bounded(&stroke["x"],-1200.,1200.)&&bounded(&stroke["y"],-1200.,1200.)&&bounded(&stroke["width"],0.01,1200.)&&bounded(&stroke["height"],0.01,1200.)&&bounded(&stroke["rotation"],0.,360.)&&stroke["rotation"].as_f64()!=Some(360.),"ARCHIVE_INK: image geometry");
     let w=stroke["width"].as_f64().unwrap();let h=stroke["height"].as_f64().unwrap();
     let expected=r["width"].as_f64().unwrap()*cw/(r["height"].as_f64().unwrap()*ch);
     ensure!(((w/h)/expected).ln().abs()<=1e-7,"ARCHIVE_INK: image aspect");
     let angle=stroke["rotation"].as_f64().unwrap().to_radians();let (sin,cos)=angle.sin_cos();let dx=stroke["x"].as_f64().unwrap()+w/2.-105.;let dy=stroke["y"].as_f64().unwrap()+h/2.-148.5;
     ensure!(dx.abs()<105.+w/2.*cos.abs()+h/2.*sin.abs()&&dy.abs()<148.5+w/2.*sin.abs()+h/2.*cos.abs()&&(dx*cos+dy*sin).abs()<w/2.+105.*cos.abs()+148.5*sin.abs()&&(-dx*sin+dy*cos).abs()<h/2.+105.*sin.abs()+148.5*cos.abs(),"ARCHIVE_INK: image outside sheet");
    },
    _=>bail!("ARCHIVE_INK: unknown tool")
   }
  }
 }
 Ok(())
}
#[cfg(test)]
mod ink01_validation_tests {
 use super::*;
 use serde_json::json;
 fn page(s:Value)->Value{json!({"version":3,"pages":[{"id":"p","grid":true,"strokes":[s]}]})}
 fn pen()->Value{json!({"tool":"pen","profile":"formula-pen-v1","id":"s","color":"#000000","widthMm":0.4,"captureScale":5.5,"points":[[12.,18.],[12.1,18.]]})}
 #[test] fn native_ink01_capture_profiles() {
  let mut m=page(pen());assert!(model_check(&m).is_ok());
  m["pages"][0]["strokes"][0]["profile"]=json!("pressure-pen-v1");assert!(model_check(&m).is_err());
  m["pages"][0]["strokes"][0]["pressure"]=json!([0.3,0.8]);assert!(model_check(&m).is_ok());
  m["pages"][0]["strokes"][0]["pressure"]=json!([0.3]);assert!(model_check(&m).is_err());
  m["pages"][0]["strokes"][0]["pressure"]=json!([0.3,2.0]);assert!(model_check(&m).is_err());
  let mut v=page(pen());v["version"]=json!(2);assert!(model_check(&v).is_err());
  v["pages"][0]["strokes"][0]["profile"]=json!("adaptive-pen-v1");assert!(model_check(&v).is_ok());
 }
 #[test] fn native_ink01_geometry_fields_and_paper() {
  let art=json!({"id":"g","tool":"shape","shape":"art","kind":"geometry2d","geom":{"type":"square","sides":4,"angle":45,"inner":0.5,"labels":[],"marked":[],"caption":"","derived":[]},"points":[[10,12],[50,12],[50,52],[10,52]],"color":"#113255","fill":"#ffffff","widthMm":0.4,"lineStyle":"solid","head":"open","paint":"solid","second":"#000000","opacity":1,"fillAlpha":0.5,"angle":45,"spacing":3,"hatchWidth":0.25});
  let mut m=page(art);assert!(model_check(&m).is_ok());
  m["pages"][0]["inkPaperStyle"]=json!({"kind":"millimetre","step":1,"weight":0.1,"alpha":0.5,"ink":"#336699","background":"#ffffff"});assert!(model_check(&m).is_ok());
  m["pages"][0]["inkPaperStyle"]["step"]=json!(5);assert!(model_check(&m).is_err());m["pages"][0]["inkPaperStyle"]["step"]=json!(1);
  m["pages"][0]["strokes"][0]["points"][2][0]=json!(48);assert!(model_check(&m).is_err());m["pages"][0]["strokes"][0]["points"][2][0]=json!(50);
  m["pages"][0]["strokes"][0]["geom"]["type"]=json!("polygon");
  m["pages"][0]["strokes"][0]["points"]=json!([[10,10],[15,11],[18,16],[13,17],[9,14]]);assert!(model_check(&m).is_ok());
  m["pages"][0]["strokes"][0]["points"]=json!([[10,10],[15,11]]);assert!(model_check(&m).is_err());
  m["pages"][0]["strokes"][0]["points"]=Value::Array((0..17).map(|i|json!([10+i,12])).collect());assert!(model_check(&m).is_err());
  m["pages"][0]["strokes"][0]["geom"]["type"]=json!("bogus");assert!(model_check(&m).is_err());
 }
}
fn attachment_check(a:&Value)->Result<()>{
 ensure!(a["kind"]=="quantum-ink-attachment"&&matches!(a["version"].as_i64(),Some(2|3))&&a["unit"]=="mm"&&a["paper"]=="A4-portrait"&&n(a,"revision")?>0,"ARCHIVE_INK: shape");
 for key in ["bankId","taskId","born","generation"]{let v=s(a,key)?;ensure!(!v.is_empty()&&v.len()<=100,"ARCHIVE_INK: identity");}
 let pages=a["ink"]["pages"].as_array().context("ARCHIVE_INK: pages")?;let layout=a["layout"].as_array().context("ARCHIVE_INK: layout")?;
 ensure!(!layout.is_empty()&&layout.len()<=pages.len()&&pages.len()<=100,"ARCHIVE_INK: layout count");
 model_check(&a["ink"])?;ensure!((a["ink"]["version"]==3)==(a["version"]==3),"ARCHIVE_INK: model version mismatch");
 for(i,p)in layout.iter().enumerate(){
  ensure!(p["pageId"]==pages[i]["id"]&&p["markup"].is_string()&&hash_ok(s(p,"cssHash")?),"ARCHIVE_INK: layout witness");
  ensure!(p["lines"].as_array().is_some_and(|lines|lines.iter().all(|v|v.as_array().is_some_and(|x|x.len()==4&&x.iter().all(|n|n.as_f64().is_some_and(f64::is_finite)))))&&p["boxes"].as_array().is_some_and(|boxes|boxes.iter().all(|v|v.as_array().is_some_and(|x|x.len()==5&&x[0].is_string()&&x[1..].iter().all(|n|n.as_f64().is_some_and(f64::is_finite))))),"ARCHIVE_INK: layout coordinates");
 }
 let mut body=a.clone();body.as_object_mut().context("ARCHIVE_INK")?.remove("sha256");
 ensure!(js_digest(&body)?==s(a,"sha256")?&&js_digest(&a["source"])?==s(a,"sourceHash")?,"ARCHIVE_CHECKSUM: Ink attachment");
 ink_refs(a)?;Ok(())
}
pub(super) fn validate_bank(c:&Connection,f:&AtomicBool,portable:bool)->Result<()>{
 ensure!(catalogue_enabled(c)?&&c.query_row("PRAGMA integrity_check",[],|r|r.get::<_,String>(0))?=="ok","ARCHIVE_SQLITE: integrity");
 ensure!(c.query_row("SELECT count(*) FROM pragma_foreign_key_check",[],|r|r.get::<_,i64>(0))?==0,"ARCHIVE_SQLITE: foreign keys");
 let seq=meta(c,"sequence")?.as_i64().context("ARCHIVE_SEQUENCE")?;
 ensure!((0..=999_999_999).contains(&seq)&&next(c)?==seq&&gen(c)?>=0,"ARCHIVE_SEQUENCE");
 let bank=optional_meta(c,"inkBank")?;
 let legacy=optional_meta(c,"legacyMigration")?;let backup=optional_meta(c,"legacyBackup")?;
 if legacy["state"]=="complete"{
  let raw=s(&backup,"raw")?;ensure!(backup["hash"]==legacy["hash"]&&s(&backup,"hash")?==format!("{:08x}",raw.encode_utf16().fold(2166136261u32,|h,x|(h^u32::from(x)).wrapping_mul(16777619))),"ARCHIVE_LEGACY: migration checksum");
 }
 let org=organization(c)?;if !org.is_null(){for id in organization_ids(&org)?{ensure!(get(c,id,false)?.is_some(),"ARCHIVE_ORGANIZATION: missing task");}}
 let mut st=c.prepare("SELECT id,number,revision,created_at,updated_at,body,search_text,signature FROM tasks ORDER BY id")?;
 let mut rows=st.query([])?;
 while let Some(row)=rows.next()?{
  cancel(f)?;let (id,num,rev,born,updated,raw,search,sig):(String,i64,i64,String,String,String,String,String)=(row.get(0)?,row.get(1)?,row.get(2)?,row.get(3)?,row.get(4)?,row.get(5)?,row.get(6)?,row.get(7)?);
  let task:Value=serde_json::from_str(&raw)?;ensure!(task["id"]==id&&task["bankNumber"]==num&&task["revision"]==rev&&task["createdAt"]==born&&task["updatedAt"]==updated&&task["task"]["image"]=="","ARCHIVE_TASK: row identity");
  record_years(&task)?;if portable{ensure!(search.is_empty()&&sig.is_empty(),"ARCHIVE_TASK: browser derived placeholders");}else{ensure!(search_text(&task,num)?==search&&signature(&task,&asset_identity(c,&id)?)==sig,"ARCHIVE_TASK: derived fields");}
  let mut expected=std::collections::BTreeMap::new();let image=asset_identity(c,&id)?;
  if !image.is_null(){expected.insert("image".to_owned(),image);}
  else{ensure!(task["task"]["figure"]!="image","ARCHIVE_TASK: missing figure");}
  if let Some(items)=task["task"]["illustrations"].as_array(){for(i,item)in items.iter().enumerate(){if item["kind"]=="image"{
   let a=&item["asset"];expected.insert(format!("illustration-{i}"),json!([s(a,"key")?,s(a,"suffix")?]));
   if let Some(original)=item.get("illustration"){let a=&original["asset"];expected.insert(format!("original-{i}"),json!([s(a,"key")?,s(a,"suffix")?]));}
  }}}
  let mut links=c.prepare("SELECT role,asset_key,suffix FROM task_assets WHERE task_id=?")?;
  let actual=links.query_map([&id],|r|Ok((r.get::<_,String>(0)?,json!([r.get::<_,String>(1)?,r.get::<_,String>(2)?]))))?.collect::<rusqlite::Result<std::collections::BTreeMap<_,_>>>()?;
  ensure!(expected==actual,"ARCHIVE_TASK: asset links");
  if let Some(g)=task["inkGeneration"].as_str(){
   let a=meta(c,&ink_key(g,n(&task,"inkRevision")?))?;
   ensure!(a["taskId"]==id&&a["born"]==born&&a["generation"]==g&&a["revision"]==task["inkRevision"]&&a["bankId"]==bank,"ARCHIVE_INK: current pin");
  }else{ensure!(task["inkRevision"].is_null(),"ARCHIVE_INK: incomplete pin");}
 }
 let mut st=c.prepare("SELECT key,value FROM meta WHERE key LIKE 'ink:%' ORDER BY key")?;let mut q=st.query([])?;let mut ref_count=0i64;
 while let Some(row)=q.next()?{
  cancel(f)?;let key:String=row.get(0)?;let a:Value=serde_json::from_str(&row.get::<_,String>(1)?)?;attachment_check(&a)?;
  let rev=n(&a,"revision")?;let g=s(&a,"generation")?;
  ensure!(!bank.is_null()&&a["bankId"]==bank&&key==ink_key(g,rev),"ARCHIVE_INK: history identity");
  if rev>1{let prev=meta(c,&ink_key(g,rev-1))?;ensure!(prev["bankId"]==a["bankId"]&&prev["taskId"]==a["taskId"]&&prev["born"]==a["born"],"ARCHIVE_INK: history gap");}
  let refs=ink_refs(&a)?;let mut actual=InkRefs::new();
  for(table,kind)in [("ink_raster_refs","raster"),("ink_vector_refs","vector")]{let mut st=c.prepare(&format!("SELECT asset_key,ref FROM {table} WHERE attachment_key=?"))?;let mut rs=st.query([&key])?;
   while let Some(r)=rs.next()?{let k:String=r.get(0)?;let v:Value=serde_json::from_str(&r.get::<_,String>(1)?)?;ensure!(v["kind"]==kind&&actual.insert(k,v).is_none(),"ARCHIVE_INK: ref");}
  }
  ensure!(actual==refs,"ARCHIVE_INK: history refs");ref_count+=refs.len() as i64;
 }
 ensure!(c.query_row("SELECT (SELECT count(*) FROM ink_raster_refs)+(SELECT count(*) FROM ink_vector_refs)",[],|r|r.get::<_,i64>(0))?==ref_count,"ARCHIVE_INK: orphan history refs");
 recovery_validate_index(c,f,false)?;
 let mut st=c.prepare("SELECT key,value FROM meta WHERE key LIKE 'inkRecovery:%'")?;let mut q=st.query([])?;
 while let Some(row)=q.next()?{cancel(f)?;let key:String=row.get(0)?;let e:Value=serde_json::from_str(&row.get::<_,String>(1)?)?;let d=recovery_body(key.strip_prefix("inkRecovery:").context("ARCHIVE_DRAFT")?,&e)?;let a=&d["inkDraft"]["record"];attachment_check(a)?;
  if e["format"]!="refs-v1"{ink_verify_entries(&ink_refs(a)?,&d["inkDraft"]["resources"])?;}
 }
 // Stored asset bytes were streamed and hashed already. Independently validate
 // their metadata and every ref, decode each distinct referenced raster once.
 let mut st=c.prepare("SELECT key,mime,sha256,size,bytes FROM assets ORDER BY key")?;let mut q=st.query([])?;
 while let Some(row)=q.next()?{
  cancel(f)?;let(key,mime,hash,len,bytes):(String,String,String,i64,Vec<u8>)=(row.get(0)?,row.get(1)?,row.get(2)?,row.get(3)?,row.get(4)?);
  raster_name(&key,&mime,&hash,len)?;ensure!(sha(&bytes)==hash&&bytes.len() as i64==len,"ARCHIVE_CHECKSUM: raster");
  let mut st=c.prepare("SELECT ref FROM ink_raster_refs WHERE asset_key=?1 UNION SELECT ref FROM ink_recovery_raster_refs WHERE asset_key=?1")?;let mut rs=st.query([&key])?;let mut first:Option<Value>=None;
  while let Some(r)=rs.next()?{let v:Value=serde_json::from_str(&r.get::<_,String>(0)?)?;ink_ref(&v)?;ensure!(v["key"]==key&&v["mime"]==mime&&v["sha256"]==hash&&v["size"]==len,"ARCHIVE_RESOURCE: raster ref");if let Some(ref old)=first{ensure!(old==&v,"ARCHIVE_RESOURCE: conflicting refs");}else{ink_validate_raster_bytes(&v,&bytes)?;first=Some(v);}}
 }
 let mut st=c.prepare("SELECT key,ref,data FROM ink_vectors ORDER BY key")?;let mut q=st.query([])?;
 while let Some(row)=q.next()?{cancel(f)?;let(key,raw,data):(String,String,String)=(row.get(0)?,row.get(1)?,row.get(2)?);let r:Value=serde_json::from_str(&raw)?;ink_ref(&r)?;ensure!(r["key"]==key&&r["kind"]=="vector","ARCHIVE_VECTOR: key");ink_vector_payload(&r,&data)?;
  let mut st=c.prepare("SELECT ref FROM ink_vector_refs WHERE asset_key=?1 UNION SELECT ref FROM ink_recovery_vector_refs WHERE asset_key=?1")?;let mut rs=st.query([&key])?;while let Some(v)=rs.next()?{ensure!(serde_json::from_str::<Value>(&v.get::<_,String>(0)?)?==r,"ARCHIVE_VECTOR: ref");}
 }
 Ok(())
}
// Exact whitelist of InkContract.condition, without normalizing history.
fn catalogue_condition(task:&Value)->Result<Value>{
 let mut out=serde_json::Map::new();
 for k in ["id","type","prompt","choices","matching","figure","position","figureWidth","figureWidthMode","graph","diagram","image","publishing"]{
  if let Some(v)=task.get(k){out.insert(k.into(),v.clone());}
 }
 if let Some(p)=out.get_mut("publishing").and_then(Value::as_object_mut){
  if let Some(t)=p.get("tables").filter(|v|!v.is_null()&&*v!=false&&*v!=0&&*v!=""){
   let prompt=t.get("prompt").filter(|v|!v.is_null()&&*v!=false&&*v!=0&&*v!="").cloned().unwrap_or(json!([]));
   p.insert("tables".into(),json!({"prompt":prompt}));
  }
 }
 if let Some(items)=task.get("illustrations").filter(|v|!v.is_null()&&*v!=false){
  out.insert("illustrations".into(),json!(items.as_array().context("ARCHIVE_TASK: illustrations")?.iter().filter(|v|matches!(v["part"].as_str(),Some("prompt"|"matching"))).cloned().collect::<Vec<_>>()));
 }
 Ok(Value::Object(out))
}
// Candidate history and resource checks have already succeeded. Do not hash
// each attachment again. For migration validate each pin independently.
// Single cursor row and one enclosing transaction; no renderer round trips.
pub(super) fn catalogue_build(c:&Connection,f:&AtomicBool,verified_candidate:bool)->Result<Value>{
 let start=std::time::Instant::now();
 let total:i64=c.query_row("SELECT count(*) FROM ink_catalogue WHERE state='unknown'",[],|r|r.get(0))?;
 let bank=optional_meta(c,"inkBank")?;
 let mut checked=0i64;let mut ready=0i64;let mut review=0i64;let mut missing=0i64;let mut after=0i64;
 loop{
  cancel(f)?;
  let batch={let mut st=c.prepare("SELECT number,task_id FROM ink_catalogue WHERE state='unknown' AND number>?1 ORDER BY number LIMIT 64")?;
   let rows=st.query_map([after],|r|Ok((r.get::<_,i64>(0)?,r.get::<_,String>(1)?)))?.collect::<rusqlite::Result<Vec<_>>>()?;rows};
  if batch.is_empty(){break;}
  for (num,id) in batch{
   cancel(f)?;after=num;let row=get(c,&id,false)?.context("CATALOGUE: task")?;
   let mut attachment=None;let mut condition=None;
   if let Some(g)=row["inkGeneration"].as_str(){
    let a=optional_meta(c,&ink_key(g,n(&row,"inkRevision")?))?;
    if !bank.is_null()&&a["bankId"]==bank&&a["taskId"]==row["id"]&&a["born"]==row["createdAt"]&&a["generation"]==row["inkGeneration"]&&a["revision"]==row["inkRevision"]&&(verified_candidate||attachment_check(&a).is_ok()){
     attachment=a["sha256"].as_str().map(str::to_owned);
     if a["ink"]["pages"].as_array().is_some_and(|p|p.iter().any(|v|v["strokes"].as_array().is_some_and(|s|!s.is_empty()))){
      match hydrate(c,row.clone()).and_then(|v|catalogue_condition(&v["task"])).and_then(|v|js_digest(&v)){
       Ok(hash)=>condition=Some(hash),
       Err(e) if verified_candidate=>return Err(e),
       Err(_)=>{}
      }
     }
    }
   }
   match catalogue_resolve(c,&row,condition.as_deref(),attachment.as_deref())?.as_str(){
    "ready"=>ready+=1,"missing"=>missing+=1,_=>review+=1
   }
   checked+=1;
  }
  progress("catalogue-rebuild",checked as u64,Some(total as u64));
 }
 ensure!(checked==total,"CATALOGUE: incomplete rebuild");
 Ok(json!({"checked":checked,"ready":ready,"review":review,"missing":missing,"elapsedMs":start.elapsed().as_millis(),"reusedArchiveValidation":verified_candidate}))
}
struct Candidate{_dir:tempfile::TempDir,path:PathBuf,manifest:Value,projection:Value}
fn candidate(file:fs::File,root:&Path,f:&AtomicBool)->Result<Candidate>{
 let mut z=open_archive(file)?;let m=read_manifest(&mut z)?;
 checked_space(root,size(&m,"payloadBytes")?.checked_mul(2).context("ARCHIVE_SPACE")?)?;
 let dir=tempfile::Builder::new().prefix(".candidate-").tempdir_in(root)?;let path=dir.path().join("bank.sqlite3");
 initialize(&path)?;let mut c=Connection::open(&path)?;
 c.pragma_update(None,"foreign_keys",false)?;c.pragma_update(None,"trusted_schema",true)?;c.pragma_update(None,"synchronous","FULL")?;
 let tx=c.transaction_with_behavior(TransactionBehavior::Immediate)?;ink_upgrade(&tx,4)?;tx.execute("DELETE FROM meta",[])?;
 for(i,(t,d))in TABLES.iter().zip(m["tables"].as_array().unwrap()).enumerate(){progress(&format!("verify-{}",t.name),i as u64,Some(TABLES.len() as u64));read_table(&tx,&mut z,t,d,f)?;}
 {
  let mut st=tx.prepare("SELECT rowid,key,mime,sha256,size FROM assets ORDER BY key")?;let mut q=st.query([])?;let(mut count,mut bytes)=(0u64,0u64);
  while let Some(row)=q.next()?{cancel(f)?;let(id,key,mime,hash,len):(i64,String,String,String,i64)=(row.get(0)?,row.get(1)?,row.get(2)?,row.get(3)?,row.get(4)?);
   let name=raster_name(&key,&mime,&hash,len)?;let mut file=z.by_name(&name)?;ensure!(file.size()==len as u64,"ARCHIVE_SIZE: raster");let mut blob=tx.blob_open("main","assets","bytes",id,false)?;
   ensure!(copy_hash(&mut file,&mut blob,len as u64,f)?==hash,"ARCHIVE_CHECKSUM: raster");count+=1;total_add(&mut bytes,len as u64)?;progress("verify-raster",bytes,None);
  }
  ensure!(count==size(&m,"rasterCount")?&&bytes==size(&m,"rasterBytes")?,"ARCHIVE_SIZE: raster totals");
 }
 // Re-serialize the candidate rows to detect coercion or unpreserved metadata.
 for(t,d)in TABLES.iter().zip(m["tables"].as_array().unwrap()){ensure!(sum_table(&tx,t,&mut std::io::sink(),f)?==*d,"ARCHIVE_VERIFY: row round trip");}
 ensure!(count(&tx)?==n(&m,"tasks")?&&meta(&tx,"sequence")?==m["sequence"],"ARCHIVE_VERIFY: totals");
 progress("verify-models",0,None);validate_bank(&tx,f,m["schema"]==6)?;let projection=catalogue_build(&tx,f,true)?;cancel(f)?;tx.commit()?;drop(c);fs::OpenOptions::new().write(true).open(&path)?.sync_all()?;
 Ok(Candidate{_dir:dir,path,manifest:m,projection})
}
// An archive inspection binds both the main generation and protected draft
// envelopes (draft writes deliberately do not bump the main generation).
fn live_stamp(c:&Connection,f:&AtomicBool)->Result<Value>{
 let mut st=c.prepare("SELECT key,value FROM meta WHERE key LIKE 'inkRecovery:%' OR key LIKE 'inkRecoveryInfo:%' ORDER BY key")?;
 let mut q=st.query([])?;let mut h=Sha256::new();
 while let Some(row)=q.next()?{cancel(f)?;for i in 0..2{let value:String=row.get(i)?;h.update((value.len() as u64).to_le_bytes());h.update(value.as_bytes());}}
 Ok(json!({"generation":gen(c)?,"draftSha256":format!("{:x}",h.finalize()),"archiveEpoch":optional_meta(c,"archiveEpoch")?}))
}
// SQLite itself is the durable switch journal. Do not rename live files or
// detach/replace an active WAL. Copy from a verified, trusted-schema candidate
// into the current database in one immediate transaction. A concurrent reader
// sees the old snapshot until COMMIT, never the candidate's half-written rows.
fn switch_candidate(c:&mut Connection,path:&Path,checked:&Candidate,p:&Value,f:&AtomicBool)->Result<Value>{
 cancel(f)?;
 #[cfg(test)]bank_crash_barrier(path,"zip_restore","candidate-verified");
 let root=path.parent().context("ARCHIVE_PATH")?;
 let pages=u64::try_from(c.pragma_query_value(None,"page_count",|r|r.get::<_,i64>(0))?)?;let ps=u64::try_from(c.pragma_query_value(None,"page_size",|r|r.get::<_,i64>(0))?)?;
 let prior=pages.checked_mul(ps).context("ARCHIVE_SPACE")?;let next=fs::metadata(&checked.path)?.len();
 checked_space(root,prior.checked_add(next.checked_mul(2).context("ARCHIVE_SPACE")?).context("ARCHIVE_SPACE")?)?;
 c.execute("ATTACH DATABASE ? AS archive_candidate",[checked.path.to_str().context("ARCHIVE_PATH")?])?;
 let applied=(||->Result<Value>{
  let tx=c.transaction_with_behavior(TransactionBehavior::Immediate)?;
  let before=live_stamp(&tx,f)?;
  if p.get("archiveEpoch").is_some(){ensure!(p["archiveEpoch"]==before["archiveEpoch"],"RESTORE_CONFLICT: reopen bank");}
  ensure!(before==p["liveStamp"],"RESTORE_CONFLICT: банк или защищённые черновики изменились после проверки");
  let old_gen=gen(&tx)?;let old_bank=optional_meta(&tx,"inkBank")?;let old_seq=next_number(&tx)?;
  // A separate readonly connection can snapshot the exact old WAL generation
  // while this transaction holds the writer reservation. No last-snapshot race.
  let old=Connection::open_with_flags(path,OpenFlags::SQLITE_OPEN_READ_ONLY)?;
  old.busy_timeout(Duration::from_secs(10))?;
  ensure!(live_stamp(&old,f)?==before,"RESTORE_CONFLICT: protective snapshot generation");
  progress("restore-protective",0,None);let protective=backup(&old,path,true)?;drop(old);
  #[cfg(test)]bank_crash_barrier(path,"zip_restore","protective-synced");
  cancel(f)?;
  // FK enforcement stays ON. Children before parents on removal; parents
  // before children on copy. Only main is written, never the attached database.
  for table in TABLES.iter().rev(){cancel(f)?;tx.execute(&format!("DELETE FROM main.{}",table.name),[])?;}
  tx.execute("DELETE FROM main.ink_catalogue",[])?;
  for (i,table) in TABLES.iter().enumerate(){
   cancel(f)?;progress(&format!("restore-{}",table.name),i as u64,Some(TABLES.len() as u64));
   if table.name=="assets"{
    let mut keys=tx.prepare("SELECT rowid FROM archive_candidate.assets ORDER BY rowid")?;let mut q=keys.query([])?;
    while let Some(row)=q.next()?{cancel(f)?;let id:i64=row.get(0)?;
     tx.execute("INSERT INTO main.assets(key,mime,sha256,size,bytes) SELECT key,mime,sha256,size,bytes FROM archive_candidate.assets WHERE rowid=?",[id])?;
    }
   }else{tx.execute(&format!("INSERT INTO main.{0}({1}) SELECT {1} FROM archive_candidate.{0}",table.name,table.columns),[])?;}
  }
  // Check copied logical rows against the actual manifest before altering the
  // runtime generation/sequence. SHA checks over the bytes are independent
  // of SQLite's page checks and foreign-key validation.
  for(t,d)in TABLES.iter().zip(checked.manifest["tables"].as_array().unwrap()){
   ensure!(sum_table(&tx,t,&mut std::io::sink(),f)?==*d,"ARCHIVE_VERIFY: live row copy");
  }
  {
   let mut st=tx.prepare("SELECT rowid,sha256,size FROM main.assets ORDER BY rowid")?;let mut q=st.query([])?;
   while let Some(row)=q.next()?{cancel(f)?;let id:i64=row.get(0)?;let hash:String=row.get(1)?;let len:i64=row.get(2)?;
    let mut blob=tx.blob_open("main","assets","bytes",id,true)?;
    ensure!(copy_hash(&mut blob,&mut std::io::sink(),len as u64,f)?==hash,"ARCHIVE_VERIFY: live raster copy");
   }
  }
  // Browser profile uses the same logical table layout. Search/signature are
  // backend-specific derived values, never trusted as supplied by IndexedDB.
  if checked.manifest["schema"]==6{
   let mut st=tx.prepare("SELECT id,number,body FROM tasks ORDER BY id")?;let mut q=st.query([])?;
   while let Some(row)=q.next()?{cancel(f)?;let id:String=row.get(0)?;let num:i64=row.get(1)?;let raw:String=row.get(2)?;let task:Value=serde_json::from_str(&raw)?;
    tx.execute("UPDATE tasks SET search_text=?2,signature=?3 WHERE id=?1",params![id,search_text(&task,num)?,signature(&task,&asset_identity(&tx,&id)?)])?;
   }
  }
  // Derived locally from verified logical rows, never from ZIP input.
  // Copy after every trigger that could invalidate a projection.
  cancel(f)?;
  tx.execute("DELETE FROM main.ink_catalogue",[])?;
  tx.execute("INSERT INTO main.ink_catalogue(task_id,number,revision,born,pin_key,state,bank_id,condition_hash,attachment_hash) SELECT task_id,number,revision,born,pin_key,state,bank_id,condition_hash,attachment_hash FROM archive_candidate.ink_catalogue",[])?;
  ensure!(tx.query_row("SELECT count(*) FROM main.ink_catalogue WHERE state='unknown'",[],|r|r.get::<_,i64>(0))?==0&&tx.query_row("SELECT count(*) FROM main.ink_catalogue",[],|r|r.get::<_,i64>(0))?==count(&tx)?,"CATALOGUE: copied projection");
  let epoch=uuid::Uuid::new_v4().to_string();
  let archived_gen=gen(&tx)?;let archived_seq=next_number(&tx)?;
  // Restoring the same bank must not allocate a number already issued after
  // the archived snapshot. In a different bank namespace use its own sequence.
  if old_bank==optional_meta(&tx,"inkBank")?&&old_seq>archived_seq{set(&tx,"sequence",&json!(old_seq))?;}
  set(&tx,"generation",&json!(old_gen.max(archived_gen).checked_add(1).context("generation overflow")?))?;
  set(&tx,"archiveEpoch",&json!(epoch))?;
  ensure!(tx.query_row("PRAGMA main.quick_check",[],|r|r.get::<_,String>(0))?=="ok"&&tx.query_row("SELECT count(*) FROM pragma_foreign_key_check",[],|r|r.get::<_,i64>(0))?==0,"ARCHIVE_SQLITE: copied integrity");
  ensure!(count(&tx)?==n(&checked.manifest,"tasks")?,"ARCHIVE_VERIFY: live count");
  let stamp=live_stamp(&tx,f)?;let sequence=meta(&tx,"sequence")?;
  #[cfg(test)]if p["_injectBeforeCommit"]==true{bail!("ARCHIVE_TEST: injected before commit");}
  #[cfg(test)]bank_crash_barrier(path,"zip_restore","before-commit");
  // Persist the outcome locator with the same commit as the switched bank.
  // Never rely on a response delivered by IPC to prove whether it committed.
  let marker=json!({"epoch":epoch,"protectiveSnapshot":protective.file_name().and_then(|x|x.to_str()).context("ARCHIVE_PATH")?,"manifestSha256":js_digest(&checked.manifest)?});
  set(&tx,"archiveLastSwitch",&marker)?;
  cancel(f)?;
  progress("restore-commit",0,None);let commit=tx.commit();
  if let Err(e)=commit{
   let observed=super::open(path,false).and_then(|fresh|optional_meta(&fresh,"archiveLastSwitch"));
   match observed{
    Ok(v) if v==marker=>return Ok(json!({"restored":true,"verified":false,"status":"committed-unverified","liveStamp":stamp,"sequence":sequence,"manifest":checked.manifest,"protectiveSnapshot":protective,"warning":e.to_string(),"action":"reopen-and-verify"})),
    Ok(_)=>return Err(e.into()),
    Err(check)=>return Ok(json!({"restored":null,"verified":false,"status":"commit-unknown","protectiveSnapshot":protective,"warning":format!("{e}; {check}"),"action":"reopen-and-inspect-protective-snapshots"}))
   }
  }
  #[cfg(test)]bank_crash_barrier(path,"zip_restore","after-commit");
  // Cancellation is no longer actionable after COMMIT; report the durable
  // result, not a false cancellation. A fresh reader must open the new bank.
  let reopened=(||->Result<()>{
   #[cfg(test)]if p["_injectAfterCommit"]==true{bail!("ARCHIVE_TEST: injected reopen error");}
   let fresh=super::open(path,false)?;
   ensure!(fresh.query_row("PRAGMA quick_check",[],|r|r.get::<_,String>(0))?=="ok"&&count(&fresh)?==n(&checked.manifest,"tasks")?&&optional_meta(&fresh,"archiveEpoch")?==stamp["archiveEpoch"],"ARCHIVE_REOPEN: committed switch");
   Ok(())
  })();
  let mut result=json!({"projection":checked.projection,"restored":true,"verified":reopened.is_ok(),"status":if reopened.is_ok(){"committed-verified"}else{"committed-unverified"},"manifest":checked.manifest,"sequence":sequence,"liveStamp":stamp,"protectiveSnapshot":protective});
  if let Err(e)=reopened{result["warning"]=json!(e.to_string());result["action"]=json!("reopen-and-verify");}
  Ok(result)
 })();
 let detach=c.execute("DETACH DATABASE archive_candidate",[]);
 match applied{Err(e)=>Err(e),Ok(mut v)=>{if let Err(e)=detach{
  v["verified"]=json!(false);if v["restored"]==true{v["status"]=json!("committed-unverified");}
  v["warning"]=json!(e.to_string());v["action"]=json!("reopen-and-verify");
 }Ok(v)}}
}
fn next_number(c:&Connection)->Result<i64>{super::next(c)}
fn semantic_path(path:&Path,p:&Value)->Result<PathBuf>{
 let id=s(p,"semanticToken")?;ensure!(id.len()==36&&uuid::Uuid::parse_str(id).is_ok(),"ARCHIVE_PATH: semantic token");
 let dir=path.parent().context("ARCHIVE_PATH")?.join("archive-test").join(format!(".semantic-{id}"));
 ensure!(fs::symlink_metadata(&dir)?.file_type().is_dir()&&fs::symlink_metadata(dir.join("bank.sqlite3"))?.file_type().is_file(),"ARCHIVE_PATH: semantic candidate");
 Ok(dir)
}
fn semantic_stage(root:&Path,checked:Candidate)->Result<String>{
 let id=uuid::Uuid::new_v4().to_string();let target=root.join(format!(".semantic-{id}"));
 ensure!(!target.exists(),"ARCHIVE_PATH: semantic collision");
 fs::rename(checked._dir.path(),&target)?;Ok(id)
}
fn semantic_page(path:&Path,p:&Value,f:&AtomicBool)->Result<Value>{
 let dir=semantic_path(path,p)?;let c=Connection::open_with_flags(dir.join("bank.sqlite3"),OpenFlags::SQLITE_OPEN_READ_ONLY)?;
 let kind=s(p,"kind")?;let after=s(p,"after")?;ensure!(after.len()<=400,"ARCHIVE_SEMANTIC: cursor");
 let sql=match kind{
  "tasks"=>"SELECT id,body FROM tasks WHERE id>?1 ORDER BY id LIMIT 16",
  "ink"=>"SELECT key,value FROM meta WHERE key LIKE 'ink:%' AND key>?1 ORDER BY key LIMIT 16",
  "drafts"=>"SELECT key,value FROM meta WHERE key LIKE 'inkRecovery:%' AND key>?1 ORDER BY key LIMIT 1",
  "vectors"=>"SELECT key,ref,data FROM ink_vectors WHERE key>?1 ORDER BY key LIMIT 8",
  _=>bail!("ARCHIVE_SEMANTIC: kind")
 };
 let mut st=c.prepare(sql)?;let mut q=st.query([after])?;let mut items=Vec::new();let mut bytes=0usize;let mut last=None;
 while let Some(row)=q.next()?{
  cancel(f)?;let key:String=row.get(0)?;let raw:String=row.get(1)?;let value:Value=serde_json::from_str(&raw)?;
  let item=match kind{
   "tasks"=>hydrate(&c,value)?,
   "vectors"=>json!({"ref":value,"data":row.get::<_,String>(2)?}),
   "drafts"=>json!({"id":key.strip_prefix("inkRecovery:").context("ARCHIVE_SEMANTIC")?,"envelope":value}),
   _=>value
  };
  let n=item.to_string().len();if !items.is_empty()&&bytes.saturating_add(n)>8*1024*1024{break;}
  bytes=bytes.saturating_add(n);items.push(item);last=Some(key);
 }
 Ok(json!({"items":items,"next":last}))
}
fn archive_path(path:&Path,p:&Value)->Result<(PathBuf,PathBuf)>{
 let name=s(p,"name")?;ensure!((1..=100).contains(&name.len())&&name.ends_with(".qbank.zip")&&name.bytes().all(|b|b.is_ascii_alphanumeric()||matches!(b,b'-'|b'_'|b'.'))&&!name.starts_with('.'),"ARCHIVE_PATH: invalid name");
 let root=path.parent().context("ARCHIVE_PATH")?.join("archive-test");fs::create_dir_all(&root)?;Ok((root.clone(),root.join(name)))
}
fn protection_name(name:&str)->bool{
 name.strip_prefix("protect-").and_then(|x|x.strip_suffix(".sqlite3")).is_some_and(|x|uuid::Uuid::parse_str(x).is_ok()&&x.len()==36)
}
fn protection_dir(path:&Path)->Result<PathBuf>{Ok(path.parent().context("ARCHIVE_PATH")?.join("snapshots"))}
fn protection_open(path:&Path,name:&str)->Result<Connection>{
 ensure!(protection_name(name),"ARCHIVE_PATH: invalid protective snapshot");
 let dir=protection_dir(path)?;let file=dir.join(name);
 ensure!(fs::symlink_metadata(&file)?.file_type().is_file(),"ARCHIVE_PATH: snapshot is not a regular file");
 let c=Connection::open_with_flags(file,OpenFlags::SQLITE_OPEN_READ_ONLY)?;
 ensure!(c.pragma_query_value(None,"user_version",|r|r.get::<_,i64>(0))?==4&&c.query_row("PRAGMA quick_check",[],|r|r.get::<_,String>(0))?=="ok","ARCHIVE_SNAPSHOT: integrity/schema");
 Ok(c)
}
fn draft_infos(c:&Connection)->Result<Vec<Value>>{
 let mut st=c.prepare("SELECT value FROM meta WHERE key LIKE 'inkRecoveryInfo:%' ORDER BY key")?;
 let rows=st.query_map([],|r|r.get::<_,String>(0))?.collect::<rusqlite::Result<Vec<_>>>()?;
 Ok(rows.iter().map(|raw|serde_json::from_str::<Value>(raw)).collect::<serde_json::Result<Vec<_>>>()?)
}
fn protected_draft(path:&Path,p:&Value,f:&AtomicBool)->Result<Value>{
 let c=protection_open(path,s(p,"snapshot")?)?;let id=s(p,"id")?;let key=format!("inkRecovery:{id}");let e=optional_meta(&c,&key)?;
 if e.is_null(){return Ok(Value::Null);}
 let d=recovery_body(id,&e)?;
 ensure!(optional_meta(&c,&format!("inkRecoveryInfo:{id}"))?==e["info"],"DRAFT_INDEX: info");
 if e["format"]!="refs-v1"{return Ok(json!({"envelope":e}));}
 let refs=ink_refs(&d["inkDraft"]["record"])?;ensure!(recovery_index_for(&c,&key)?==refs,"DRAFT_INDEX: manifest mismatch");
 let mut resources=Vec::new();for r in refs.values(){cancel(f)?;resources.push(ink_payload(&c,r)?);}
 Ok(json!({"envelope":e,"resources":resources}))
}
fn protections(path:&Path,f:&AtomicBool)->Result<Value>{
 let dir=protection_dir(path)?;if !dir.exists(){return Ok(json!([]));}
 let mut list=Vec::new();
 for file in fs::read_dir(dir)?{
  cancel(f)?;let file=file?;let name=file.file_name().to_string_lossy().into_owned();if !protection_name(&name)||!file.file_type()?.is_file(){continue;}
  let md=file.metadata()?;let at=md.modified()?.duration_since(std::time::UNIX_EPOCH)?.as_secs();
  let mut row=json!({"name":name,"modifiedUnix":at,"bytes":md.len()});
  match protection_open(path,&name).and_then(|c|Ok(json!({"tasks":count(&c)?,"sequence":meta(&c,"sequence")?,"bankId":optional_meta(&c,"inkBank")?,"drafts":c.query_row("SELECT count(*) FROM meta WHERE key LIKE 'inkRecovery:%'",[],|r|r.get::<_,i64>(0))?,"draftInfos":draft_infos(&c)?}))){
   Ok(info)=>{row["available"]=json!(true);row["contents"]=info;},Err(e)=>{row["available"]=json!(false);row["warning"]=json!(e.to_string());}
  }
  list.push(row);
 }
 list.sort_by_key(|r|std::cmp::Reverse(r["modifiedUnix"].as_u64().unwrap_or(0)));Ok(json!(list))
}
pub(super) fn command(c:&mut Connection,path:&Path,op:&str,p:&Value,f:&AtomicBool)->Result<Value>{command_selected(c,path,op,p,f,None)}
pub(super) fn command_selected(c:&mut Connection,path:&Path,op:&str,p:&Value,f:&AtomicBool,selected:Option<&Path>)->Result<Value>{
 ensure!(catalogue_enabled(c)?,"ARCHIVE_DISABLED: synthetic v4 required");
 if op=="zip_protect_list"{return protections(path,f);}
 if op=="zip_protect_draft"{return protected_draft(path,p,f);}
 if op=="zip_semantic_next"{return semantic_page(path,p,f);}
 if op=="zip_semantic_close"{let dir=semantic_path(path,p)?;fs::remove_dir_all(dir)?;return Ok(json!(true));}
 let(root,dest)=if let Some(dest)=selected{
  let root=path.parent().context("ARCHIVE_PATH")?.join("archive-test");fs::create_dir_all(&root)?;
  ensure!(dest.is_absolute()&&dest.file_name().and_then(|x|x.to_str()).is_some_and(|x|x.to_ascii_lowercase().ends_with(".qbank.zip")),"ARCHIVE_PATH: select .qbank.zip");
  if matches!(op,"zip_verify"|"zip_restore"){ensure!(fs::symlink_metadata(dest)?.file_type().is_file(),"ARCHIVE_PATH: not a regular file");}
  else{ensure!(!dest.try_exists()?,"ARCHIVE_EXISTS: choose new name");}
  (root,dest.to_owned())
 }else{archive_path(path,p)?};
 let output_dir=dest.parent().context("ARCHIVE_PATH")?;
 if op=="zip_protect_export"{
  let old=protection_open(path,s(p,"snapshot")?)?;
  ensure!(!dest.exists(),"ARCHIVE_EXISTS: choose new name");
  let pages=u64::try_from(old.pragma_query_value(None,"page_count",|r|r.get::<_,i64>(0))?)?;
  let ps=u64::try_from(old.pragma_query_value(None,"page_size",|r|r.get::<_,i64>(0))?)?;
  checked_space(&root,pages.checked_mul(ps).and_then(|b|b.checked_mul(3)).context("ARCHIVE_SPACE")?)?;
  checked_space(output_dir,pages.checked_mul(ps).context("ARCHIVE_SPACE")?)?;
  let mut temp=tempfile::Builder::new().prefix(".zip-").suffix(".partial").tempfile_in(output_dir)?;
  let manifest=write_archive(&old,temp.as_file_mut(),f)?;
  let checked=candidate(temp.reopen()?,&root,f)?;ensure!(checked.manifest==manifest,"ARCHIVE_VERIFY: snapshot");
  cancel(f)?;let bytes=temp.as_file().metadata()?.len();temp.persist_noclobber(&dest)?;
  let mut result=json!({"verified":true,"path":dest,"bytes":bytes,"manifest":manifest});
  if p["semantic"]==true{match semantic_stage(&root,checked){Ok(token)=>result["semanticToken"]=json!(token),Err(e)=>result["semanticError"]=json!(format!("{e:#}"))}}
  return Ok(result);
 }
 if matches!(op,"zip_verify"|"zip_restore"){
  let checked=candidate(fs::File::open(dest)?,&root,f)?;
  let manifest_hash=js_digest(&checked.manifest)?;
  if op=="zip_verify"{
   let tx=c.transaction_with_behavior(TransactionBehavior::Deferred)?;
   let stamp=live_stamp(&tx,f)?;if p.get("archiveEpoch").is_some(){ensure!(p["archiveEpoch"]==stamp["archiveEpoch"],"RESTORE_CONFLICT: reopen bank");}tx.commit()?;
   let inspected=Connection::open_with_flags(&checked.path,OpenFlags::SQLITE_OPEN_READ_ONLY)?;
   let archived=draft_infos(&inspected)?;let omitted=draft_infos(c)?.into_iter().filter(|d|!archived.iter().any(|a|a["id"]==d["id"]&&a["token"]==d["token"])).collect::<Vec<_>>();
   let history:i64=inspected.query_row("SELECT count(*) FROM meta WHERE key LIKE 'ink:%'",[],|r|r.get(0))?;
   let pages:u64=u64::try_from(c.pragma_query_value(None,"page_count",|r|r.get::<_,i64>(0))?)?;
   let page_size:u64=u64::try_from(c.pragma_query_value(None,"page_size",|r|r.get::<_,i64>(0))?)?;
   let estimate=pages.checked_mul(page_size).and_then(|b|size(&checked.manifest,"payloadBytes").ok()?.checked_mul(3)?.checked_add(b)).context("ARCHIVE_SPACE")?;
   drop(inspected);
   let mut result=json!({"verified":true,"manifest":checked.manifest,"manifestSha256":manifest_hash,"liveStamp":stamp,"drafts":archived.len(),"history":history,"omittedDrafts":omitted,"estimatedAdditionalBytes":estimate});
   if p["semantic"]==true{result["semanticToken"]=json!(semantic_stage(&root,checked)?);}
   return Ok(result);
  }
  ensure!(s(p,"manifestSha256")?==manifest_hash,"ARCHIVE_CONFLICT: archive changed since verification");
  return switch_candidate(c,path,&checked,p,f);
 }
 ensure!(op=="zip_export"&&!dest.exists(),"ARCHIVE_EXISTS: choose new name");
 let pages=u64::try_from(c.pragma_query_value(None,"page_count",|r|r.get::<_,i64>(0))?)?;let page_size=u64::try_from(c.pragma_query_value(None,"page_size",|r|r.get::<_,i64>(0))?)?;
 checked_space(&root,pages.checked_mul(page_size).and_then(|b|b.checked_mul(3)).context("ARCHIVE_SPACE")?)?;
 checked_space(output_dir,pages.checked_mul(page_size).context("ARCHIVE_SPACE")?)?;
 let mut temp=tempfile::Builder::new().prefix(".zip-").suffix(".partial").tempfile_in(output_dir)?;
 let tx=c.transaction_with_behavior(TransactionBehavior::Deferred)?;
 if p.get("archiveEpoch").is_some(){ensure!(p["archiveEpoch"]==optional_meta(&tx,"archiveEpoch")?,"RESTORE_CONFLICT: reopen bank");}
 let manifest=write_archive(&tx,temp.as_file_mut(),f)?;tx.commit()?;
 let verified=candidate(temp.reopen()?,&root,f)?;ensure!(verified.manifest==manifest,"ARCHIVE_VERIFY: manifest mismatch");
 cancel(f)?;let bytes=temp.as_file().metadata()?.len();temp.persist_noclobber(&dest)?;
 let mut result=json!({"verified":true,"path":dest,"bytes":bytes,"manifest":manifest});
 if p["semantic"]==true{match semantic_stage(&root,verified){Ok(token)=>result["semanticToken"]=json!(token),Err(e)=>result["semanticError"]=json!(format!("{e:#}"))}}
 Ok(result)
}
#[cfg(test)]
mod tests{
 use super::*;
 fn task(id:&str)->Value{json!({"id":id,"bankNumber":0,"subject":"physics","grade":"8","exam":"general","year":"","part":"","slot":"","difficulty":"","type":"short","topic":"Mechanics","subtopic":"","origin":"original","task":{"id":id,"type":"short","figure":"none","image":"","prompt":"Synthetic ZIP archive","answer":"2","comment":"solution","criteria":"1"}})}
 #[test]
 fn zip_bank_roundtrip()->Result<()>{
  let dir=tempfile::tempdir()?;let path=dir.path().join("bank.sqlite3");let f=AtomicBool::new(false);
  let call=|op:&str,p:Value|super::super::run(&path,op,&p,&f);
  call("open",json!({}))?;call("migrate_v4",json!({}))?;
  call("create",json!({"record":task("one"),"now":"2026-12-14"}))?;
  let name=json!({"name":"first.qbank.zip"});let exported=call("zip_export",name.clone())?;
  assert_eq!(exported["manifest"]["tasks"],1);assert_eq!(call("zip_verify",name.clone())?["manifest"],exported["manifest"]);
  assert!(call("zip_export",name.clone()).is_err());
  let root=dir.path().join("archive-test");let checked=candidate(fs::File::open(root.join("first.qbank.zip"))?,&root,&f)?;
  let c=super::super::open(&checked.path,false)?;assert_eq!(get(&c,"one",false)?,get(&super::super::open(&path,false)?,"one",false)?);
  drop(c);drop(checked);
  let mut damaged=fs::OpenOptions::new().write(true).open(root.join("first.qbank.zip"))?;let len=damaged.metadata()?.len();damaged.set_len(len-1)?;damaged.flush()?;drop(damaged);
  assert!(call("zip_verify",name).is_err());assert_eq!(call("get",json!({"id":"one"}))?["id"],"one");
  assert!(call("zip_export",json!({"name":"../escape.qbank.zip"})).is_err());
  Ok(())
 }
 #[test]
 fn zip_bank_switch_and_rollback()->Result<()>{
  let dir=tempfile::tempdir()?;let path=dir.path().join("bank.sqlite3");let f=AtomicBool::new(false);
  let call=|op:&str,p:Value|super::super::run(&path,op,&p,&f);
  call("open",json!({}))?;call("migrate_v4",json!({}))?;
  call("create",json!({"record":task("archived"),"now":"2026-12-14"}))?;
  let name=json!({"name":"switch.qbank.zip"});call("zip_export",name.clone())?;
  call("create",json!({"record":task("live-only"),"now":"2026-12-14"}))?;
  let inspect=call("zip_verify",name.clone())?;
  let mut restore=json!({"name":name["name"],"manifestSha256":inspect["manifestSha256"],"liveStamp":inspect["liveStamp"],"_injectBeforeCommit":true});
  assert!(call("zip_restore",restore.clone()).is_err());
  assert_eq!(call("state",json!({}))?["count"],2);
  restore["_injectBeforeCommit"]=json!(false);
  let result=call("zip_restore",restore.clone())?;assert_eq!(result["restored"],true);
  assert_eq!(call("state",json!({}))?["count"],1);assert!(call("get",json!({"id":"live-only"}))?.is_null());
  let old=PathBuf::from(result["protectiveSnapshot"].as_str().unwrap());assert!(old.exists());
  assert_eq!(super::super::run(&old,"state",&json!({}),&f)?["count"],2);
  assert!(call("zip_restore",restore).is_err(),"stale inspection must not restore again");
  assert!(call("update",json!({"record":task("archived"),"revision":1,"now":"2026-12-14","archiveEpoch":null})).is_err(),"pre-restore editor epoch must not write");
  Ok(())
 }
 // Independent, deterministic, non-repeating PNG resources. Each image is
 // encoded from its own pixel stream, never padding or duplicate content.
 fn raster(w:u32,h:u32,seed:u32)->Result<(Value,Vec<u8>)>{
  use image::ImageEncoder;
  let mut raw=vec![0u8;w as usize*h as usize*3];let mut x=seed.max(1);
  for b in &mut raw{x^=x<<13;x^=x>>17;x^=x<<5;*b=(x>>24) as u8;}
  let mut bytes=Vec::new();image::codecs::png::PngEncoder::new_with_quality(&mut bytes,image::codecs::png::CompressionType::Fast,image::codecs::png::FilterType::NoFilter)
   .write_image(&raw,w,h,image::ExtendedColorType::Rgb8)?;
  let hash=sha(&bytes);let r=json!({"kind":"raster","key":format!("image/png:{hash}"),"mime":"image/png","sha256":hash,"size":bytes.len(),"width":w,"height":h});
  ink_validate_raster_bytes(&r,&bytes)?;Ok((r,bytes))
 }
 fn attachment(row:&Value,g:&str,rev:i64,refs:&[Value])->Result<Value>{
  let source=json!({"id":row["task"]["id"],"type":"short","figure":"none","image":"","prompt":row["task"]["prompt"]});
  let strokes=refs.iter().enumerate().map(|(i,r)|{let h=100.*r["height"].as_f64().unwrap()/r["width"].as_f64().unwrap();let height=if h.fract()==0.{json!(h as i64)}else{json!(h)};json!({"id":format!("img-{i}"),"tool":"image","resource":r,"x":10,"y":15+i*60,"width":100,"height":height,"rotation":0,"crop":{"left":0,"top":0,"right":1,"bottom":1}})}).collect::<Vec<_>>();
  let mut a=json!({"kind":"quantum-ink-attachment","version":3,"unit":"mm","paper":"A4-portrait","bankId":"zip-fixture-bank","taskId":row["id"],"born":row["createdAt"],"generation":g,"revision":rev,"source":source,"sourceHash":js_digest(&source)?,"layout":[{"pageId":"p","markup":"synthetic layout","cssHash":"0".repeat(64),"boxes":[],"lines":[]}],"ink":{"version":3,"pages":[{"id":"p","grid":true,"strokes":strokes}]}});
  a["sha256"]=json!(js_digest(&a)?);Ok(a)
 }
 fn request_attachment(a:&Value)->Result<Value>{
  let mut body=a.clone();let hash=body.as_object_mut().unwrap().remove("sha256").unwrap();
  // This fixture uses only integer numbers and ASCII keys; Rust JSON spelling
  // is the same as the JS canonical contract for these particular records.
  let canonical=body.to_string();ensure!(sha(canonical.as_bytes())==hash.as_str().unwrap(),"fixture canonical");
  Ok(json!({"canonical":canonical,"sha256":hash}))
 }
 fn staged(root:&Path,r:&Value,bytes:&[u8])->Result<BinaryInputs>{
  let mut file=tempfile::NamedTempFile::new_in(root)?;file.write_all(bytes)?;file.as_file().sync_all()?;
  let mut inputs=BinaryInputs::new();inputs.insert(s(r,"key")?.to_owned(),(r.clone(),file));Ok(inputs)
 }
 fn seed_image(path:&Path,id:&str,w:u32,h:u32,seed:u32,f:&AtomicBool)->Result<(Value,Value)>{
  let row=super::super::run(path,"create",&json!({"record":task(id),"now":"2026-12-14"}),f)?;
  let(r,bytes)=raster(w,h,seed)?;let a=attachment(&row,&format!("generation-{id}"),1,&[r.clone()])?;
  let mut req=request_attachment(&a)?;req["revision"]=row["revision"].clone();req["now"]=json!("2026-12-14");req["resources"]=json!([{"ref":r}]);
  let mut inputs=staged(path.parent().unwrap(),&r,&bytes)?;
  super::super::run_with_binary(path,"ink_save",&req,f,Some(&mut inputs))?;Ok((a,r))
 }
 fn seed_history_and_draft(path:&Path,a:&Value,r:&Value,f:&AtomicBool)->Result<(Value,Value)>{
  let id=s(a,"taskId")?;let g=s(a,"generation")?;let row=super::super::run(path,"get",&json!({"id":id}),f)?;
  let next_a=attachment(&row,g,2,&[r.clone()])?;let mut req=request_attachment(&next_a)?;req["revision"]=row["revision"].clone();req["previousHash"]=a["sha256"].clone();req["now"]=json!("2026-12-14");req["resources"]=json!([{"ref":r}]);
  super::super::run_with_binary(path,"ink_save",&req,f,Some(&mut BinaryInputs::new()))?;
  let row=super::super::run(path,"get",&json!({"id":id}),f)?;
  let(draft_r,bytes)=raster(64,48,9876543)?;let draft_a=attachment(&row,g,3,&[r.clone(),draft_r.clone()])?;
  let d=json!({"version":1,"candidate":row,"baseRevision":row["revision"],"baseHash":js_digest(&row)?,"baseBank":"zip-fixture-bank","updatedAt":"2026-12-14","inkDraft":{"record":draft_a,"previousHash":next_a["sha256"]}});
  let body=d.to_string();let envelope=json!({"format":"refs-v1","token":"archive-draft-token","body":body,"sha256":sha(body.as_bytes()),"info":{"id":id,"token":"archive-draft-token","baseRevision":row["revision"],"updatedAt":"2026-12-14","title":"Synthetic archive draft"}});
  let mut inputs=staged(path.parent().unwrap(),&draft_r,&bytes)?;
  super::super::run_with_binary(path,"ink_recovery_write_compact",&json!({"id":id,"expected":null,"envelope":envelope,"resources":[{"ref":r},{"ref":draft_r}]}),f,Some(&mut inputs))?;
  Ok((next_a,envelope))
 }
 fn restore_request(inspect:&Value,name:&str)->Value{json!({"name":name,"manifestSha256":inspect["manifestSha256"],"liveStamp":inspect["liveStamp"]})}
 #[test]
 fn zip_bank_resources_history_draft()->Result<()>{
  let dir=tempfile::tempdir()?;let path=dir.path().join("bank.sqlite3");let target=dir.path().join("target.sqlite3");let f=AtomicBool::new(false);
  let run=|p:&Path,op:&str,v:Value|super::super::run(p,op,&v,&f);
  for p in [&path,&target]{run(p,"open",json!({}))?;run(p,"migrate_v4",json!({}))?;}
  let(a,r)=seed_image(&path,"image",80,40,1234,&f)?;let(current,draft)=seed_history_and_draft(&path,&a,&r,&f)?;
  let source=super::super::open(&path,false)?;set(&source,"sequence",&json!(100_000))?;drop(source);
  run(&path,"save_organization",json!({"before":{"favorites":[],"recent":[],"collections":[]},"value":{"favorites":["image"],"recent":[],"collections":[{"id":"fixture","name":"Synthetic","ids":["image"]}]}}))?;
  let name="resources.qbank.zip";let export=run(&path,"zip_export",json!({"name":name}))?;
  assert_eq!(export["manifest"]["rasterCount"],2);assert_eq!(export["manifest"]["sequence"],100_000);
  let verified=run(&target,"zip_verify",json!({"name":name}))?;
  let restored=run(&target,"zip_restore",restore_request(&verified,name))?;assert_eq!(restored["restored"],true);
  let reopened=run(&target,"ink_read",json!({"id":"image"}))?;assert_eq!(reopened["ink"],current);assert_eq!(reopened["resources"][0]["ref"],r);
  let old=super::super::open(&target,false)?;assert_eq!(meta(&old,&ink_key(s(&a,"generation")?,1))?,a);
  assert_eq!(meta(&old,"inkRecovery:image")?,draft);assert_eq!(meta(&old,"sequence")?,100_000);
  assert_eq!(organization(&old)?["favorites"],json!(["image"]));drop(old);
  let archive=dir.path().join("archive-test").join(name);
  let mut z=open_archive(fs::File::open(&archive)?)?;let at=z.by_name(&raster_name(s(&r,"key")?,s(&r,"mime")?,s(&r,"sha256")?,n(&r,"size")?)?)?.data_start();drop(z);
  let mut raw=fs::OpenOptions::new().read(true).write(true).open(&archive)?;raw.seek(SeekFrom::Start(at))?;let mut b=[0];raw.read_exact(&mut b)?;raw.seek(SeekFrom::Start(at))?;raw.write_all(&[b[0]^1])?;raw.sync_all()?;drop(raw);
  assert!(run(&target,"zip_verify",json!({"name":name})).is_err());
  assert_eq!(run(&target,"ink_read",json!({"id":"image"}))?["ink"],current);
  Ok(())
 }
 #[test]
 fn zip_bank_crash_child()->Result<()>{
  let Some(p)=std::env::var_os("QO_ZIP_CRASH_PATH") else{return Ok(())};
  let path=PathBuf::from(p);let f=AtomicBool::new(false);let name="crash.qbank.zip";
  let inspect=super::super::run(&path,"zip_verify",&json!({"name":name}),&f)?;
  super::super::run(&path,"zip_restore",&restore_request(&inspect,name),&f)?;
  bail!("ZIP64 crash barrier not reached")
 }
 #[test]
 fn zip_bank_forced_exit()->Result<()>{
  use std::{process::{Command,Stdio},time::Instant};
  for phase in ["candidate-verified","protective-synced","before-commit","after-commit"]{
   let dir=tempfile::tempdir()?;let path=dir.path().join("bank.sqlite3");let f=AtomicBool::new(false);
   let call=|op:&str,p:Value|super::super::run(&path,op,&p,&f);
   call("open",json!({}))?;call("migrate_v4",json!({}))?;call("create",json!({"record":task("archived"),"now":"2026-12-14"}))?;
   call("zip_export",json!({"name":"crash.qbank.zip"}))?;call("create",json!({"record":task("old-live"),"now":"2026-12-14"}))?;
   let mut child=Command::new(std::env::current_exe()?).args(["--exact","bank::archive::tests::zip_bank_crash_child","--nocapture"])
    .env("QO_ZIP_CRASH_PATH",&path).env("QO_BANK_CRASH_OP","zip_restore").env("QO_BANK_CRASH_PHASE",phase).stdout(Stdio::inherit()).stderr(Stdio::inherit()).spawn()?;
   let deadline=Instant::now()+Duration::from_secs(60);let marker=dir.path().join("bank-crash-ready");
   let reached=loop{if fs::read_to_string(&marker).ok().as_deref()==Some(phase){break true;}if child.try_wait()?.is_some()||Instant::now()>=deadline{break false;}std::thread::sleep(Duration::from_millis(25));};
   let _=child.kill();let _=child.wait();ensure!(reached,"ZIP64 crash barrier {phase}");
   assert_eq!(call("state",json!({}))?["count"],if phase=="after-commit"{1}else{2});
   let live=super::super::open(&path,false)?;assert_eq!(live.query_row("PRAGMA quick_check",[],|r|r.get::<_,String>(0))?,"ok");
   assert_eq!(live.query_row("SELECT count(*) FROM pragma_foreign_key_check",[],|r|r.get::<_,i64>(0))?,0);
  }
  Ok(())
 }
 #[test]
 fn zip_bank_semantic_corruption_with_valid_hashes()->Result<()>{
  let dir=tempfile::tempdir()?;let path=dir.path().join("bank.sqlite3");let f=AtomicBool::new(false);
  let call=|op:&str,p:Value|super::super::run(&path,op,&p,&f);
  call("open",json!({}))?;call("migrate_v4",json!({}))?;
  let(a,_)=seed_image(&path,"model",80,40,1234,&f)?;
  let root=dir.path().join("archive-test");fs::create_dir_all(&root)?;
  for (i,kind) in ["stroke-tool","layout-lines","image-ratio"].iter().enumerate(){
   let c=super::super::open(&path,false)?;let mut corrupt=a.clone();
   match *kind{
    "stroke-tool"=>corrupt["ink"]["pages"][0]["strokes"][0]["tool"]=json!("invalid"),
    "layout-lines"=>corrupt["layout"][0]["lines"]=json!([[1,2,"bad",4]]),
    _=>corrupt["ink"]["pages"][0]["strokes"][0]["height"]=json!(1)
   }
   corrupt.as_object_mut().unwrap().remove("sha256");corrupt["sha256"]=json!(js_digest(&corrupt)?);
   set(&c,&ink_key(s(&a,"generation")?,1),&corrupt)?;
   let name=format!("bad-{i}.qbank.zip");let mut out=fs::File::create(root.join(&name))?;
   write_archive(&c,&mut out,&f)?;drop(out);drop(c);
   let err=call("zip_verify",json!({"name":name})).unwrap_err();
   ensure!(format!("{err:#}").contains("ARCHIVE_INK"),"expected semantic rejection, got {err:#}");
  }
  Ok(())
 }
 #[test]
 fn zip_bank_cancel_during_export_and_restore()->Result<()>{
  let dir=tempfile::tempdir()?;let path=dir.path().join("bank.sqlite3");let f=std::sync::Arc::new(AtomicBool::new(false));
  let call=|op:&str,p:Value|super::super::run(&path,op,&p,&f);
  call("open",json!({}))?;call("migrate_v4",json!({}))?;
  seed_image(&path,"a",80,40,1234,&f)?;seed_image(&path,"b",80,40,4321,&f)?;
  let reached=std::sync::Arc::new(AtomicBool::new(false));let hit=reached.clone();let flag=f.clone();
  let err=super::super::run_archive_selected(&path,"zip_export",&json!({"name":"cancel-mid.qbank.zip"}),&f,None,move|stage,_,_|{if stage=="export-raster"{hit.store(true,Ordering::SeqCst);flag.store(true,Ordering::SeqCst);}}).unwrap_err();
  assert!(reached.load(Ordering::SeqCst));assert!(format!("{err:#}").contains("CANCEL"));assert!(!dir.path().join("archive-test/cancel-mid.qbank.zip").exists());
  f.store(false,Ordering::SeqCst);call("zip_export",json!({"name":"saved.qbank.zip"}))?;
  call("create",json!({"record":task("live-only"),"now":"2026-12-14"}))?;
  let plan=call("zip_verify",json!({"name":"saved.qbank.zip"}))?;
  let hit=reached.clone();let flag=f.clone();reached.store(false,Ordering::SeqCst);
  let err=super::super::run_archive_selected(&path,"zip_restore",&restore_request(&plan,"saved.qbank.zip"),&f,None,move|stage,_,_|{if stage=="restore-tasks"{hit.store(true,Ordering::SeqCst);flag.store(true,Ordering::SeqCst);}}).unwrap_err();
  assert!(reached.load(Ordering::SeqCst));assert!(format!("{err:#}").contains("CANCEL"));
  f.store(false,Ordering::SeqCst);assert_eq!(call("state",json!({}))?["count"],3);assert!(call("get",json!({"id":"live-only"}))?.is_object());
  let c=super::super::open(&path,false)?;assert_eq!(c.query_row("PRAGMA quick_check",[],|r|r.get::<_,String>(0))?,"ok");
  assert!(call("zip_protect_list",json!({}))?.as_array().unwrap().iter().any(|s|s["contents"]["tasks"]==3));
  Ok(())
 }
 #[test]
 #[ignore="requires isolated bounded filesystem provided by CI"]
 fn zip_bank_real_disk_full()->Result<()>{
  ensure!(std::env::var("GITHUB_ACTIONS").as_deref()==Ok("true")&&std::env::var("RUNNER_ENVIRONMENT").as_deref()==Ok("github-hosted"),"disposable runner only");
  let volume=PathBuf::from(std::env::var_os("QO_ZIP_DISK_FULL_ROOT").context("bounded filesystem")?);
  let constrained=tempfile::Builder::new().prefix("qo-archive-full-").tempdir_in(&volume)?;
  let free=fs2::available_space(constrained.path())?;ensure!(free>=96*1024*1024&&free<=256*1024*1024,"bounded filesystem required");
  let src=tempfile::tempdir()?;let path=src.path().join("bank.sqlite3");let f=AtomicBool::new(false);
  let call=|p:&Path,op:&str,v:Value|super::super::run(p,op,&v,&f);
  call(&path,"open",json!({}))?;call(&path,"migrate_v4",json!({}))?;
  for (i,id) in ["a","b"].iter().enumerate(){seed_image(&path,id,1200,1000,1234+i as u32*1733,&f)?;}
  fn fill(path:&Path)->Result<i32>{
   let mut file=fs::File::create(path)?;let mut block=vec![0u8;1024*1024];let mut seed=1234567u32;
   for b in &mut block{seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;*b=(seed>>24) as u8;}
   loop{if let Err(e)=file.write_all(&block).and_then(|_|file.sync_data()){let code=e.raw_os_error().unwrap_or(-1);ensure!(matches!(code,28|39|112),"unexpected disk write error {e}");return Ok(code);}}
  }
  let filler=constrained.path().join("fill.bin");let result=std::sync::Arc::new(std::sync::Mutex::new(None));let observed=result.clone();let fill_path=filler.clone();
  let dest=constrained.path().join("full.qbank.zip");
  let exported=super::super::run_archive_selected(&path,"zip_export",&json!({}),&f,Some(&dest),move|stage,_,_|{
   if stage=="export-raster"{let mut v=observed.lock().unwrap();if v.is_none(){*v=Some(fill(&fill_path).map_err(|e|e.to_string()));}}
  });
  let code=result.lock().unwrap().take().context("export write checkpoint")?.map_err(|e|anyhow::anyhow!(e))?;fs::remove_file(&filler)?;
  ensure!(exported.is_err()&&!dest.exists(),"disk full must not publish incomplete output");
  assert_eq!(call(&path,"state",json!({}))?["count"],2);
  println!("ZIP64_REAL_DISK_FULL export os_error={code} error={:#}",exported.unwrap_err());
  call(&path,"zip_export",json!({"name":"source.qbank.zip"}))?;
  let archive=src.path().join("archive-test/source.qbank.zip");let target=constrained.path().join("target.sqlite3");
  call(&target,"open",json!({}))?;call(&target,"migrate_v4",json!({}))?;call(&target,"create",json!({"record":task("live"),"now":"2026-12-14"}))?;
  let plan=super::super::run_archive_selected(&target,"zip_verify",&json!({}),&f,Some(&archive),|_,_,_|{})?;
  let request=json!({"manifestSha256":plan["manifestSha256"],"liveStamp":plan["liveStamp"]});
  let observed=result.clone();let fill_path=filler.clone();
  let restored=super::super::run_archive_selected(&target,"zip_restore",&request,&f,Some(&archive),move|stage,_,_|{
   if stage=="verify-tasks"{let mut v=observed.lock().unwrap();if v.is_none(){*v=Some(fill(&fill_path).map_err(|e|e.to_string()));}}
  });
  let code=result.lock().unwrap().take().context("restore candidate write checkpoint")?.map_err(|e|anyhow::anyhow!(e))?;fs::remove_file(&filler)?;
  ensure!(restored.is_err(),"disk full must not switch bank");
  assert_eq!(call(&target,"state",json!({}))?["count"],1);assert!(call(&target,"get",json!({"id":"live"}))?.is_object());
  let c=super::super::open(&target,false)?;assert_eq!(c.query_row("PRAGMA quick_check",[],|r|r.get::<_,String>(0))?,"ok");
  println!("ZIP64_REAL_DISK_FULL restore os_error={code} error={:#}",restored.unwrap_err());
  Ok(())
 }
 #[test]
 fn zip_bank_cancel_and_bad_paths()->Result<()>{
  let dir=tempfile::tempdir()?;let path=dir.path().join("bank.sqlite3");let f=AtomicBool::new(false);
  let call=|op:&str,p:Value|super::super::run(&path,op,&p,&f);
  call("open",json!({}))?;call("migrate_v4",json!({}))?;
  let root=dir.path().join("archive-test");fs::create_dir_all(&root)?;
  let file=fs::File::create(root.join("bad.qbank.zip"))?;let mut z=ZipWriter::new(file);z.start_file("../outside",opts())?;z.write_all(b"unsafe path")?;z.finish()?;
  assert!(call("zip_verify",json!({"name":"bad.qbank.zip"})).is_err());assert!(!dir.path().join("outside").exists());
  f.store(true,Ordering::SeqCst);assert!(call("zip_export",json!({"name":"cancelled.qbank.zip"})).is_err());assert!(!root.join("cancelled.qbank.zip").exists());
  Ok(())
 }
 fn peak_rss()->Option<u64>{
  #[cfg(target_os="linux")]{return fs::read_to_string("/proc/self/status").ok()?.lines().find(|x|x.starts_with("VmHWM:"))?.split_whitespace().nth(1)?.parse::<u64>().ok().map(|x|x*1024);}
  #[cfg(target_os="windows")]{let out=std::process::Command::new("powershell.exe").args(["-NoProfile","-Command",&format!("(Get-Process -Id {}).PeakWorkingSet64",std::process::id())]).output().ok()?;return String::from_utf8_lossy(&out.stdout).trim().parse().ok();}
  #[allow(unreachable_code)]None
 }
 #[test]
 #[ignore = "large synthetic bank, explicit disposable CI job"]
 fn zip_bank_large_roundtrip()->Result<()>{
  ensure!(std::env::var("GITHUB_ACTIONS").as_deref()==Ok("true")&&std::env::var("RUNNER_ENVIRONMENT").as_deref()==Ok("github-hosted")&&std::env::var("QO_ZIP64_LARGE").as_deref()==Ok("1"),"ARCHIVE_TEST: disposable CI only");
  use std::{time::Instant,sync::{Arc,atomic::AtomicU64}};
  let root=PathBuf::from(std::env::var_os("QO_ZIP64_TEST_ROOT").context("ARCHIVE_TEST: root")?);
  let dir=tempfile::Builder::new().prefix("qo-zip64-large-").tempdir_in(&root)?;
  let initial=fs2::available_space(dir.path())?;ensure!(initial>=21*1024*1024*1024,"ARCHIVE_TEST: need at least 21 GiB free, found {initial}");
  let minimum=Arc::new(AtomicU64::new(initial));let stop=Arc::new(AtomicBool::new(false));
  let sampler={let root=dir.path().to_owned();let min=minimum.clone();let stop=stop.clone();std::thread::spawn(move||while !stop.load(Ordering::Relaxed){if let Ok(v)=fs2::available_space(&root){min.fetch_min(v,Ordering::Relaxed);}std::thread::sleep(Duration::from_millis(250));})};
  let result=(||->Result<Value>{
   let path=dir.path().join("source.sqlite3");let target=dir.path().join("target.sqlite3");let f=AtomicBool::new(false);let start=Instant::now();
   let run=|p:&Path,op:&str,v:Value|super::super::run(p,op,&v,&f);
   for p in [&path,&target]{run(p,"open",json!({}))?;run(p,"migrate_v4",json!({}))?;}
   let mut bytes=0u64;let mut records=0u64;let mut first=None;let mut last=None;
   while bytes<=4*1024*1024*1024+64*1024*1024{
    records+=1;let id=format!("large-{records:04}");let(a,r)=seed_image(&path,&id,4000,2000,1234567+records as u32*1733,&f)?;
    bytes+=size(&r,"size")?;if records==1{first=Some((a.clone(),r.clone()));}last=Some(a);
    if records%20==0{println!("ZIP64 seed {records} resources {bytes} bytes");}
   }
   let(first_a,first_r)=first.unwrap();let(current,draft)=seed_history_and_draft(&path,&first_a,&first_r,&f)?;
   let source=super::super::open(&path,false)?;set(&source,"sequence",&json!(999_999_998))?;drop(source);
   let high=run(&path,"create",json!({"record":task("max-number"),"now":"2026-12-14"}))?;assert_eq!(high["bankNumber"],999_999_999);
   run(&path,"save_organization",json!({"before":{"favorites":[],"recent":[],"collections":[]},"value":{"favorites":["large-0001"],"recent":[],"collections":[{"id":"large","name":"Synthetic large collection","ids":["large-0001","max-number"]}]}}))?;
   let seed_ms=start.elapsed().as_millis();let name="large.qbank.zip";let t=Instant::now();let exported=run(&path,"zip_export",json!({"name":name}))?;let export_ms=t.elapsed().as_millis();
   assert!(size(&exported,"bytes")?>u32::MAX as u64);assert!(size(&exported["manifest"],"rasterBytes")?>4*1024*1024*1024);
   let t=Instant::now();let inspection=run(&target,"zip_verify",json!({"name":name}))?;let verify_ms=t.elapsed().as_millis();
   let t=Instant::now();let restored=run(&target,"zip_restore",restore_request(&inspection,name))?;let restore_ms=t.elapsed().as_millis();assert_eq!(restored["restored"],true);
   let c=super::super::open(&target,false)?;
   assert_eq!(count(&c)?,records as i64+1);assert_eq!(meta(&c,"sequence")?,999_999_999);assert_eq!(meta(&c,&ink_key(s(&first_a,"generation")?,1))?,first_a);assert_eq!(meta(&c,"inkRecovery:large-0001")?,draft);
   assert_eq!(organization(&c)?["favorites"],json!(["large-0001"]));drop(c);
   for a in [current,last.unwrap()]{
    let loaded=super::super::run_with_binary(&target,"ink_read_refs",&json!({"id":a["taskId"]}),&f,Some(&mut BinaryInputs::new()))?;assert_eq!(loaded["ink"],a);assert!(!loaded["resources"].as_array().unwrap().is_empty());
   }
   Ok(json!({"resourceBytes":bytes,"distinctLargeResources":records,"archiveBytes":exported["bytes"],"manifest":exported["manifest"],"seedMs":seed_ms,"exportMs":export_ms,"verifyMs":verify_ms,"restoreMs":restore_ms,"peakProcessRssBytes":peak_rss(),"initialFreeBytes":initial,"restored":true,"history":true,"protectedDraft":true,"organization":true,"maxNumber":true,"binaryReadReopen":true}))
  })();
  stop.store(true,Ordering::Relaxed);let _=sampler.join();let mut report=result?;report["peakAdditionalDiskBytes"]=json!(initial.saturating_sub(minimum.load(Ordering::Relaxed)));
  println!("ZIP64_LARGE_RESULT {}",report);
  if let Some(p)=std::env::var_os("QO_ZIP64_EVIDENCE"){let p=PathBuf::from(p);fs::create_dir_all(p.parent().context("evidence")?)?;fs::write(p,serde_json::to_vec_pretty(&report)?)?;}
  Ok(())
 }
 #[test]
 fn zip_bank_committed_outcome_and_protection()->Result<()>{
  let dir=tempfile::tempdir()?;let path=dir.path().join("bank.sqlite3");let f=AtomicBool::new(false);
  let call=|op:&str,p:Value|super::super::run(&path,op,&p,&f);
  call("open",json!({}))?;call("migrate_v4",json!({}))?;
  call("create",json!({"record":task("archived"),"now":"2026-12-14"}))?;
  call("zip_export",json!({"name":"prior.qbank.zip"}))?;
  let issued=call("create",json!({"record":task("later"),"now":"2026-12-14"}))?["bankNumber"].as_i64().unwrap();
  let inspect=call("zip_verify",json!({"name":"prior.qbank.zip"}))?;
  let mut request=restore_request(&inspect,"prior.qbank.zip");request["_injectAfterCommit"]=json!(true);
  let result=call("zip_restore",request)?;assert_eq!(result["status"],"committed-unverified");assert_eq!(result["restored"],true);assert_eq!(result["verified"],false);
  assert_eq!(call("state",json!({}))?["count"],1);
  let names=call("zip_protect_list",json!({}))?;let first=&names.as_array().unwrap()[0];assert_eq!(first["contents"]["tasks"],2);
  let next=call("create",json!({"record":task("new"),"now":"2026-12-14"}))?;assert!(next["bankNumber"].as_i64().unwrap()>issued);
  assert!(call("zip_protect_export",json!({"snapshot":"../bank.sqlite3","name":"bad.qbank.zip"})).is_err());
  call("zip_protect_export",json!({"snapshot":first["name"],"name":"protect.qbank.zip"}))?;
  let restored=call("zip_verify",json!({"name":"protect.qbank.zip"}))?;
  assert_eq!(restored["manifest"]["tasks"],2);
  let result=call("zip_restore",restore_request(&restored,"protect.qbank.zip"))?;assert_eq!(result["status"],"committed-verified");
  assert!(call("get",json!({"id":"later"}))?.is_object());assert!(call("zip_protect_list",json!({}))?.as_array().unwrap().len()>=2);
  Ok(())
 }
 fn fixture_canonical(v:&Value)->Result<String>{
  Ok(match v{
   Value::Array(a)=>format!("[{}]",a.iter().map(fixture_canonical).collect::<Result<Vec<_>>>()?.join(",")),
   Value::Object(o)=>{let mut fields=o.iter().collect::<Vec<_>>();fields.sort_by(|a,b|a.0.encode_utf16().cmp(b.0.encode_utf16()));format!("{{{}}}",fields.into_iter().map(|(k,x)|Ok(format!("{}:{}",serde_json::to_string(k)?,fixture_canonical(x)?))).collect::<Result<Vec<_>>>()?.join(","))},
   Value::Number(n)=>{let x=n.as_f64().context("ARCHIVE_NUMBER")?;if x==0.0{"0".into()}else{ryu_js::Buffer::new().format_finite(x).to_owned()}},
   _=>serde_json::to_string(v)?
  })
 }
 #[test]
 fn zip_bank_exchange_browser_profile()->Result<()>{
  let Some(root)=std::env::var_os("QO_ZIP_EXCHANGE_ROOT") else{return Ok(())};
  ensure!(std::env::var("GITHUB_ACTIONS").as_deref()==Ok("true")&&std::env::var("RUNNER_ENVIRONMENT").as_deref()==Ok("github-hosted"),"disposable runner only");
  let root=PathBuf::from(root);let dir=tempfile::Builder::new().prefix("exchange-").tempdir_in(&root)?;
  let path=dir.path().join("bank.sqlite3");let f=AtomicBool::new(false);
  let call=|op:&str,p:Value|super::super::run(&path,op,&p,&f);
  call("open",json!({}))?;call("migrate_v4",json!({}))?;
  fs::create_dir_all(dir.path().join("archive-test"))?;
  fs::copy(root.join("browser.qbank.zip"),dir.path().join("archive-test/browser.qbank.zip"))?;
  let inspection=call("zip_verify",json!({"name":"browser.qbank.zip"}))?;
  assert_eq!(inspection["manifest"]["schema"],6);
  assert_eq!(inspection["manifest"]["tasks"],1);
  let restored=call("zip_restore",restore_request(&inspection,"browser.qbank.zip"))?;
  assert_eq!(restored["status"],"committed-verified");
  let c=super::super::open(&path,false)?;
  assert_eq!(count(&c)?,1);
  assert_eq!(get(&c,"archive",true)?.context("restored task")?["task"]["prompt"],"Synthetic ZIP archive");
  assert_eq!(c.query_row("SELECT count(*) FROM ink_vectors",[],|r|r.get::<_,i64>(0))?,1);
  assert_eq!(c.query_row("SELECT count(*) FROM meta WHERE key LIKE 'ink:%'",[],|r|r.get::<_,i64>(0))?,2);
  assert!(optional_meta(&c,"inkRecovery:archive")?.is_object());
  let expected:Value=serde_json::from_slice(&fs::read(root.join("expected.json"))?)?;
  let restored_task=get(&c,"archive",true)?.context("restored task")?;
  assert_eq!(js_digest(&restored_task["task"])?,js_digest(&expected["task"])?);
  assert_eq!(restored_task["bankNumber"],expected["link"]["number"]);assert_eq!(restored_task["createdAt"],expected["link"]["createdAt"]);
  let g=s(&restored_task,"inkGeneration")?;assert_eq!(meta(&c,&ink_key(g,1))?,expected["prior"]);assert_eq!(meta(&c,&ink_key(g,2))?,expected["ink"]);
  let inline=optional_meta(&c,"inkRecovery:inline-draft")?;assert_eq!(inline["token"],expected["inline"]["token"]);
  let data=recovery_body("inline-draft",&inline)?;assert_eq!(data["inkDraft"]["record"]["sha256"],expected["inline"]["hash"]);assert_eq!(data["inkDraft"]["resources"],expected["inline"]["resources"]);
  assert_eq!(c.query_row("SELECT state FROM ink_catalogue WHERE task_id='archive'",[],|r|r.get::<_,String>(0))?,"ready");
  let matches=call("list",json!({"filters":{"search":"synthetic zip"},"limit":30,"offset":0,"includeImages":false}))?;
  assert_eq!(matches["total"],1,"rebuilt native derived search");
  drop(c);
  let exported=call("zip_export",json!({"name":"native.qbank.zip"}))?;
  assert_eq!(exported["manifest"]["schema"],4);
  fs::copy(dir.path().join("archive-test/native.qbank.zip"),root.join("native.qbank.zip"))?;
  for schema in 1..=4{
   let path=dir.path().join(format!("legacy-{schema}.sqlite3"));let mut backup:Value=serde_json::from_slice(&fs::read(root.join(format!("backup-schema-{schema}.json")))?)?;
   let manifest=backup.as_object_mut().unwrap().remove("manifest").context("manifest")?;
   let canonical=fixture_canonical(&backup)?;ensure!(sha(canonical.as_bytes())==s(&manifest,"sha256")?,"legacy fixture canonical");
   super::super::run(&path,"open",&json!({}),&f)?;super::super::run(&path,"migrate_v4",&json!({}),&f)?;
   let state=super::super::run(&path,"state",&json!({}),&f)?;
   let result=super::super::run(&path,"restore",&json!({"canonical":canonical,"sha256":manifest["sha256"],"generation":state["generation"],"mode":"empty"}),&f)?;
   assert_eq!(result["verified"],true);
   let c=super::super::open(&path,false)?;assert_eq!(get(&c,"archive",true)?.unwrap(),backup["records"][0]);
   if schema>=3{let pin=backup["meta"]["ink"]["versions"].as_array().unwrap().last().unwrap();assert_eq!(meta(&c,&ink_key(s(pin,"generation")?,n(pin,"revision")?))?,*pin);}
   println!("PASS native legacy backup v3 schema {schema}");
  }
  println!("PASS native exact editable original, graph, diagram, historical witness, inline recovery and permanent QWORK identity");
  Ok(())
 }
 #[test]
 #[ignore="isolated native WebView2 catalogue fixture"]
 fn zip_bank_seed_native_catalogue()->Result<()>{
  ensure!(std::env::var("GITHUB_ACTIONS").as_deref()==Ok("true")&&std::env::var("RUNNER_ENVIRONMENT").as_deref()==Ok("github-hosted")&&std::env::var("QO_NATIVE_CATALOGUE_TEST").as_deref()==Ok("1"),"disposable runner only");
  let path=PathBuf::from(std::env::var_os("QO_NATIVE_CATALOGUE_DB").context("fixture path")?);
  let expected=PathBuf::from(std::env::var_os("APPDATA").context("APPDATA")?).join("com.quantumoffice.desktop").join("bank.sqlite3");
  ensure!(path==expected,"unexpected fixture path");
  let mut c=super::super::open(&path,false)?;ensure!(count(&c)?==1&&catalogue_enabled(&c)?,"fresh v4 fixture required");
  let row=get(&c,"s1",false)?.context("real witness template")?;
  ensure!(n(&row,"bankNumber")?==1,"template number");
  let pin=meta(&c,&ink_key(s(&row,"inkGeneration")?,n(&row,"inkRevision")?))?;
  attachment_check(&pin)?;
  ensure!(pin["ink"]["pages"].as_array().unwrap().iter().any(|p|p["strokes"].as_array().is_some_and(|s|!s.is_empty()))&&pin["layout"][0]["markup"].as_str().is_some_and(|s|!s.is_empty()),"real nonempty Ink witness required");
  ensure!(ink_refs(&pin)?.is_empty(),"stroke-only fixture");
  let start=std::time::Instant::now();
  let tx=c.transaction_with_behavior(TransactionBehavior::Immediate)?;
  for i in 2..=100000i64{
   let mut x=row.clone();let id=format!("s{i}");x["id"]=json!(id);x["bankNumber"]=json!(if i==100000{999999999}else{i});
   if i<=25000{
    let mut a=pin.clone();let g=format!("catalogue-generation-{i}");a["taskId"]=json!(id);a["generation"]=json!(g);a.as_object_mut().unwrap().remove("sha256");a["sha256"]=json!(js_digest(&a)?);
    x["inkGeneration"]=json!(g);x["inkRevision"]=a["revision"].clone();
    set(&tx,&ink_key(&g,n(&a,"revision")?),&a)?;
    if i>20000{x["task"]["prompt"]=json!("Synthetic catalogue fixture changed");}
   }else{
    x.as_object_mut().unwrap().remove("inkGeneration");x.as_object_mut().unwrap().remove("inkRevision");
    x["task"]["id"]=json!(format!("catalogue-task-{i}"));x["task"]["prompt"]=json!(format!("Synthetic velocity {i:06}"));
   }
   write(&tx,&x,None,false)?;
  }
  set(&tx,"sequence",&json!(999999999))?;set(&tx,"generation",&json!(gen(&tx)?+1))?;
  set(&tx,"organization",&json!({"favorites":[],"recent":[],"collections":[{"id":"scale","name":"Synthetic collection","ids":["s25001","s100000"]}]}))?;
  tx.commit()?;drop(c);let seed_ms=start.elapsed().as_millis();
  let f=AtomicBool::new(false);let call=|op:&str,p:Value|super::super::run(&path,op,&p,&f);
  let name="catalogue-100k.qbank.zip";let t=std::time::Instant::now();let exported=call("zip_export",json!({"name":name}))?;let export_ms=t.elapsed().as_millis();
  let t=std::time::Instant::now();let plan=call("zip_verify",json!({"name":name}))?;let verify_ms=t.elapsed().as_millis();
  let t=std::time::Instant::now();let restored=call("zip_restore",restore_request(&plan,name))?;let restore_ms=t.elapsed().as_millis();
  assert_eq!(restored["status"],"committed-verified");
  let c=super::super::open(&path,false)?;assert_eq!(count(&c)?,100000);assert_eq!(meta(&c,"sequence")?,999999999);
  let unknown:i64=c.query_row("SELECT count(*) FROM ink_catalogue WHERE state='unknown'",[],|r|r.get(0))?;assert_eq!(unknown,0);
  assert_eq!(c.query_row("SELECT count(*) FROM ink_catalogue WHERE state='ready'",[],|r|r.get::<_,i64>(0))?,20000);
  assert_eq!(c.query_row("SELECT count(*) FROM ink_catalogue WHERE state='review'",[],|r|r.get::<_,i64>(0))?,5000);
  assert_eq!(get(&c,"s100000",false)?.unwrap()["bankNumber"],999999999);
  println!("NATIVE_CATALOGUE_SEED {}",json!({"count":100000,"validWitnessClones":25000,"unknownAfterRestore":unknown,"projection":restored["projection"],"seedMs":seed_ms,"archiveBytes":exported["bytes"],"exportMs":export_ms,"verifyMs":verify_ms,"restoreMs":restore_ms}));
  Ok(())
 }
 #[test]
 fn zip_bank_canonical_numbers()->Result<()>{
  assert_eq!(js_digest(&json!({"z":1.0,"a":-0.0,"b":1e-7,"c":1e21}))?,sha(br#"{"a":0,"b":1e-7,"c":1e+21,"z":1}"#));Ok(())
 }
}
