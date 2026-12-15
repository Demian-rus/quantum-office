/* BANK-ZIP64 v1, logical profile 6. Only disposable experimental IDB.
 * Same entry names and column order as native profile 4; derived SQL fields
 * are empty placeholders. Never extract filenames or load the whole ZIP. */
import {bankRequest,bankTransaction,bankCatalogueWrite,bankInkKey,bankGenerationCancel,bankCompactRecovery,bankRecoveryDecode,bankHash,BankStorageError} from './bank-repository.js';
import {bankAssetSHA,bankAssetUnpack,bankAssetValidate,bankAssetValidateRaster,bankExtraRefs,BANK_ASSET_STORE} from './bank-assets.js';
import {INK_VECTOR_STORE,inkVerifyResource,inkArchiveRefs,inkResourceEqual} from './ink/image-resources.js';
import {bankValidateExamYears,bankOrganization,bankOrganizationIds} from './bank-backup.js';
import {qwComparableTask} from './work-classification.js';
const BZ_TABLES=['meta','tasks','assets','ink_vectors','task_assets','ink_raster_refs','ink_vector_refs','ink_recovery_raster_refs','ink_recovery_vector_refs'];
const BZ_WIDTH=[2,8,4,3,4,3,3,3,3],BZ_TOTAL=128*1024**3,BZ_CENTRAL=128*1024**2,BZ_MAX_ENTRIES=1000000,BZ_CHUNK=1024**2,BZ_RESOURCE=32*1024**2;
const bzEncoder=new TextEncoder(),bzHashOK=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const bzName=t=>'tables/'+t+'.jsonl',bzError=(message,code='ARCHIVE_INVALID')=>new BankStorageError(message,code);
function bzCheck(ok,message){if(!ok)throw bzError(message);}
function bzInteger(n,min=0,max=Number.MAX_SAFE_INTEGER){return Number.isSafeInteger(n)&&n>=min&&n<=max;}
const bzJSON=v=>InkContract.canonical(v);
const bzEqual=(a,b)=>bzJSON(a)===bzJSON(b);
function bzScope(repo){bzCheck(repo.experimentalCompactRecovery&&(/^qo-scale-compact-[a-z0-9-]+$/.test(repo.dbName)||repo.productionIntegration&&repo.dbName==='quantum-office-bank'),'Архивы поколений недоступны');}
function bzZip(){bzCheck(globalThis.zip?.ZipReader&&globalThis.sha256?.create,'ZIP64: библиотека недоступна');globalThis.zip.configure({useWebWorkers:false,chunkSize:BZ_CHUNK});return globalThis.zip;}
function bzRasterName(key,mime,hash,size){bzCheck(/^image\/(png|jpeg|webp)$/.test(mime)&&bzHashOK(hash)&&key===mime+':'+hash&&bzInteger(size,1,BZ_RESOURCE),'ZIP64: неверный ресурс');return 'raster/'+mime.slice(6)+'/'+hash;}
function bzProgress(fn,stage,done,total){fn?.({stage,done,total:total??null});}
const bzInternal=k=>k.startsWith('__qoArchive')||k==='__qoStorageMigration';
const bzEnvelopeKeys=new Set(['legacyMigration','legacyBackup','assetMigration','lastBackup','lastRestore']);
async function bzGet(repo,store,key){return bankTransaction(repo._db(),store,'readonly',(tx,set,fail)=>{const r=tx.objectStore(store).get(key);r.onsuccess=()=>set(r.result);r.onerror=()=>fail(r.error);});}
async function bzPut(repo,store,row,add=false){
 return bankTransaction(repo._db(),store,'readwrite',(tx,set,fail)=>{
  const s=tx.objectStore(store),r=add?s.add(row):s.put(row);r.onerror=()=>fail(r.error);if(store==='tasks')bankCatalogueWrite(tx,row);
 });
}
async function* bzRows(repo,store,signal){
 let last=null;
 for(;;){
  bankGenerationCancel(signal);
  // One object at a time: an asset cursor never collects the whole bank.
  const row=await bankTransaction(repo._db(),store,'readonly',(tx,set,fail)=>{
   const q=tx.objectStore(store).openCursor(last===null?null:IDBKeyRange.lowerBound(last,true));q.onerror=()=>fail(q.error);
   q.onsuccess=()=>set(q.result?{key:q.result.key,value:q.result.value}:null);
  });
  if(!row)return;last=row.key;yield row.value;
 }
}
function bzMetaValue(row){return bzEnvelopeKeys.has(row.key)?row:row.value;}
async function* bzMeta(repo,signal){
 // Merge required native defaults into sorted stream, without collecting meta.
 const defaults=[['generation',0],['legacyBackup',null],['legacyMigration',null],['sequence',0]];let i=0;
 for await(const row of bzRows(repo,'meta',signal)){
  if(bzInternal(row.key))continue;
  while(i<defaults.length&&defaults[i][0]<row.key){yield [defaults[i][0],bzJSON(defaults[i][1])];i++;}
  if(i<defaults.length&&defaults[i][0]===row.key)i++;
  yield [row.key,bzJSON(bzMetaValue(row))];
 }
 while(i<defaults.length){yield [defaults[i][0],bzJSON(defaults[i][1])];i++;}
}
function bzTaskLinks(row){
 const links=[];
 if(row.imageAsset)links.push([row.id,'image',row.imageAsset.key,row.imageAsset.suffix]);
 for(const [i,item] of (row.task?.illustrations||[]).entries())if(item.kind==='image'){
  bzCheck(item.asset,'ZIP64: отсутствует рисунок');links.push([row.id,'illustration-'+i,item.asset.key,item.asset.suffix]);
  if(item.illustration){bzCheck(item.illustration.asset,'ZIP64: отсутствует оригинал рисунка');links.push([row.id,'original-'+i,item.illustration.asset.key,item.illustration.asset.suffix]);}
 }
 return links.sort((a,b)=>a[1]<b[1]?-1:a[1]>b[1]?1:0);
}
function bzNativeTask(row){
 const copy=structuredClone(row);delete copy.imageAsset;
 for(const item of copy.task.illustrations||[])if(item.kind==='image'){
  const slim=a=>({key:a.key,suffix:a.suffix});item.asset=slim(item.asset);if(item.illustration)item.illustration.asset=slim(item.illustration.asset);
 }
 return copy;
}
async function* bzTable(repo,t,signal){
 if(t==='meta'){yield* bzMeta(repo,signal);return;}
 if(t==='tasks'||t==='task_assets'){
  for await(const row of bzRows(repo,'tasks',signal)){
   if(t==='tasks')yield [row.id,row.bankNumber,row.revision,row.createdAt,row.updatedAt,bzJSON(bzNativeTask(row)),'',''];
   else yield* bzTaskLinks(row);
  }return;
 }
 if(t==='assets'){
  for await(const row of bzRows(repo,BANK_ASSET_STORE,signal)){bzRasterName(row.key,row.mime,row.sha256,row.size);yield [row.key,row.mime,row.sha256,row.size];}return;
 }
 if(t==='ink_vectors'){
  for await(const row of bzRows(repo,INK_VECTOR_STORE,signal))yield [row.key,bzJSON(row.ref),row.data];return;
 }
 const draft=t.includes('recovery'),kind=t.includes('raster')?'raster':'vector';
 for await(const row of bzRows(repo,'meta',signal)){
  const key=row.key;
  if(draft?!key.startsWith('inkRecovery:'):!key.startsWith('ink:'))continue;
  let a=row.value;
  if(draft){if(a?.format!=='refs-v1')continue;a=JSON.parse(a.body).inkDraft.record;}
  const refs=[...inkArchiveRefs([a]).values()].filter(r=>r.kind===kind).sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0);
  for(const r of refs)yield [key,r.key,bzJSON(r)];
 }
}
function bzLineLimit(t){return t==='meta'?384*1024**2:8*1024**2;}
function bzRowStream(iterator,t,signal,desc){
 const hash=globalThis.sha256.create();
 return new ReadableStream({
  async pull(controller){try{
   bankGenerationCancel(signal);const r=await iterator.next();
   if(r.done){desc.sha256=hash.hex();controller.close();return;}
   const bytes=bzEncoder.encode(JSON.stringify(r.value)+'\n');
   bzCheck(bytes.length<=bzLineLimit(t)&&++desc.rows<=10000000,'ZIP64: лимит строки');
   desc.bytes+=bytes.length;bzCheck(desc.bytes<=BZ_TOTAL,'ZIP64: лимит таблицы');hash.update(bytes);controller.enqueue(bytes);
  }catch(e){controller.error(e);}},
  cancel(){return iterator.return?.();}
 },{highWaterMark:1});
}
async function bzSpace(bytes){
 const e=await navigator.storage?.estimate?.();
 bzCheck(e&&Number.isFinite(e.quota)&&Number.isFinite(e.usage),'ZIP64: браузер не сообщил доступную квоту');
 if(e.quota-e.usage<bytes+64*1024**2)throw bzError('Недостаточно места в хранилище браузера','ARCHIVE_SPACE');
}
async function bzOPFS(){
 try{if(navigator.storage?.getDirectory)return await navigator.storage.getDirectory();}catch{}
 throw bzError('Потоковые архивы недоступны в этом режиме браузера. Используйте поддерживаемый режим браузера с доступным хранилищем. Не переносите файл в другой профиль без резервной копии.','ARCHIVE_UNSUPPORTED');
}
async function bzDropCandidate(candidate){
 if(!candidate)return;const name=candidate.dbName,factory=candidate.factory;await candidate.close();
 await new Promise((resolve,reject)=>{const r=factory.deleteDatabase(name);r.onsuccess=()=>resolve();r.onerror=()=>reject(r.error);r.onblocked=()=>reject(bzError('Кандидат занят другой вкладкой'));});
}
// ZIP directory preflight before zip.js loads central metadata. Use exact
// classic / ZIP64 footer, single disk, no comment, bounds on count & bytes.
async function bzDirectory(file){
 bzCheck(file instanceof Blob&&bzInteger(file.size,22,BZ_TOTAL+BZ_CENTRAL+BZ_CHUNK),'ZIP64: недопустимый размер файла');
 const read=async(at,n)=>{bzCheck(bzInteger(at,0,file.size)&&at+n<=file.size,'ZIP64: границы');return new DataView(await file.slice(at,at+n).arrayBuffer());};
 const e=await read(file.size-22,22),u=(v,o)=>v.getUint16(o,true),d=(v,o)=>v.getUint32(o,true),q=(v,o)=>Number(v.getBigUint64(o,true));
 bzCheck(d(e,0)===0x06054b50&&d(e,4)===0&&u(e,8)===u(e,10)&&u(e,20)===0,'ZIP64: неверное окончание');
 let count=u(e,10),bytes=d(e,12),offset=d(e,16),end=file.size-22;
 if(count===65535||bytes===0xffffffff||offset===0xffffffff){
  const l=await read(file.size-42,20);bzCheck(d(l,0)===0x07064b50&&d(l,4)===0&&d(l,16)===1,'ZIP64: locator');
  end=q(l,8);bzCheck(end+56===file.size-42,'ZIP64: locator bounds');
  const z=await read(end,56);bzCheck(d(z,0)===0x06064b50&&q(z,4)===44&&d(z,16)===0&&d(z,20)===0&&q(z,24)===q(z,32),'ZIP64: end');
  bzCheck((count===65535||count===q(z,32))&&(bytes===0xffffffff||bytes===q(z,40))&&(offset===0xffffffff||offset===q(z,48)),'ZIP64: conflicting directory');
  count=q(z,32);bytes=q(z,40);offset=q(z,48);
 }
 bzCheck(bzInteger(count,1,BZ_MAX_ENTRIES)&&bzInteger(bytes,46,BZ_CENTRAL)&&bzInteger(offset,0,end)&&offset+bytes===end,'ZIP64: directory limits');
 // Check every central entry length and flags; no hidden extra records.
 let pos=offset;
 for(let i=0;i<count;i++){
  const h=await read(pos,46);bzCheck(d(h,0)===0x02014b50&&u(h,10)===0&&!(u(h,8)&1)&&u(h,34)===0,'ZIP64: unsupported entry');
  const name=u(h,28),extra=u(h,30),comment=u(h,32);
  bzCheck(bzInteger(name,1,128)&&extra<=1024&&comment===0,'ZIP64: central entry limits');pos+=46+name+extra;
  bzCheck(pos<=end,'ZIP64: central bounds');
 }
 bzCheck(pos===end,'ZIP64: central length');return {count,offset};
}
async function bzOpen(file,signal){
 const z=bzZip(),directory=await bzDirectory(file),reader=new z.ZipReader(new z.BlobReader(file),{useWebWorkers:false,checkSignature:true});
 try{
  const entries=new Map(),spans=[];let total=0;
  for await(const e of reader.getEntriesGenerator()){
   bankGenerationCancel(signal);const name=e.filename;
   bzCheck((name==='manifest.json'||BZ_TABLES.some(t=>bzName(t)===name)||/^raster\/(?:png|jpeg|webp)\/[a-f0-9]{64}$/.test(name))&&!entries.has(name)&&!e.directory&&!e.encrypted&&e.compressionMethod===0&&e.compressedSize===e.uncompressedSize&&!e.comment,'ZIP64: запрещённая или повторная запись');
   bzCheck(bzInteger(e.uncompressedSize,0,BZ_TOTAL)&&bzInteger(e.offset,0,directory.offset-1),'ZIP64: entry bounds');
   // Verify the local name/method and ensure stored data does not overlap.
   const h=new DataView(await file.slice(e.offset,e.offset+30).arrayBuffer());
   bzCheck(h.byteLength===30&&h.getUint32(0,true)===0x04034b50&&h.getUint16(8,true)===0&&!(h.getUint16(6,true)&1),'ZIP64: local header');
   const n=h.getUint16(26,true),x=h.getUint16(28,true),start=e.offset+30+n+x,end=start+e.uncompressedSize;
   bzCheck(n<=128&&x<=1024&&end<=directory.offset&&new TextDecoder('utf-8',{fatal:true}).decode(await file.slice(e.offset+30,e.offset+30+n).arrayBuffer())===name,'ZIP64: local entry name/bounds');
   spans.push([e.offset,end]);entries.set(name,e);total+=e.uncompressedSize;bzCheck(total<=BZ_TOTAL,'ZIP64: payload limit');
  }
  spans.sort((a,b)=>a[0]-b[0]);bzCheck(entries.size===directory.count&&spans[0][0]===0&&spans.every((s,i)=>i===0||spans[i-1][1]<=s[0]),'ZIP64: overlapping or hidden entries');
  return {reader,entries};
 }catch(e){await reader.close();throw e;}
}
async function bzBytes(entry,limit,signal){
 bzCheck(entry&&bzInteger(entry.uncompressedSize,0,limit),'ZIP64: entry size');
 bankGenerationCancel(signal);return entry.getData(new (bzZip().Uint8ArrayWriter)(),{checkSignature:true,signal,useWebWorkers:false});
}
async function bzManifest(entries,signal){
 const raw=await bzBytes(entries.get('manifest.json'),64*1024,signal),text=new TextDecoder('utf-8',{fatal:true}).decode(raw),m=JSON.parse(text);
 bzCheck(bzJSON(m)===text&&Object.keys(m).length===10&&m.format==='quantum-office-bank-zip'&&m.version===1&&m.scope==='bank'&&[4,6].includes(m.schema)&&Array.isArray(m.tables)&&m.tables.length===BZ_TABLES.length,'ZIP64: манифест');
 let total=m.rasterBytes;bzCheck(bzInteger(total,0,BZ_TOTAL)&&bzInteger(m.rasterCount,0,BZ_MAX_ENTRIES)&&bzInteger(m.tasks,0,10000000)&&bzInteger(m.sequence,0,999999999),'ZIP64: totals');
 for(const [i,d] of m.tables.entries()){
  bzCheck(Object.keys(d).length===4&&d.name===bzName(BZ_TABLES[i])&&bzHashOK(d.sha256)&&bzInteger(d.rows,0,10000000)&&bzInteger(d.bytes,0,BZ_TOTAL)&&entries.get(d.name)?.uncompressedSize===d.bytes,'ZIP64: table descriptor');total+=d.bytes;
 }
 bzCheck(total===m.payloadBytes&&total<=BZ_TOTAL&&entries.size===m.rasterCount+BZ_TABLES.length+1,'ZIP64: inventory');
 return m;
}
async function bzReadRows(entry,d,t,signal,consume){
 const hash=globalThis.sha256.create(),decoder=new TextDecoder('utf-8',{fatal:true});let rows=0,bytes=0,lineBytes=0,parts=[],prior=null;
 const width=BZ_WIDTH[BZ_TABLES.indexOf(t)];
 const compare=(a,b)=>{for(let i=0;i<a.length;i++){if(a[i]<b[i])return -1;if(a[i]>b[i])return 1;}return 0;};
 const line=async()=>{
  bzCheck(lineBytes<=bzLineLimit(t),'ZIP64: row limit');
  const data=new Uint8Array(lineBytes);let p=0;for(const x of parts){data.set(x,p);p+=x.length;}
  parts=[];lineBytes=0;const row=JSON.parse(decoder.decode(data));
  bzCheck(Array.isArray(row)&&row.length===width&&row.every(x=>typeof x==='string'||Number.isSafeInteger(x)),'ZIP64: row shape');
  const key=t==='task_assets'||t.includes('_refs')?row.slice(0,2):row.slice(0,1);
  bzCheck(key.every(x=>typeof x==='string')&&(!prior||compare(prior,key)<0),'ZIP64: unordered or duplicate row');prior=key;
  bzCheck(++rows<=d.rows,'ZIP64: row count');await consume(row);
 };
 let firstError;
 try{await entry.getData(new WritableStream({async write(chunk){try{
  bankGenerationCancel(signal);bytes+=chunk.length;bzCheck(bytes<=d.bytes,'ZIP64: table bytes');hash.update(chunk);
  let start=0;
  for(let i=0;i<chunk.length;i++)if(chunk[i]===10){const x=chunk.slice(start,i);parts.push(x);lineBytes+=x.length;await line();start=i+1;}
  if(start<chunk.length){const x=chunk.slice(start);parts.push(x);lineBytes+=x.length;bzCheck(lineBytes<=bzLineLimit(t),'ZIP64: row limit');}
 }catch(e){firstError=e;throw e;}}}),{checkSignature:true,signal,useWebWorkers:false});}catch(e){throw firstError||e;}
 bzCheck(!lineBytes&&rows===d.rows&&bytes===d.bytes&&hash.hex()===d.sha256,'ZIP64: SHA-256 или размер таблицы');
}
async function bzMetaInsert(repo,key,raw){
 bzCheck(!bzInternal(key)&&key.length<=300,'ZIP64: metadata key');const value=JSON.parse(raw);
 if(bzEnvelopeKeys.has(key)){
  if(value===null){if(key==='legacyMigration')await bzPut(repo,'meta',{key,state:'none'});return;}
  bzCheck(value&&typeof value==='object'&&!Array.isArray(value)&&(!value.key||value.key===key),'ZIP64: metadata envelope');await bzPut(repo,'meta',{...value,key});
 }else if(key!=='inkBank'||value!==null)await bzPut(repo,'meta',{key,value});
}
async function bzAsset(repo,key){const a=await bzGet(repo,BANK_ASSET_STORE,key);bzCheck(a,'ZIP64: missing resource');return a;}
async function bzLink(repo,[id,role,key,suffix]){
 const row=await bzGet(repo,'tasks',id),a=await bzAsset(repo,key);
 bzCheck(row&&typeof suffix==='string'&&suffix.length<=4,'ZIP64: task asset link');
 const ref={key,mime:a.mime,sha256:a.sha256,size:a.size,suffix};
 if(role==='image'){bzCheck(!row.imageAsset,'ZIP64: duplicate image');row.imageAsset=ref;}
 else{
  const m=/^(illustration|original)-(\d+)$/.exec(role);bzCheck(m,'ZIP64: unknown task asset role');const i=Number(m[2]),item=row.task.illustrations?.[i],target=m[1]==='original'?item?.illustration:item;
  bzCheck(item?.kind==='image'&&target?.asset?.key===key&&target.asset.suffix===suffix&&!target.asset.mime,'ZIP64: illustration link');target.asset=ref;
 }
 await bzPut(repo,'tasks',row);
}
async function bzValidateCandidate(repo,manifest,signal){
 const stamp=await repo._archiveStamp();bzCheck(stamp.count===manifest.tasks&&stamp.sequence===manifest.sequence,'ZIP64: task/sequence totals');
 let max=0;
 for await(const row of bzRows(repo,'tasks',signal)){
  bzCheck(typeof row.id==='string'&&row.id.length>0&&row.id.length<=80&&bzInteger(row.bankNumber,1,999999999)&&bzInteger(row.revision,1)&&typeof row.createdAt==='string'&&typeof row.updatedAt==='string'&&row.task?.image===''&&row.type===row.task.type,'ZIP64: invalid task');
  max=Math.max(max,row.bankNumber);bankValidateExamYears(row);
  const refs=[...(row.imageAsset?[row.imageAsset]:[]),...bankExtraRefs(row)],assets=new Map();
  for(const ref of refs){const a=await bzAsset(repo,ref.key);bankAssetValidate(a,ref);assets.set(ref.key,a);}
  const hydrated=bankAssetUnpack(row,assets);
  // Same application normalizer used by legacy backup inspection. No
  // normalization changes may be silently persisted.
  const clean=repo._clean(hydrated);
  bzCheck(bzEqual(clean.task,qwComparableTask(hydrated.task)),'ZIP64: task normalization changes content');
  bzCheck(row.task.figure!=='image'||row.imageAsset,'ZIP64: missing visible task raster');
  for(const ref of [...(row.task.figure==='image'?[row.imageAsset]:[]),...bankExtraRefs(row)])await bankAssetValidateRaster(assets.get(ref.key));
  if(row.inkGeneration){
   const a=(await bzGet(repo,'meta',bankInkKey(row.inkGeneration,row.inkRevision)))?.value;
   bzCheck(a&&a.taskId===row.id&&a.born===row.createdAt&&a.bankId===stamp.bankId&&a.generation===row.inkGeneration&&a.revision===row.inkRevision,'ZIP64: current Ink pin');
  }else bzCheck(row.inkRevision==null,'ZIP64: incomplete Ink pin');
 }
 bzCheck(max<=stamp.sequence,'ZIP64: number high-water');
 const legacy=await bzGet(repo,'meta','legacyMigration');
 if(legacy?.state==='complete'){const backup=await bzGet(repo,'meta','legacyBackup');bzCheck(backup?.hash===legacy.hash&&typeof backup.raw==='string'&&bankHash(backup.raw)===legacy.hash,'ZIP64: legacy migration');}
 const org=(await bzGet(repo,'meta','organization'))?.value;
 if(org){bankOrganization(org);for(const id of bankOrganizationIds(org))bzCheck(await bzGet(repo,'tasks',id),'ZIP64: organization link');}
 let drafts=0,history=0;
 for await(const row of bzRows(repo,'meta',signal)){
  let a,inline=false;
  if(row.key.startsWith('ink:')){
   a=row.value;await InkContract.verify(a);history++;
   bzCheck(a.bankId===stamp.bankId&&row.key===bankInkKey(a.generation,a.revision),'ZIP64: history key');
   if(a.revision>1){const prev=(await bzGet(repo,'meta',bankInkKey(a.generation,a.revision-1)))?.value;bzCheck(prev&&prev.bankId===a.bankId&&prev.taskId===a.taskId&&prev.born===a.born,'ZIP64: history gap');}
  }else if(row.key.startsWith('inkRecovery:')){
   const id=row.key.slice(12),e=row.value;drafts++;
   const info=(await bzGet(repo,'meta','inkRecoveryInfo:'+id))?.value;bzCheck(bzEqual(info,e.info),'ZIP64: recovery info');
   if(e.format==='refs-v1')a=(await bankCompactRecovery(id,e)).inkDraft.record;
   else{await bankRecoveryDecode(id,e);inline=true;}
  }else if(row.key.startsWith('inkRecoveryInfo:')){
   bzCheck(await bzGet(repo,'meta','inkRecovery:'+row.key.slice(16)),'ZIP64: orphan recovery info');continue;
  }else continue;
  if(inline)continue;
  for(const r of inkArchiveRefs([a]).values()){
   bankGenerationCancel(signal);
   if(r.kind==='raster'){const data=await bzAsset(repo,r.key);bankAssetValidate(data,r);await inkVerifyResource({ref:r,data:new Blob([data.bytes],{type:r.mime})});}
   else{const data=await bzGet(repo,INK_VECTOR_STORE,r.key);bzCheck(data&&inkResourceEqual(data.ref,r),'ZIP64: missing vector');await inkVerifyResource({ref:r,data:data.data});}
  }
 }
 return {drafts,history};
}
async function bzCandidate(repo,file,{signal,onProgress,onCheckpoint}={}){
 bzScope(repo);bankGenerationCancel(signal);
 const {reader,entries}=await bzOpen(file,signal);let candidate,primaryError;
 try{
  const manifest=await bzManifest(entries,signal);
  await bzSpace(manifest.payloadBytes*2);
  candidate=await repo._archiveCandidate();let rasterCount=0,rasterBytes=0,firstRow=true;
  for(const [i,t] of BZ_TABLES.entries()){
   bzProgress(onProgress,'verify-'+t,i,BZ_TABLES.length);
   const desc=manifest.tables[i],entry=entries.get(desc.name);
   const expected=t.includes('_refs')?bzTable(candidate,t,signal)[Symbol.asyncIterator]():null;
   await bzReadRows(entry,desc,t,signal,async row=>{
    if(t==='meta')await bzMetaInsert(candidate,...row);
    else if(t==='tasks'){
     const [id,n,rev,born,updated,body,search,sig]=row,a=JSON.parse(body);
     bzCheck(a.id===id&&a.bankNumber===n&&a.revision===rev&&a.createdAt===born&&a.updatedAt===updated&&a.task?.image===''&&!Object.hasOwn(a,'imageAsset')&&(manifest.schema!==6||search===''&&sig===''),'ZIP64: task row mismatch');await bzPut(candidate,'tasks',a,true);
    }else if(t==='assets'){
     const [key,mime,sha256,size]=row,name=bzRasterName(key,mime,sha256,size),data=await bzBytes(entries.get(name),BZ_RESOURCE,signal);
     bzCheck(data.length===size&&await bankAssetSHA(data)===sha256,'ZIP64: raster checksum');rasterCount++;rasterBytes+=size;
     await onCheckpoint?.('candidate-raster-write',{index:rasterCount,bytes:size});
     try{await bzPut(candidate,BANK_ASSET_STORE,{key,mime,sha256,size,bytes:data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)},true);}
     catch(e){e.archiveWriteStage='idb-raster';throw e;}
    }else if(t==='ink_vectors'){
     const [key,raw,data]=row,ref=JSON.parse(raw);bzCheck(key===ref.key,'ZIP64: vector key');await inkVerifyResource({ref,data});await bzPut(candidate,INK_VECTOR_STORE,{key,ref,data},true);
    }else if(t==='task_assets')await bzLink(candidate,row);
    else{
     const e=await expected.next();bzCheck(!e.done&&row[0]===e.value[0]&&row[1]===e.value[1]&&bzEqual(JSON.parse(row[2]),JSON.parse(e.value[2])),'ZIP64: reference mismatch');
    }
    if(firstRow){firstRow=false;await onCheckpoint?.('candidate-writing');}
   });
   if(expected)bzCheck((await expected.next()).done,'ZIP64: missing reference');
  }
  bzCheck(rasterCount===manifest.rasterCount&&rasterBytes===manifest.rasterBytes,'ZIP64: raster inventory');
  const info=await bzValidateCandidate(candidate,manifest,signal);await onCheckpoint?.('candidate-verified');bankGenerationCancel(signal);
  return {candidate,manifest,manifestSha256:await InkContract.digest(manifest),...info};
 }catch(e){primaryError=e;if(candidate)try{await bzDropCandidate(candidate);}catch(cleanup){e.archiveCleanupError=cleanup.message;}throw e;}finally{try{await reader.close();}catch(e){if(!primaryError)throw e;primaryError.archiveReaderCloseError=e.message;}}
}
async function bankZipInspect(repo,file,options={}){
 const stamp=await repo._archiveStamp(),verified=await bzCandidate(repo,file,options);
 try{
  const liveDrafts=await repo.listInkRecoveries(),archived=await verified.candidate.listInkRecoveries();
  const omitted=liveDrafts.filter(d=>!archived.some(a=>a.id===d.id&&a.token===d.token));
  return {verified:true,manifest:verified.manifest,manifestSha256:verified.manifestSha256,liveStamp:stamp,drafts:verified.drafts,history:verified.history,omittedDrafts:omitted,estimatedAdditionalBytes:verified.manifest.payloadBytes*2};
 }finally{await bzDropCandidate(verified.candidate);}
}
async function bankZipRestore(repo,file,inspection,options={}){
 bzCheck(inspection?.verified&&inspection.liveStamp&&bzHashOK(inspection.manifestSha256),'ZIP64: сначала проверьте архив');
 const verified=await bzCandidate(repo,file,options);
 let committed=false;
 try{
  bzCheck(verified.manifestSha256===inspection.manifestSha256,'ZIP64: архив изменился');
  bankGenerationCancel(options.signal);const r=await repo._archivePublish(verified.candidate,inspection.liveStamp,options);committed=r.restored===true;
  return {...r,manifest:verified.manifest,drafts:verified.drafts,history:verified.history};
 }finally{if(!committed)await bzDropCandidate(verified.candidate);}
}
const bzTempName=name=>typeof name==='string'&&/^qo-bank-(?:[a-f0-9]{64}-)?[a-f0-9-]{36}\.qbank\.zip$/.test(name);
const bzTempPrefix=async repo=>'qo-bank-'+await bankAssetSHA(new TextEncoder().encode(repo.dbName))+'-';
async function bzTempOwned(repo,name,state){
 const modern=/^qo-bank-[a-f0-9]{64}-/.test(name);
 return modern?name.startsWith(await bzTempPrefix(repo))&&(!state?.bankRoot||state.bankRoot===repo.dbName):state?.bankRoot===repo.dbName;
}
const bzTempMarker=name=>name+'.state.json';
const bzTempURLs=new Map();
async function bzTempLock(name,work,{ifAvailable=false}={}){
 bzCheck(bzTempName(name),'ZIP64: временный файл');
 if(!navigator.locks?.request)throw bzError('Браузер не поддерживает блокировку временных архивов','ARCHIVE_UNSUPPORTED');
 return navigator.locks.request('qo-archive:'+name,{mode:'exclusive',ifAvailable},lock=>{
  if(!lock)throw bzError('Временный архив используется другой вкладкой','ARCHIVE_BUSY');return work();
 });
}
async function bzTempState(root,name,record){
 const h=await root.getFileHandle(bzTempMarker(name),{create:true}),w=await h.createWritable();
 try{await w.write(JSON.stringify(record));await w.close();}catch(e){try{await w.abort();}catch{}throw e;}
}
async function bzTempRead(root,name){
 try{const h=await root.getFileHandle(bzTempMarker(name)),f=await h.getFile();if(f.size>8192)return null;const v=JSON.parse(await f.text());return v?.name===name&&['writing','verified','download-pending'].includes(v.state)?v:null;}catch{return null;}
}
async function bankZipTemporaryList(repo){
 bzScope(repo);const root=await bzOPFS(),names=new Set();
 for await(const [name] of root.entries()){
  const base=name.endsWith('.state.json')?name.slice(0,-11):name;
  if(bzTempName(base))names.add(base);
 }
 const rows=[];
 for(const name of names){
  const state=await bzTempRead(root,name);if(!await bzTempOwned(repo,name,state))continue;
  let bytes=0,exists=false;try{const f=await (await root.getFileHandle(name)).getFile();bytes=f.size;exists=true;}catch{}
  rows.push({name,bytes,exists,state:state?.state||'unclassified',createdAt:state?.createdAt||null,updatedAt:state?.updatedAt||null});
 }
 return rows.sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
}
async function bankZipTemporaryOpen(repo,name){
 bzScope(repo);return bzTempLock(name,async()=>{
  const root=await bzOPFS(),state=await bzTempRead(root,name);
  bzCheck(await bzTempOwned(repo,name,state),'ZIP64: другой банк или неизвестный владелец');
  return (await root.getFileHandle(name)).getFile();
 },{ifAvailable:true});
}
async function bankZipTemporaryDownload(repo,name,options={}){
 const file=await bankZipTemporaryOpen(repo,name);
 await bankZipInspect(repo,file,options);
 bankGenerationCancel(options.signal);
 return bzTempLock(name,async()=>{
  const root=await bzOPFS(),state=await bzTempRead(root,name);
  bzCheck(await bzTempOwned(repo,name,state),'ZIP64: другой банк или неизвестный владелец');
  const current=await (await root.getFileHandle(name)).getFile();
  bzCheck(current.size===file.size&&current.lastModified===file.lastModified,'ZIP64: временный файл изменился');
  await bzTempState(root,name,{name,bankRoot:repo.dbName,state:'download-pending',createdAt:state?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()});
  let url=bzTempURLs.get(name);if(!url){url=URL.createObjectURL(current);bzTempURLs.set(name,url);}return url;
 });
}
async function bankZipTemporaryRemove(repo,name,{confirmed=false}={}){
 bzScope(repo);bzCheck(confirmed===true,'Подтвердите удаление временной копии; сохраните независимый проверенный файл');
 return bzTempLock(name,async()=>{
  const root=await bzOPFS(),state=await bzTempRead(root,name);
  bzCheck(await bzTempOwned(repo,name,state),'ZIP64: другой банк или неизвестный владелец');
  // No inference from elapsed time or download click: deletion is explicit.
  const url=bzTempURLs.get(name);if(url){URL.revokeObjectURL(url);bzTempURLs.delete(name);}
  for(const entry of [name,bzTempMarker(name)])try{await root.removeEntry(entry);}catch(e){if(e.name!=='NotFoundError')throw e;}
  return true;
 },{ifAvailable:true});
}
async function bankZipExport(repo,options={}){
 bzScope(repo);const name=await bzTempPrefix(repo)+crypto.randomUUID()+'.qbank.zip';
 return bzTempLock(name,()=>bzExportLocked(repo,name,options));
}
async function bzExportLocked(repo,name,{signal,onProgress,onCheckpoint}={}){
 const start=await repo._archiveStamp(),root=await bzOPFS();
 const state={name,bankRoot:repo.dbName,state:'writing',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
 // Disk-backed OPFS staging. No BlobWriter fallback: unsupported environments
 // must explain the restriction instead of silently constructing a huge Blob.
 let estimate=0;
 for await(const a of bzRows(repo,BANK_ASSET_STORE,signal)){estimate+=a.size;bzCheck(estimate<=BZ_TOTAL,'ZIP64: resource limits');}
 await bzSpace(estimate*3);
 await bzTempState(root,name,state);
 const handle=await root.getFileHandle(name,{create:true});let sink,closed=false,confirmed=false;
 try{sink=await handle.createWritable({keepExistingData:false});}catch(e){try{await root.removeEntry(name);await root.removeEntry(bzTempMarker(name));}catch{}throw e;}
 try{
  const z=bzZip(),writer=new z.ZipWriter(sink,{level:0,zip64:true,supportZip64SplitFile:false,useWebWorkers:false,bufferedWrite:false}),tables=[];let payloadBytes=0,rasterCount=0,rasterBytes=0;
  for(const [i,t] of BZ_TABLES.entries()){
   bankGenerationCancel(signal);bzProgress(onProgress,'export-'+t,i,BZ_TABLES.length);
   const d={name:bzName(t),rows:0,bytes:0,sha256:null};
   await writer.add(d.name,bzRowStream(bzTable(repo,t,signal),t,signal,d),{level:0,zip64:true,signal,useWebWorkers:false});
   bzCheck(bzHashOK(d.sha256),'ZIP64: unfinished table');tables.push(d);payloadBytes+=d.bytes;bzCheck(payloadBytes<=BZ_TOTAL,'ZIP64: payload limit');
   if(i===0)await onCheckpoint?.('zip-writing');
  }
  for await(const a of bzRows(repo,BANK_ASSET_STORE,signal)){
   // OPFS may reserve quota lazily or retain an open writer's old quota.
   // Detect concurrent origin consumption during the actual export as well.
   await bzSpace(a.size);
   const name=bzRasterName(a.key,a.mime,a.sha256,a.size);bzCheck(a.bytes instanceof ArrayBuffer&&a.bytes.byteLength===a.size&&await bankAssetSHA(new Uint8Array(a.bytes))===a.sha256,'ZIP64: source raster checksum');
   rasterCount++;rasterBytes+=a.size;payloadBytes+=a.size;bzCheck(rasterCount+BZ_TABLES.length+1<=BZ_MAX_ENTRIES&&payloadBytes<=BZ_TOTAL,'ZIP64: resource limits');
   await onCheckpoint?.('zip-raster-write',{index:rasterCount,bytes:a.size});
   // The estimate cannot reserve space. Propagate actual writer errors
   // (including quota changes between the guard and this write).
   try{await writer.add(name,new z.BlobReader(new Blob([a.bytes])),{level:0,zip64:true,signal,useWebWorkers:false});}
   catch(e){e.archiveWriteStage='opfs-raster';throw e;}
   bzProgress(onProgress,'export-raster',rasterBytes,null);
  }
  const end=await repo._archiveStamp();bzCheck(bzEqual(start,end),'Банк изменился во время экспорта. Копия не создана.');
  const manifest={format:'quantum-office-bank-zip',version:1,scope:'bank',schema:6,tables,rasterCount,rasterBytes,payloadBytes,tasks:start.count,sequence:start.sequence};
  try{await writer.add('manifest.json',new z.TextReader(bzJSON(manifest)),{level:0,zip64:true,signal,useWebWorkers:false});}catch(e){e.archiveWriteStage='opfs-manifest';throw e;}
  try{await writer.close(undefined,{zip64:true,supportZip64SplitFile:false});closed=true;}catch(e){e.archiveWriteStage='opfs-close';throw e;}
  const file=await handle.getFile(),verified=await bzCandidate(repo,file,{signal,onProgress});
  try{bzCheck(bzEqual(manifest,verified.manifest),'ZIP64: self verification');}finally{await bzDropCandidate(verified.candidate);}
  confirmed=true;state.state='verified';state.updatedAt=new Date().toISOString();
  await bzTempState(root,name,state);
  // Once verified, even cancellation must not erase the only completed file.
  bankGenerationCancel(signal);
  return {verified:true,name,file,manifest,bytes:file.size,
   dispose:()=>bankZipTemporaryRemove(repo,name,{confirmed:true}),
   async downloadURL(){
    return bzTempLock(name,async()=>{
     state.state='download-pending';state.updatedAt=new Date().toISOString();await bzTempState(root,name,state);
     let url=bzTempURLs.get(name);if(!url){url=URL.createObjectURL(file);bzTempURLs.set(name,url);}return url;
    });
   }};
 }catch(e){
  if(!closed)try{await sink.abort(e);}catch{}
  // Retain a closed file whose verification outcome is uncertain, including
  // failure to persist the verified sidecar. Unfinished writes owned by this
  // invocation can be discarded; crash leftovers are discovered explicitly.
  if(!closed&&!confirmed)try{await root.removeEntry(name);await root.removeEntry(bzTempMarker(name));}catch{}
  throw e;
 }
}
export {bzValidateCandidate,bankZipExport,bankZipInspect,bankZipRestore,bankZipTemporaryList,bankZipTemporaryRemove,bankZipTemporaryOpen,bankZipTemporaryDownload};
