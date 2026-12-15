/* Production IndexedDB v5 -> v6. Separate verified copy and strict journal.
 * The v6 versionchange transaction re-hashes the current source, not a stale
 * snapshot. An older tab cannot write through a committed schema upgrade. */
import {bzValidateCandidate} from './bank-zip64.js';
import {bankCatalogueEntry} from './bank-repository.js';
const BM_ROOT='quantum-office-bank',BM_JOURNAL=BM_ROOT+'-migration-journal',BM_MARKER='__qoStorageMigration';
const BM_STORES=["assets","inkVectors","meta","tasks"];
function bmError(message,code='MIGRATION_INVALID'){return Object.assign(Error(message),{code});}
function bmEnsure(ok,message,code){if(!ok)throw bmError(message,code);}
function bmTx(db,stores,mode,work){
 return new Promise((resolve,reject)=>{
  let tx;try{tx=mode==='readwrite'?db.transaction(stores,mode,{durability:'strict'}):db.transaction(stores,mode);}catch(e){reject(e);return;}
  let result,error;const fail=e=>{error=e;try{tx.abort();}catch{}};
  tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(error||tx.error||bmError('Транзакция перехода отменена'));
  try{work(tx,v=>result=v,fail);}catch(e){fail(e);}
 });
}
function bmGet(db,store,key){return bmTx(db,store,'readonly',(tx,set)=>{const q=tx.objectStore(store).get(key);q.onsuccess=()=>set(q.result);});}
function bmPut(db,store,row){return bmTx(db,store,'readwrite',tx=>tx.objectStore(store).put(row));}
function bmCount(db,store){return bmTx(db,store,'readonly',(tx,set)=>{const q=tx.objectStore(store).count();q.onsuccess=()=>set(q.result);});}
function bmProbe(factory,name){
 return new Promise((resolve,reject)=>{
  const q=factory.open(name);let absent=false,blocked=false;
  q.onupgradeneeded=e=>{absent=e.oldVersion===0;q.transaction.abort();};
  q.onerror=()=>absent?resolve(null):reject(q.error);
  q.onblocked=()=>{blocked=true;reject(bmError('Другая вкладка удерживает банк','MIGRATION_BUSY'));};
  q.onsuccess=()=>{const db=q.result;if(blocked)db.close();else{db.onversionchange=()=>db.close();resolve(db);}};
 });
}
function bmOpenJournal(factory){
 return new Promise((resolve,reject)=>{
  const q=factory.open(BM_JOURNAL,1);
  q.onupgradeneeded=()=>q.result.createObjectStore('attempts',{keyPath:'id'});
  q.onerror=()=>reject(q.error);q.onblocked=()=>reject(bmError('Журнал занят','MIGRATION_BUSY'));
  q.onsuccess=()=>resolve(q.result);
 });
}
function bmDigest(){bmEnsure(globalThis.sha256?.create,'SHA-256 недоступен');return globalThis.sha256.create();}
function bmHashRow(hash,store,key,row){
 if(store==='meta'&&key===BM_MARKER)return;
 let value=row;
 if(store==='assets'){
  bmEnsure(row.bytes instanceof ArrayBuffer&&row.bytes.byteLength===row.size,'Повреждён исходный ресурс');
  const actual=globalThis.sha256(new Uint8Array(row.bytes));
  bmEnsure(actual===row.sha256,'Контрольная сумма исходного изображения не совпадает');
  const {bytes,...rest}=row;value={...rest,bytesSha256:actual};
 }
 const encoded=JSON.stringify([store,key,value]);hash.update(encoded.length+':'+encoded);
}
function bmStores(db){const names=[...db.objectStoreNames].filter(x=>x!=='inkCatalogue').sort();bmEnsure(JSON.stringify(names)===JSON.stringify(BM_STORES),'Неизвестный состав исходного банка');return names;}
function bmScan(tx,names,{catalogue=null,finish,fail}){
 const hash=bmDigest();let index=0,bytes=0,rows=0;
 const next=()=>{
  if(index===names.length){finish({digest:hash.hex(),bytes,rows});return;}
  const name=names[index++];hash.update(name.length+':'+name);
  const q=tx.objectStore(name).openCursor();
  q.onsuccess=()=>{try{const cur=q.result;if(!cur){next();return;}
   const row=cur.value;bmHashRow(hash,name,cur.primaryKey,row);
   if(name!=='meta'||cur.primaryKey!==BM_MARKER){rows++;bytes+=name==='assets'?row.size+512:JSON.stringify(row).length*2+128;}
   if(catalogue&&name==='tasks')catalogue.add(bankCatalogueEntry(row));
   cur.continue();
  }catch(e){fail(e);}};
 };
 next();
}
function bmFingerprint(db){const names=bmStores(db);return bmTx(db,names,'readonly',(tx,set,fail)=>bmScan(tx,names,{finish:set,fail}));}
async function bmCreateCopy(factory,source,name){
 const names=bmStores(source);
 const schema=await bmTx(source,names,'readonly',(tx,set)=>{
  set(names.map(n=>{const s=tx.objectStore(n);return {name:n,keyPath:s.keyPath,autoIncrement:s.autoIncrement,indexes:[...s.indexNames].map(i=>{const x=s.index(i);return {name:i,keyPath:x.keyPath,unique:x.unique,multiEntry:x.multiEntry};})};}));
 });
 const copy=await new Promise((resolve,reject)=>{
  const q=factory.open(name,5);q.onupgradeneeded=e=>{
   if(e.oldVersion!==0){q.transaction.abort();return;}
   for(const s of schema){const target=q.result.createObjectStore(s.name,{keyPath:s.keyPath,autoIncrement:s.autoIncrement});for(const i of s.indexes)target.createIndex(i.name,i.keyPath,{unique:i.unique,multiEntry:i.multiEntry});}
  };
  q.onerror=()=>reject(q.error);q.onsuccess=()=>resolve(q.result);
 });
 try{
  for(const name of names){let last=null;for(;;){
   const item=await bmTx(source,name,'readonly',(tx,set)=>{const q=tx.objectStore(name).openCursor(last===null?null:IDBKeyRange.lowerBound(last,true));q.onsuccess=()=>set(q.result?{key:q.result.primaryKey,row:q.result.value}:null);});
   if(!item)break;await bmPut(copy,name,item.row);last=item.key;
  }}
 }finally{copy.close();}
}
async function bmValidate(repo,db){
 const count=await bmCount(db,'tasks'),sequence=(await bmGet(db,'meta','sequence'))?.value??0,bankId=(await bmGet(db,'meta','inkBank'))?.value??null;
 const adapter={_db:()=>db,_clean:row=>repo._clean(row),_archiveStamp:async()=>({count,sequence,bankId})};
 return bzValidateCandidate(adapter,{tasks:count,sequence});
}
function bmUpgrade(factory,prepared){
 return new Promise((resolve,reject)=>{
  const q=factory.open(BM_ROOT,6);let blocked=false,error=null;
  q.onblocked=()=>{blocked=true;reject(bmError('Закройте все старые вкладки банка','MIGRATION_BUSY'));};
  q.onupgradeneeded=e=>{
   const db=q.result,tx=q.transaction;const fail=err=>{error=err;try{tx.abort();}catch{}};
   try{
    if(blocked||e.oldVersion!==5)throw bmError('Исходная схема изменилась');
    const names=bmStores(db),cat=db.createObjectStore('inkCatalogue',{keyPath:'id'});cat.createIndex('stateNumber',['state','number'],{unique:true});
    bmScan(tx,names,{catalogue:cat,fail,finish:actual=>{
     try{bmEnsure(actual.digest===prepared.digest&&actual.rows===prepared.rows,'Банк изменился после защитного копирования','MIGRATION_CONFLICT');
      tx.objectStore('meta').add({key:BM_MARKER,value:{id:prepared.id,digest:prepared.digest,backup:prepared.backup}});
     }catch(e){fail(e);}
    }});
   }catch(e){fail(e);}
  };
  q.onerror=()=>reject(error||q.error);
  q.onsuccess=()=>{q.result.close();if(!blocked)resolve();};
 });
}
async function bmArchiveAvailable(){
 try{return !!(navigator.locks?.request&&navigator.storage?.estimate&&navigator.storage?.getDirectory&&await navigator.storage.getDirectory());}catch{return false;}
}
async function bmPreparedCopy(repo,j,source,prior){
 const actual=await bmFingerprint(source);
 // In addition to the logical copy, leave headroom for catalogue and IDB
 // transaction overhead. Browser estimates are advisory, actual quota errors abort.
 const estimate=await navigator.storage?.estimate?.();
 bmEnsure(estimate&&Number.isFinite(estimate.quota)&&Number.isFinite(estimate.usage),'Браузер не сообщил доступную квоту','MIGRATION_UNSUPPORTED');
 bmEnsure(estimate.quota-estimate.usage>=actual.bytes*3+64*1024**2,'Недостаточно места для безопасного перехода','MIGRATION_SPACE');
 let entry;
 if(prior?.state==='prepared'&&prior.digest===actual.digest&&prior.rows===actual.rows)entry=prior;
 else{
  const id=crypto.randomUUID(),backup=BM_ROOT+'-migration-v5-'+id;
  entry={id,backup,sourceVersion:5,digest:actual.digest,rows:actual.rows,state:'started',at:new Date().toISOString()};
  await bmPut(j,'attempts',entry);await bmPut(j,'attempts',{...entry,id:'current',attempt:id});
  await bmCreateCopy(repo.factory,source,backup);
 }
 const copy=await bmProbe(repo.factory,entry.backup);bmEnsure(copy?.version===5,'Не найдена защитная копия');
 try{const verified=await bmFingerprint(copy);bmEnsure(verified.digest===entry.digest&&verified.rows===entry.rows,'Защитная копия не совпадает с исходным банком','MIGRATION_CONFLICT');await bmValidate(repo,copy);}finally{copy.close();}
 entry={...entry,state:'prepared'};await bmPut(j,'attempts',entry);await bmPut(j,'attempts',{...entry,id:'current',attempt:entry.id});return entry;
}
async function bmFinish(repo,j,entry,db){
 const marker=(await bmGet(db,'meta',BM_MARKER))?.value;
 bmEnsure(marker?.id===entry.id&&marker.digest===entry.digest&&marker.backup===entry.backup,'Не подтверждён переход схемы');
 const actual=await bmFingerprint(db);bmEnsure(actual.digest===entry.digest&&actual.rows===entry.rows,'Данные после перехода не совпадают');
 const copy=await bmProbe(repo.factory,entry.backup);bmEnsure(copy?.version===5,'Защитная копия недоступна');
 try{const proof=await bmFingerprint(copy);bmEnsure(proof.digest===entry.digest&&proof.rows===entry.rows,'Защитная копия повреждена');await bmValidate(repo,copy);}finally{copy.close();}
 await bmValidate(repo,db);
 const completed={...entry,state:'complete',finishedAt:new Date().toISOString()};
 await bmPut(j,'attempts',completed);await bmPut(j,'attempts',{...completed,id:'current',attempt:entry.id});
}
async function bmTransition(repo){
 const factory=repo.factory;let source=await bmProbe(factory,BM_ROOT),j;
 try{
  if(!source){
   // A new profile must still follow the accepted v5 initializer (including
   // localStorage import) before migration. Never strand pre-IDB legacy data.
   return {enabled:false,archiveEnabled:false,initialize:true};
  }
  bmEnsure([4,5,6].includes(source.version),'Неподдерживаемая версия IndexedDB');
  j=await bmOpenJournal(factory);
  const current=await bmGet(j,'attempts','current'),entry=current&&{...current,id:current.attempt};
  if(source.version===4){
   // The released 0.4.16 HTML uses v4. Reuse the normal additive v5
   // initializer and asset migration, then re-enter the verified v5->v6 path.
   // A previous migration journal cannot legitimately point to a v4 root.
   bmEnsure(!entry,'Запрещено понижение версии банка');
   return {enabled:false,archiveEnabled:false,initialize:true};
  }
  if(source.version===6){
   bmEnsure(entry&&['prepared','complete'].includes(entry.state),'Нет подтверждённого журнала перехода');
   const marker=(await bmGet(source,'meta',BM_MARKER))?.value;
   bmEnsure(marker?.id===entry.id&&marker.digest===entry.digest&&marker.backup===entry.backup,'Не подтверждена идентичность банка');
   if(entry.state==='prepared')await bmFinish(repo,j,entry,source);
   const archiveEnabled=await bmArchiveAvailable();return {enabled:true,archiveEnabled,warning:archiveEnabled?null:'Банк открыт. Потоковое резервирование недоступно в этом режиме браузера.'};
  }
  bmEnsure(entry?.state!=='complete','Запрещено понижение версии банка');
  const prepared=await bmPreparedCopy(repo,j,source,entry);source.close();source=null;
  await bmUpgrade(factory,prepared);
  source=await bmProbe(factory,BM_ROOT);bmEnsure(source?.version===6,'Схема не подтверждена повторным открытием');
  await bmFinish(repo,j,prepared,source);
  const archiveEnabled=await bmArchiveAvailable();return {enabled:true,archiveEnabled,warning:archiveEnabled?null:'Банк открыт. Потоковое резервирование недоступно в этом режиме браузера.'};
 }finally{source?.close();j?.close();}
}
async function bankMigrateBrowser(repo){
 // If Web Locks are unavailable, leave a v5 bank readable. A completed v6
 // root must still open even when OPFS or locks later become unavailable.
 const locks=globalThis.navigator?.locks;
 if(!locks?.request){
  const db=await bmProbe(repo.factory,BM_ROOT);const version=db?.version;db?.close();
  if(version===6){const j=await bmOpenJournal(repo.factory);try{const entry=await bmGet(j,'attempts','current');bmEnsure(entry?.state==='complete','Переход не подтверждён: требуется поддержка блокировки');}finally{j.close();}return bmTransition(repo);}
  return {enabled:false,archiveEnabled:false,warning:'Новый формат недоступен в этом режиме; открыт совместимый банк.'};
 }
 try{return await locks.request(BM_ROOT+'-storage-migration',{mode:'exclusive',ifAvailable:true},lock=>{
  if(!lock)throw bmError('Переход выполняется в другом окне','MIGRATION_BUSY');return bmTransition(repo);
 });}catch(e){
  if(e.code==='MIGRATION_BUSY')throw e;
  const db=await bmProbe(repo.factory,BM_ROOT);const version=db?.version;db?.close();
  if(version===5&&(e.code==='MIGRATION_SPACE'||e.code==='MIGRATION_UNSUPPORTED'||e.code==='MIGRATION_CONFLICT'||e.name==='QuotaExceededError'))return {enabled:false,archiveEnabled:false,warning:'Переход не выполнен. Исходный банк открыт без обновления: '+e.message};
  throw e;
 }
}
export {bankMigrateBrowser};
