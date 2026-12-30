import {bankMigrateBrowser} from './bank-migration.js';
import {bankZipExport,bankZipInspect,bankZipRestore,bankZipTemporaryList,bankZipTemporaryRemove,bankZipTemporaryOpen,bankZipTemporaryDownload} from './bank-zip64.js';
import {qwClassified,qwClassChange,qwTagKey,qwComparableTask} from './work-classification.js';
import {createBankBackupV3,verifyBankBackupV3,bankStableJSON,bankExamYears,bankValidateExamYears,bankChangeExamYears} from './bank-backup.js';
import {bankOrganization,bankEmptyOrganization,bankOrganizationIds} from './bank-backup.js';
import {bankExtraRefs,BANK_ASSET_STORE,BankAssetError,bankAssetPrepareMany,bankAssetUnpack,bankAssetVerifyMap,bankAssetCollect,bankAssetWriteSet,bankAssetWithoutImage,bankAssetValidate,bankAssetB64,bankAssetSHA} from './bank-assets.js';
import {INK_VECTOR_STORE,inkResourceEqual,inkResourceStorage,inkPortableResource,inkVerifyResourceSet,inkVerifyResource,inkArchiveRefs} from './ink/image-resources.js';
/* TASK166.1 — one durable bank repository for browser HTML.
   Future native SQLite implements the same asynchronous contract; no mock
   SQLite adapter is shipped with this browser implementation. */
const BANK_DB_NAME='quantum-office-bank';
const BANK_DB_VERSION=5;
const BANK_INK_CATALOGUE='inkCatalogue';
const BANK_LEGACY_KEY='quantum-office.work-bank.v1';
const BANK_LEGACY_COUNTER_KEY='quantum-office.work-bank.number-sequence.v1';
const BANK_LEGACY_NUMBER_LIMIT=99999;
const BANK_NUMBER_LIMIT=999999999;
const BANK_PAGE_LIMIT=80;
const BANK_FILTER_FIELDS=['subject','grade','exam','year','part','slot','difficulty','type','topic','subtopic','origin'];
const BANK_INDEX_FIELDS=['bankNumber',...BANK_FILTER_FIELDS,'updatedAt'];
const BANK_RECORD_FIELDS=['id','bankNumber','subject','grade','exam','topic','subtopic','origin','year','part','slot','difficulty','task','examYears'];

class BankStorageError extends Error{
 constructor(message,code='BANK_STORAGE'){super(message);this.name='BankStorageError';this.code=code;}
}
function bankRequest(req){return new Promise((resolve,reject)=>{
 req.onsuccess=()=>resolve(req.result);
 req.onerror=()=>reject(req.error||new BankStorageError('Не удалось прочитать IndexedDB'));
});}
// Trial v6 generations: every repository transaction joins the same metadata
// lock. The old generation's durable next pointer is a write/read fence.
const BANK_ARCHIVE_NEXT='__qoArchiveNext',BANK_ARCHIVE_STAMP='__qoArchiveStamp',BANK_ARCHIVE_PARENT='__qoArchiveParent';
const bankGenerationCandidates=new WeakSet(),bankGenerationReadOnly=new WeakSet(),bankGenerationPriorToken=new WeakMap();
function bankProductionName(name){return name===BANK_DB_NAME||bankGenerationName(BANK_DB_NAME,name);}
function bankGenerationManaged(db){return db.version===6&&(/^qo-scale-compact-[a-z0-9-]+$/.test(db.name)||bankProductionName(db.name));}
function bankGenerationName(root,name){return typeof name==='string'&&name.startsWith(root+'-generation-')&&/^[a-f0-9-]{36}$/.test(name.slice((root+'-generation-').length));}
function bankGenerationCancel(signal){if(signal?.aborted)throw new BankStorageError('Операция отменена','CANCELLED');}
function bankTransaction(db,names,mode,work){
 return new Promise((resolve,reject)=>{
  let tx;try{
   const stores=typeof names==='string'?[names]:[...names];
   if(mode==='readwrite'&&bankGenerationReadOnly.has(db))throw new BankStorageError('Защитная копия доступна только для чтения','ARCHIVE_READONLY');
   if(mode==='readwrite'&&stores.includes('tasks')&&db.objectStoreNames.contains(BANK_INK_CATALOGUE)&&!stores.includes(BANK_INK_CATALOGUE))stores.push(BANK_INK_CATALOGUE);
   if(bankGenerationManaged(db)&&!stores.includes('meta'))stores.push('meta');
   tx=bankGenerationManaged(db)&&mode==='readwrite'?db.transaction(stores,mode,{durability:'strict'}):db.transaction(stores,mode);
  }catch(error){reject(error);return;}
  let response,manualError=null;
  tx.oncomplete=()=>resolve(response);
  tx.onabort=()=>reject(manualError||tx.error||new BankStorageError('Транзакция банка отменена'));
  tx.onerror=()=>{}; // onabort reports the transaction's final error
  const set=value=>{response=value;};
  const fail=error=>{if(!manualError)manualError=error;try{tx.abort();}catch{}};
  const start=()=>{try{work(tx,set,fail);}catch(error){fail(error);}};
  if(bankGenerationManaged(db)&&!bankGenerationReadOnly.has(db)){
   const meta=tx.objectStore('meta'),gate=meta.get(BANK_ARCHIVE_NEXT),prior=meta.get(BANK_ARCHIVE_STAMP);
   gate.onerror=prior.onerror=()=>fail(gate.error||prior.error);prior.onsuccess=()=>{try{
    if(gate.result)throw new BankStorageError('Банк восстановлен в другом окне. Откройте его заново.','RESTORE_CONFLICT');
    bankGenerationPriorToken.set(tx,prior.result?.value??null);
    if(mode==='readwrite')meta.put({key:BANK_ARCHIVE_STAMP,value:bankIdentity()});
    start();
   }catch(e){fail(e);}};
  }else start();
 });
}
// A recovery checkpoint is deliberately outside the published Ink history.
 // It contains its own complete resource set; GC and task deletion cannot remove it.
const BANK_RECOVERY_LIMIT=160*1024*1024;
function bankRecoveryKey(id){if(typeof id!=='string'||!id.trim()||id.length>80)throw Error('Некорректный ID черновика');return 'inkRecovery:'+id;}
function bankRecoveryInfoKey(id){return bankRecoveryKey(id).replace('inkRecovery:','inkRecoveryInfo:');}
async function bankRecoveryBase(row){return row?InkContract.digest(JSON.parse(JSON.stringify(row))):null;}
async function bankRecoveryValidateMetadata(id,data){
 if(!data||data.version!==1||data.candidate?.id!==id||!Number.isSafeInteger(data.baseRevision)||data.baseRevision<0||
  (data.baseRevision===0?data.baseHash!==null:!(/^[a-f0-9]{64}$/.test(data.baseHash)))||
  (data.baseBank!==null&&typeof data.baseBank!=='string')||typeof data.updatedAt!=='string'||
  data.inkDraft?.record?.taskId!==id)throw Error('Повреждён защищённый черновик');
 const {record,resources,previousHash}=data.inkDraft;
 if(previousHash!==null&&!/^[a-f0-9]{64}$/.test(previousHash))throw Error('Повреждена базовая редакция черновика');
 await InkContract.verify(record);return data;
}
async function bankRecoveryValidate(id,data){
 await bankRecoveryValidateMetadata(id,data);
 await inkVerifyResourceSet([data.inkDraft.record],data.inkDraft.resources);return data;
}
async function bankRecoveryEnvelope(id,data){
 bankRecoveryKey(id);await bankRecoveryValidate(id,data);
 const body=JSON.stringify(data),bytes=new TextEncoder().encode(body);
 if(bytes.length>BANK_RECOVERY_LIMIT)throw Error('Черновик превышает 160 МиБ. Сохраните решение основной кнопкой или скачайте аварийную копию.');
 const token=bankIdentity(),sha256=await bankAssetSHA(bytes);
 return {token,sha256,body,info:{id,token,baseRevision:data.baseRevision,updatedAt:data.updatedAt,title:String(data.candidate.task?.title||data.candidate.task?.prompt||'Новое задание').slice(0,100)}};
}
async function bankRecoveryDecode(id,envelope){
 if(!envelope)return null;
 const {token,sha256,body,info}=envelope;
 if(typeof token!=='string'||typeof body!=='string'||info?.id!==id||info?.token!==token)throw Error('Повреждён индекс черновика');
 const bytes=new TextEncoder().encode(body);
 if(bytes.length>BANK_RECOVERY_LIMIT||await bankAssetSHA(bytes)!==sha256)throw Error('Контрольная сумма черновика не совпадает');
 const data=await bankRecoveryValidate(id,JSON.parse(body));return {...data,token};
}
// Test-only v6 manifest: the explicit higher IndexedDB version prevents an
// old v5 reader from opening or garbage-collecting the experimental DB.
async function bankCompactRecovery(id,envelope){
 if(!envelope||envelope.format!=='refs-v1'||typeof envelope.body!=='string'||envelope.info?.id!==id||envelope.info?.token!==envelope.token)throw Error('Повреждён манифест черновика');
 const bytes=new TextEncoder().encode(envelope.body);
 if(bytes.length>BANK_RECOVERY_LIMIT||await bankAssetSHA(bytes)!==envelope.sha256)throw Error('Контрольная сумма манифеста черновика не совпала');
 const data=await bankRecoveryValidateMetadata(id,JSON.parse(envelope.body));
 if(envelope.info.baseRevision!==data.baseRevision||envelope.info.updatedAt!==data.updatedAt)throw Error('Повреждён индекс манифеста черновика');
 if(Object.hasOwn(data.inkDraft,'resources'))throw Error('Манифест содержит встроенные ресурсы');
 return data;
}
async function bankCompactEnvelope(id,data){
 bankRecoveryKey(id);await bankRecoveryValidateMetadata(id,data);
 const {resources,...draft}=data.inkDraft;
 const body=JSON.stringify({...data,inkDraft:draft}),bytes=new TextEncoder().encode(body);
 if(bytes.length>BANK_RECOVERY_LIMIT)throw Error('Черновик превышает 160 МиБ');
 const token=bankIdentity(),sha256=await bankAssetSHA(bytes);
 return {format:'refs-v1',token,sha256,body,info:{id,token,baseRevision:data.baseRevision,updatedAt:data.updatedAt,title:String(data.candidate.task?.title||data.candidate.task?.prompt||'Новое задание').slice(0,100)}};
}
// Derived metadata only. Never exported as part of a portable task/backup.
function bankCatalogueEntry(row,checked=null){
 return {id:row.id,number:row.bankNumber,born:row.createdAt,revision:row.revision,
  generation:row.inkGeneration||null,inkRevision:row.inkRevision||null,exam:row.exam,
  state:!row.inkGeneration?'missing':checked?.state||'unknown',
  bankId:checked?.bankId||null,conditionHash:checked?.conditionHash||null,attachmentHash:checked?.attachmentHash||null};
}
function bankCatalogueMatches(entry,row){
 return !!entry&&entry.id===row.id&&entry.number===row.bankNumber&&entry.revision===row.revision&&entry.born===row.createdAt&&
  entry.generation===(row.inkGeneration||null)&&entry.inkRevision===(row.inkRevision||null);
}
function bankCatalogueWrite(tx,row,draft=null){
 if(!tx.objectStoreNames.contains(BANK_INK_CATALOGUE))return;
 // bankPrepareInkDraft and bankAttachDraft already proved the exact condition
 // hash, attachment, resource set, identity and CAS in the enclosing write.
 const a=draft?.record,checked=a?{state:a.ink.pages.some(p=>p.strokes.length)?'ready':'missing',
  bankId:a.bankId,conditionHash:a.sourceHash,attachmentHash:a.sha256}:null;
 tx.objectStore(BANK_INK_CATALOGUE).put(bankCatalogueEntry(row,checked));
}
function bankCatalogueState(filters){
 const state=filters.inkReady;
 if(state===undefined||state===null||state===''||state==='all')return null;
 if(!['missing','ready','review'].includes(state))throw new BankStorageError('Недопустимый фильтр решения','INVALID_INK_STATE');
 return state;
}
function bankCatalogueRange(state){return IDBKeyRange.bound([state,0],[state,Number.MAX_SAFE_INTEGER]);}
function bankInkKey(generation,revision){return 'ink:'+generation+':'+String(revision).padStart(12,'0');}
function bankInkRange(){return IDBKeyRange.bound('ink:','ink;');}
function bankReadInkArchive(meta,done,fail){
 const bank=meta.get('inkBank'),all=meta.getAll(bankInkRange());
 bank.onerror=all.onerror=()=>fail(bank.error||all.error);
 all.onsuccess=()=>{try{
  if(!bank.result){if(all.result.length)throw Error('История Ink без идентификатора банка');done(null);return;}
  done({bankId:bank.result.value,versions:all.result.map(r=>r.value)});
 }catch(e){fail(e);}};
}
function bankInkResources(tx,versions,done,fail){
 try{
  const refs=inkArchiveRefs(versions),out=[];let left=refs.size;
  if(!left){done(out);return;}
  for(const ref of refs.values()){
   const req=tx.objectStore(ref.kind==='raster'?BANK_ASSET_STORE:INK_VECTOR_STORE).get(ref.key);
   req.onerror=()=>fail(req.error);
   req.onsuccess=()=>{try{out.push(inkPortableResource(ref,req.result));if(!--left){out.sort((a,b)=>a.ref.key.localeCompare(b.ref.key));done(out);}}catch(e){fail(e);}};
  }
 }catch(e){fail(e);}
}
function bankReadCompleteInkArchive(tx,done,fail){
 bankReadInkArchive(tx.objectStore('meta'),archive=>{
  if(!archive||!archive.versions.some(a=>a.version===3)){done(archive);return;}
  bankInkResources(tx,archive.versions,resources=>done({...archive,resources}),fail);
 },fail);
}
function bankInkWriteResources(tx,entries,fail){
 try{
  const rasters=new Map();
  for(const e of entries){
   const asset=inkResourceStorage(e);
   if(e.ref.kind==='raster'){rasters.set(asset.key,asset);continue;}
   const store=tx.objectStore(INK_VECTOR_STORE),get=store.get(asset.key);
   get.onerror=()=>fail(get.error);get.onsuccess=()=>{try{
    if(get.result){if(!inkResourceEqual(get.result,asset))throw Error('Коллизия векторного ресурса');}
    else store.add(asset);
   }catch(error){fail(error);}};
  }
  bankAssetWriteSet(tx,rasters,fail);
 }catch(error){fail(error);}
}
// Prepare all asynchronous checks before the transaction. The exact candidate
// condition must agree with the pinned manuscript; never silently re-anchor ink.
async function bankPrepareInkDraft(input,draft){
 if(!draft)return null;
 if(draft.reviewRequired)throw Error('Подтвердите сверку обновлённого условия.');
 const value=structuredClone(draft),{record,resources,previousHash}=value;
 await InkContract.verify(record);await inkVerifyResourceSet([record],resources);
 if(record.taskId!==input.id||record.sourceHash!==await InkContract.digest(InkContract.condition(input.task)))throw Error('Условие изменилось после начала решения. Сверьте его во вкладке «Решение».');
 if(previousHash!==null&&typeof previousHash!=='string')throw Error('Некорректная предыдущая редакция');
 return value;
}
function bankAttachDraft(tx,row,draft,done,fail){
 if(!draft){done();return;}
 const {record,resources,previousHash}=draft,meta=tx.objectStore('meta');
 const bank=meta.get('inkBank'),previous=meta.get(bankInkKey(record.generation,record.revision-1));
 bank.onerror=previous.onerror=()=>fail(bank.error||previous.error);
 previous.onsuccess=()=>{try{
  if(row.id!==record.taskId||row.createdAt!==record.born||(bank.result&&bank.result.value!==record.bankId)||
     (row.inkGeneration&&row.inkGeneration!==record.generation)||record.revision!==(row.inkRevision||0)+1||
     (previous.result?.value.sha256||null)!==previousHash||![2,3].includes(record.version))throw Error('Задание или рукопись изменились. Несохранённые данные оставлены в редакторе.');
  bankInkWriteResources(tx,resources,fail);meta.add({key:bankInkKey(record.generation,record.revision),value:record});
  if(!bank.result)meta.add({key:'inkBank',value:record.bankId});
  row.inkGeneration=record.generation;row.inkRevision=record.revision;done();
 }catch(e){fail(e);}};
}
// Readiness is a derived view, not a persisted flag. No Ink binary resources are
// read and no archive/schema migration is needed. Compare the exact pinned condition.
async function bankInkReadiness(entry,ink){
 if(!entry)return 'missing';
 if(!entry.inkGeneration)return 'missing';
 if(!ink||ink.taskId!==entry.id||ink.born!==entry.createdAt||ink.generation!==entry.inkGeneration||ink.revision!==entry.inkRevision)return 'review';
 if(!ink.ink?.pages?.some(p=>p.strokes?.length))return 'missing';
 return ink.sourceHash===await InkContract.digest(InkContract.condition(entry.task))?'ready':'review';
}
async function bankInkSession(entry,bank,ink){
 if(entry.inkGeneration){
  if(!ink||ink.bankId!==bank||ink.taskId!==entry.id||ink.born!==entry.createdAt||
     ink.generation!==entry.inkGeneration||ink.revision!==entry.inkRevision)throw Error('Нарушена связь рукописи с заданием');
  await InkContract.verify(ink);
 }
 return {bank:bank||bankIdentity(),task:{id:entry.id,number:entry.bankNumber,born:entry.createdAt,revision:entry.revision,
  generation:entry.inkGeneration||bankIdentity(),task:entry.task},ink};
}
function bankHash(str){
 // FNV-1a is an integrity guard for migration, not a cryptographic signature.
 let n=2166136261;for(let i=0;i<str.length;i++){n^=str.charCodeAt(i);n=Math.imul(n,16777619);}
 return (n>>>0).toString(16).padStart(8,'0');
}
function bankIdentity(){
 if(typeof crypto!=='undefined'&&typeof crypto.randomUUID==='function')return 'b'+crypto.randomUUID();
 return 'b'+Date.now().toString(36)+Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2);
}
function bankCanonicalJSON(value){
 // Deterministic deep comparison, including answers, solutions, rubrics,
 // diagrams, graphs and images. Never use a short hash to prove equality.
 if(Array.isArray(value))return '['+value.map(bankCanonicalJSON).join(',')+']';
 if(value&&typeof value==='object'){
  const fields=Object.keys(value).filter(k=>value[k]!==undefined).sort();
  return '{'+fields.map(k=>JSON.stringify(k)+':'+bankCanonicalJSON(value[k])).join(',')+'}';
 }
 return JSON.stringify(value);
}
function bankSignature(e){
 // IDs and permanent bank numbers are allocation metadata, not task content.
 // Retain the complete portable classification for conflict reporting.
 const content=bankPortable(e);
 delete content.id;delete content.bankNumber;delete content.examYears;
 return bankCanonicalJSON(content);
}
function bankStoredSignature(e){
 const content=bankPortable(e);delete content.id;delete content.bankNumber;delete content.examYears;
 // Allocation and classification may change locally. The task ID, authored
 // material, scoring, publishing settings and exact image identity still match.
 for(const key of ['subject','grade','exam','year','topic','subtopic','origin','difficulty','slot','part'])delete content[key];
 for(const key of ['subject','grade','exam','topic','subtopic','origin','tags','olympiad','part'])delete content.task[key];
 if(e.imageAsset)content.imageAsset=e.imageAsset;
 return bankCanonicalJSON(content);
}
async function bankHydrateSet(data){
 await bankAssetVerifyMap(data.assets);const urls=new Map();
 return data.records.map(r=>bankAssetUnpack(r,data.assets,urls));
}
function bankClone(e){return structuredClone(e);}
function bankPortable(e){
 const x={};for(const k of BANK_RECORD_FIELDS)if(e[k]!==undefined)x[k]=bankClone(e[k]);return x;
}
function bankYearFilter(filter){
 if(filter===undefined||filter===null||filter===''||filter==='all')return 'all';
 if(filter==='none')return 'none';
 if(!['number','string'].includes(typeof filter)||!/^\d{4}$/.test(String(filter))||Number(filter)<1900||Number(filter)>2099)throw new BankStorageError('Недопустимый фильтр года','INVALID_EXAM_YEARS');
 return String(filter);
}
function bankYearMatch(e,filter){
 filter=bankYearFilter(filter);
 if(filter==='all')return true;
 const years=bankValidateExamYears(e);
 return filter==='none'?!years.length:years.includes(Number(filter));
}
// An explicit numeric mode is separate from the historical substring API.
function bankExactNumber(filters){
 if(filters.exactNumber===undefined||filters.exactNumber===null)return null;
 const n=filters.exactNumber;
 if(!Number.isSafeInteger(n)||n<1||n>999999999)throw new BankStorageError('Некорректный постоянный номер','INVALID_BANK_NUMBER');
 return n;
}
function bankSearchInput(value){
 const search=String(value||'').trim();
 // A displayed number (5–9 digits) or an explicit № prefix denotes exact
 // lookup. Short bare numbers continue to be ordinary text. "текст:" forces
 // substring search even for an all-digit query.
 if(/^текст:/i.test(search))return {search:search.slice(6).trim().toLocaleLowerCase('ru-RU')};
 const m=search.match(/^(?:№\s*(\d{1,9})|(\d{5,9}))$/);
 if(m&&Number(m[1]||m[2])>0)return {search:'',exactNumber:Number(m[1]||m[2])};
 return {search:search.toLocaleLowerCase('ru-RU')};
}
function bankSearchMatch(e,filters={}){
 if(!bankYearMatch(e,filters.examYear)||!qwClassified(e,filters))return false;
 for(const k of BANK_FILTER_FIELDS){
  if(k==='grade')continue;
  const v=filters[k];if(v==='__empty'&&['topic','subtopic'].includes(k)){if(e[k])return false;continue;}if(v===undefined||v===null||v===''||v==='all')continue;
  if(String(k==='type'?e.task?.type:e[k]||'')!==String(v))return false;
 }
 const exact=bankExactNumber(filters);if(exact!==null)return e.bankNumber===exact;
 const term=String(filters.search||'').trim().toLocaleLowerCase('ru-RU');
 if(term&&!([String(e.bankNumber),String(e.bankNumber).padStart(5,'0'),
  e.task?.title,e.task?.tags?.join(' '),e.task?.prompt,e.task?.answer,e.task?.comment,e.task?.criteria,
  e.topic,e.subtopic,e.grade].some(x=>String(x||'').toLocaleLowerCase('ru-RU').includes(term))))return false;
 return true;
}
function bankSafeGlobal(name){
 // Accessing Window.localStorage or indexedDB can itself throw SecurityError
 // for an opaque document origin (e.g. Playwright set_content).
 try{return globalThis[name]??null;}catch{return null;}
}
class BankRepository{
 constructor({indexedDB,legacyStorage,normalize=e=>e,dbName=BANK_DB_NAME,experimentalCompactRecovery=false,productionIntegration=false}={}){
  if(productionIntegration&&!bankProductionName(dbName))throw Error('Недопустимая область производственного банка');
  if(experimentalCompactRecovery&&!/^qo-scale-compact-[a-z0-9-]+$/.test(dbName)&&!productionIntegration)throw Error('Компактный черновик доступен только в отдельной испытательной базе');
  this.productionIntegration=productionIntegration;this.archiveEnabled=experimentalCompactRecovery;this.migrationWarning=null;
  this.experimentalCompactRecovery=experimentalCompactRecovery;
  this.indexedInkCatalogue=experimentalCompactRecovery;
  this.factory=indexedDB===undefined?bankSafeGlobal('indexedDB'):indexedDB;
  this.legacyStorage=legacyStorage===undefined?bankSafeGlobal('localStorage'):legacyStorage;
  this.normalize=normalize;
  this.dbName=dbName;this.db=null;this._opening=null;this.migration=null;this._restorePlan=null;this.assetMigrationError=null;
 }
 async open({onProgress}={}){
  if(this._opening)return this._opening;
  if(this.db)return this;
  this._opening=this._open({onProgress});
  try{return await this._opening;}finally{this._opening=null;}
 }
 async _open({onProgress}={}){
  if(!this.factory)throw new BankStorageError('IndexedDB недоступна. Банк не будет записан; сохраните QWBANK.', 'IDB_UNAVAILABLE');
  let initializeIntegration=false;
  if(this.productionIntegration&&this.dbName===BANK_DB_NAME&&!this.experimentalCompactRecovery){
   const transition=await bankMigrateBrowser(this);initializeIntegration=transition.initialize===true;this.experimentalCompactRecovery=transition.enabled;this.indexedInkCatalogue=transition.enabled;this.archiveEnabled=transition.archiveEnabled;this.migrationWarning=transition.warning||null;
  }
  const openOne=(name,existing=false)=>new Promise((resolve,reject)=>{
   let request;
   try{request=this.factory.open(name,this.experimentalCompactRecovery?6:BANK_DB_VERSION);}
   catch(error){
    reject(new BankStorageError('IndexedDB запрещена или недоступна в этом окне. Остальные редакторы работают; для банка откройте файл в обычном профиле браузера.', 'IDB_UNAVAILABLE'));
    return;
   }
   request.onupgradeneeded=()=>{
    const db=request.result,tx=request.transaction;
    if(existing||blocked){tx.abort();return;}
    const tasks=db.objectStoreNames.contains('tasks')?tx.objectStore('tasks'):
     db.createObjectStore('tasks',{keyPath:'id'});
    for(const name of BANK_INDEX_FIELDS){
     if(!tasks.indexNames.contains(name))
      tasks.createIndex(name,name,{unique:name==='bankNumber'});
    }
    // Upgrade the index transactionally; existing task records and assets remain untouched.
    if(!tasks.indexNames.contains('examYears'))tasks.createIndex('examYears','examYears',{multiEntry:true});
    if(!db.objectStoreNames.contains('meta'))db.createObjectStore('meta',{keyPath:'key'});
    if(!db.objectStoreNames.contains(BANK_ASSET_STORE))db.createObjectStore(BANK_ASSET_STORE,{keyPath:'key'});
    if(!db.objectStoreNames.contains(INK_VECTOR_STORE))db.createObjectStore(INK_VECTOR_STORE,{keyPath:'key'});
    if(this.experimentalCompactRecovery&&!db.objectStoreNames.contains(BANK_INK_CATALOGUE)){
     const catalogue=db.createObjectStore(BANK_INK_CATALOGUE,{keyPath:'id'});
     catalogue.createIndex('stateNumber',['state','number'],{unique:true});
     const req=tasks.openCursor();req.onsuccess=()=>{try{const cur=req.result;if(cur){catalogue.add(bankCatalogueEntry(cur.value));cur.continue();}}catch(e){tx.abort();}};
    }
   };
   request.onerror=()=>reject(request.error||new BankStorageError('Не удалось открыть IndexedDB'));
   let blocked=false;
   request.onblocked=()=>{blocked=true;reject(new BankStorageError('Другая вкладка блокирует обновление базы. Закройте другие окна.', 'IDB_BLOCKED'));};
   request.onsuccess=()=>{if(blocked)request.result.close();else if(this.experimentalCompactRecovery&&!request.result.objectStoreNames.contains(BANK_INK_CATALOGUE)){request.result.close();reject(new BankStorageError('Промежуточная испытательная схема v6; создайте новый синтетический профиль.','EXPERIMENTAL_SCHEMA'));}else resolve(request.result);};
  });
  let db=await openOne(this.dbName);
  if(this.experimentalCompactRecovery){
   const visited=new Set([db.name]);
   try{
    for(;;){
     const pointer=await bankRequest(db.transaction('meta').objectStore('meta').get(BANK_ARCHIVE_NEXT));
     if(!pointer)break;
     const name=pointer.value?.name;
     if(!bankGenerationName(this.dbName,name)||visited.has(name))throw new BankStorageError('Повреждён указатель поколения банка','RESTORE_POINTER');
     const old=db;db=await openOne(name,true);old.close();visited.add(name);
     const parent=await bankRequest(db.transaction('meta').objectStore('meta').get(BANK_ARCHIVE_PARENT));
     if(parent?.value?.name!==old.name||parent.value.token!==pointer.value.token)throw new BankStorageError('Не подтверждено поколение банка','RESTORE_POINTER');
    }
   }catch(e){db.close();throw e;}
  }
  db.onversionchange=()=>{db.close();if(this.db===db)this.db=null;};
  this.db=db;
  try{await this._migrateLegacy();const migrated=await this.migrateAssets({onProgress});if(initializeIntegration&&migrated){this.db=null;db.close();return this._open({onProgress});}return this;}
  catch(e){this.db=null;db.close();throw e;}
 }
 _db(){if(!this.db)throw new BankStorageError('Банк не открыт. Повторите подключение к хранилищу.', 'IDB_CLOSED');return this.db;}
 _numberLimit(){return this.indexedInkCatalogue?BANK_NUMBER_LIMIT:BANK_LEGACY_NUMBER_LIMIT;}
 _clean(input){
  const normalized=this.normalize(bankClone(input));
  if(!normalized||typeof normalized!=='object'||Array.isArray(normalized)||!normalized.task||
   typeof normalized.task.prompt!=='string'||typeof normalized.id!=='string'||!normalized.id.trim()||
   normalized.id.length>80)throw new BankStorageError('Некорректная запись банка', 'INVALID_RECORD');
  const record=bankPortable(normalized);
  if(input.examYears!==undefined)record.examYears=bankValidateExamYears({...record,examYears:input.examYears});
  else if(record.examYears!==undefined)record.examYears=bankValidateExamYears(record);
  record.id=normalized.id;
  record.bankNumber=Number.isInteger(normalized.bankNumber)&&normalized.bankNumber>0&&normalized.bankNumber<=this._numberLimit()?normalized.bankNumber:0;
  record.type=record.task.type;
  return record;
 }
 async _meta(key){return bankTransaction(this._db(),'meta','readonly',(tx,set,fail)=>{const r=tx.objectStore('meta').get(key);r.onsuccess=()=>set(r.result);r.onerror=()=>fail(r.error);});}
 // Read a generation token and allocation high-water under one transaction.
 // All mutating repository operations (including draft-only operations)
 // rotate the token in the very same transaction as their changes.
 async _archiveStamp(){
  if(!this.experimentalCompactRecovery)throw new BankStorageError('Архивы поколений доступны только в испытательной базе','ARCHIVE_DISABLED');
  await this.open();const db=this._db();
  return bankTransaction(db,['meta','tasks'],'readonly',(tx,set,fail)=>{
   const m=tx.objectStore('meta'),r={name:db.name},keys=[BANK_ARCHIVE_STAMP,'sequence','inkBank'];let left=keys.length+1;
   const done=()=>{if(!--left)set(r);};
   for(const [i,key] of keys.entries()){const q=m.get(key);q.onerror=()=>fail(q.error);q.onsuccess=()=>{r[['token','sequence','bankId'][i]]=q.result?.value??(i===1?0:null);done();};}
   const count=tx.objectStore('tasks').count();count.onerror=()=>fail(count.error);count.onsuccess=()=>{r.count=count.result;done();};
  });
 }
 async _archiveCandidate(){
  if(!this.experimentalCompactRecovery||!(this.productionIntegration&&this.dbName===BANK_DB_NAME)&&!/^qo-scale-compact-[a-z0-9-]+$/.test(this.dbName))throw new BankStorageError('Архивы поколений недоступны','ARCHIVE_DISABLED');
  const candidate=new BankRepository({indexedDB:this.factory,dbName:this.dbName+'-generation-'+crypto.randomUUID(),experimentalCompactRecovery:true,productionIntegration:this.productionIntegration,normalize:this.normalize,legacyStorage:{getItem(){return null;}}});
  await candidate.open();bankGenerationCandidates.add(candidate);return candidate;
 }
 // Called only after candidate verification by the archive reader. The
 // candidate is private to the operation, never pointed to before commit.
 async _archivePublish(candidate,expected,{signal,onCheckpoint}={}){
  bankGenerationCancel(signal);
  if(!this.experimentalCompactRecovery||!bankGenerationCandidates.has(candidate)||candidate.factory!==this.factory||!bankGenerationName(this.dbName,candidate.dbName)||candidate.dbName!==candidate._db().name)throw new BankStorageError('Недопустимый кандидат','RESTORE_CANDIDATE');
  const old=this._db(),next=candidate._db();
  if(expected.name!==old.name)throw new BankStorageError('Поколение банка изменилось','RESTORE_CONFLICT');
  const stamp=await candidate._archiveStamp(),token=bankIdentity(),pointer={name:next.name,token,at:new Date().toISOString()};
  await bankTransaction(next,'meta','readwrite',(tx,set,fail)=>{
   try{
    const m=tx.objectStore('meta');
    if(stamp.bankId===expected.bankId&&expected.sequence>stamp.sequence)m.put({key:'sequence',value:expected.sequence});
    m.put({key:BANK_ARCHIVE_PARENT,value:{name:old.name,token,at:pointer.at}});
   }catch(e){fail(e);}
  });
  await onCheckpoint?.('parent-written');
  bankGenerationCancel(signal);
  await onCheckpoint?.('before-pointer');
  bankGenerationCancel(signal);
  // A single durable transaction in the CURRENT database serializes against
  // every older tab. If interrupted before its commit, old stays authoritative;
  // after commit, a fresh open follows this pointer, even if IPC/UI never returns.
  await new Promise((resolve,reject)=>{
   let tx;try{tx=old.transaction('meta','readwrite',{durability:'strict'});}catch(e){reject(e);return;}
   let error;const fail=e=>{error=e;try{tx.abort();}catch{}};
   const abort=()=>fail(new BankStorageError('Восстановление отменено','CANCELLED'));
   const cleanup=()=>signal?.removeEventListener('abort',abort);
   tx.oncomplete=()=>{cleanup();resolve();};tx.onabort=()=>{cleanup();reject(error||tx.error||new BankStorageError('Переключение прервано','RESTORE_ABORTED'));};
   signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted){abort();return;}
   const m=tx.objectStore('meta'),a=m.get(BANK_ARCHIVE_NEXT),b=m.get(BANK_ARCHIVE_STAMP);
   a.onerror=b.onerror=()=>fail(a.error||b.error);
   b.onsuccess=()=>{try{
    if(a.result||(b.result?.value??null)!==expected.token)throw new BankStorageError('Банк или черновики изменились после проверки','RESTORE_CONFLICT');
    bankGenerationCancel(signal);m.add({key:BANK_ARCHIVE_NEXT,value:pointer});
   }catch(e){fail(e);}};
  });
  // From here the result is committed. Never translate a later error into
  // "cancelled"; the old generation remains durable and discoverable.
  bankGenerationCandidates.delete(candidate);old.close();candidate.db=null;this.db=next;this._restorePlan=null;
  next.onversionchange=()=>{next.close();if(this.db===next)this.db=null;};
  const result={restored:true,verified:false,status:'committed-unverified',generation:next.name,protectiveSnapshot:old.name};
  try{
   await onCheckpoint?.('pointer-committed');
   const opened=await this._archiveStamp();
   if(opened.name!==next.name||opened.count!==stamp.count)throw Error('Проверка поколения после переключения');
   result.verified=true;result.status='committed-verified';
  }catch(e){result.warning=String(e);result.action='reopen-and-verify';}
  return result;
 }
 async _migrateLegacy(){
  // Always inspect the durable marker BEFORE touching legacy localStorage.
  // Once migration is confirmed, revoking localStorage must not hide the bank.
  const marker=await this._meta('legacyMigration');
  if(marker){
   if(marker.state==='complete'){
    const backup=await this._meta('legacyBackup');
    if(!backup||backup.hash!==marker.hash||typeof backup.raw!=='string'||
     bankHash(backup.raw)!==marker.hash)
     throw new BankStorageError('Контрольные данные переноса повреждены. Открытие остановлено.','LEGACY_VERIFY');
   }else if(marker.state!=='none')
    throw new BankStorageError('Неизвестный статус переноса. Открытие остановлено.','LEGACY_VERIFY');
   this.migration=marker;return;
  }
  let raw;
  try{
   if(!this.legacyStorage||typeof this.legacyStorage.getItem!=='function')
    throw new Error('localStorage недоступен');
   raw=this.legacyStorage.getItem(BANK_LEGACY_KEY);
  }catch(e){throw new BankStorageError('Нельзя проверить старый банк. Данные IndexedDB не изменены.','LEGACY_READ');}
  if(raw===null||raw===undefined){
   // A genuinely new bank must also receive an atomic initialization marker.
   // Without it, a valid bank created later would appear "unconfirmed" when
   // localStorage becomes unavailable, or an orphaned bank could be hidden.
   this.migration=await bankTransaction(this._db(),['tasks','meta'],'readwrite',(tx,set,fail)=>{
    const meta=tx.objectStore('meta'),tasks=tx.objectStore('tasks');
    const current=meta.get('legacyMigration');
    current.onerror=()=>fail(current.error);
    current.onsuccess=()=>{
     if(current.result){set(current.result);return;}
     const count=tasks.count();
     count.onerror=()=>fail(count.error);
     count.onsuccess=()=>{
      if(count.result){fail(new BankStorageError('В базе есть записи без подтверждённой миграции.','LEGACY_CONFLICT'));return;}
      const initialized={key:'legacyMigration',state:'none',createdAt:new Date().toISOString()};
      meta.put(initialized);set(initialized);
     };
    };
   });
   return;
  }
  let records;
  try{
   const input=JSON.parse(raw);
   if(!Array.isArray(input)||input.length>500)throw Error('Нарушена структура QWBANK v1');
   records=input.map(x=>this._clean(x));
  }catch(e){throw new BankStorageError('Старый банк повреждён: '+e.message+'. Исходные данные не изменены.', 'LEGACY_CORRUPT');}
  const ids=new Set(),numbers=new Set();let high=0;
  for(const r of records){
   if(ids.has(r.id))throw new BankStorageError('В старом банке повторяется внутренний ID. Перенос остановлен.', 'LEGACY_DUPLICATE_ID');
   ids.add(r.id);if(r.bankNumber&&!numbers.has(r.bankNumber)){numbers.add(r.bankNumber);high=Math.max(high,r.bankNumber);}else r.bankNumber=0;
  }
  for(const r of records)if(!r.bankNumber){
   do{high++;}while(numbers.has(high)&&high<=BANK_LEGACY_NUMBER_LIMIT);
   if(high>BANK_LEGACY_NUMBER_LIMIT)throw new BankStorageError('Исчерпаны номера банка','BANK_NUMBERS_EXHAUSTED');
   r.bankNumber=high;numbers.add(high);
  }
  let oldSeq=0;
  try{oldSeq=Number(this.legacyStorage?.getItem(BANK_LEGACY_COUNTER_KEY))||0;}catch{}
  const digest=bankHash(raw),when=new Date().toISOString();
  await bankTransaction(this._db(),['tasks','meta'],'readwrite',(tx,set,fail)=>{
   const store=tx.objectStore('tasks'),meta=tx.objectStore('meta');
   // The marker and count are rechecked INSIDE the transaction. Two windows
   // launching migration together therefore cannot half-import the same bank.
   const current=meta.get('legacyMigration');
   current.onerror=()=>fail(current.error);
   current.onsuccess=()=>{
    if(current.result){
     if(current.result.hash!==digest||current.result.count!==records.length)
      fail(new BankStorageError('Два окна обнаружили разные версии старого банка. Перенос остановлен.','LEGACY_CONFLICT'));
     else set(current.result);
     return;
    }
    const count=store.count();
    count.onerror=()=>fail(count.error);
    count.onsuccess=()=>{
     if(count.result){fail(new BankStorageError('База содержит записи без подтверждённой миграции.','LEGACY_CONFLICT'));return;}
     try{
      for(const r of records){const row={...r,createdAt:when,updatedAt:when,revision:1};store.add(row);bankCatalogueWrite(tx,row);}
      meta.put({key:'legacyBackup',raw,hash:digest,createdAt:when});
      meta.put({key:'sequence',value:Math.max(high,Math.min(BANK_LEGACY_NUMBER_LIMIT,oldSeq))});
      const marker={key:'legacyMigration',state:'complete',count:records.length,hash:digest,createdAt:when};
      meta.put(marker);set(marker);
     }catch(error){fail(error);}
    };
   };
  });
  const count=await bankTransaction(this._db(),'tasks','readonly',(tx,set,fail)=>{const r=tx.objectStore('tasks').count();r.onsuccess=()=>set(r.result);r.onerror=()=>fail(r.error);});
  const saved=await this._meta('legacyMigration');
  if(count!==records.length||saved?.hash!==digest||saved?.count!==records.length)
   throw new BankStorageError('Перенос не прошёл проверку целостности. Старый банк не удалён.', 'LEGACY_VERIFY');
  // The user's old localStorage is deliberately left untouched as a safety copy.
  this.migration=saved;
 }
 getLegacyRecovery(){
  try{return this.legacyStorage?.getItem(BANK_LEGACY_KEY)??null;}
  catch{return null;}
 }
 /** Upgrade in bounded transactions, never remove the old row before its bytes are committed. */
 async migrateAssets({signal,onProgress}={}){
  this.assetMigrationError=null;
  try{
   if((await this._meta('assetMigration'))?.state==='complete')return true;
   let last=null,processed=0;
   for(;;){
    if(signal?.aborted)throw new BankAssetError('Перенос изображений прерван','ASSET_CANCELLED');
    const rows=await bankTransaction(this._db(),'tasks','readonly',(tx,set,fail)=>{
     const req=tx.objectStore('tasks').getAll(last===null?null:IDBKeyRange.lowerBound(last,true),16);
     req.onerror=()=>fail(req.error);req.onsuccess=()=>set(req.result);
    });
    if(!rows.length)break;
    last=rows.at(-1).id;const candidates=rows.filter(r=>r.task?.image&&!r.imageAsset);
    if(candidates.length){
     const packed=await bankAssetPrepareMany(candidates);
     if(signal?.aborted)throw new BankAssetError('Перенос изображений прерван','ASSET_CANCELLED');
     await bankTransaction(this._db(),['tasks',BANK_ASSET_STORE],'readwrite',(tx,set,fail)=>{
      const store=tx.objectStore('tasks');bankAssetWriteSet(tx,packed.assets,fail);
      const abort=()=>fail(new BankAssetError('Перенос изображений прерван','ASSET_CANCELLED'));
      if(signal){signal.addEventListener('abort',abort,{once:true});for(const event of ['complete','abort'])tx.addEventListener(event,()=>signal.removeEventListener('abort',abort),{once:true});if(signal.aborted){abort();return;}}
      candidates.forEach((original,i)=>{
       const req=store.get(original.id);req.onerror=()=>fail(req.error);
       req.onsuccess=()=>{try{
        const current=req.result;
        if(!current||current.imageAsset||!current.task?.image)return;
        if(bankStableJSON(current)!==bankStableJSON(original))throw new BankAssetError('Задание изменилось во время переноса; повторите открытие банка','ASSET_CONFLICT');
        store.put(packed.records[i]);bankCatalogueWrite(tx,packed.records[i]);
       }catch(e){fail(e);}};
      });
     });
    }
    processed+=rows.length;onProgress?.(processed);await new Promise(resolve=>setTimeout(resolve,0));
   }
   if(signal?.aborted)throw new BankAssetError('Перенос изображений прерван','ASSET_CANCELLED');
   await bankTransaction(this._db(),['tasks','meta',BANK_ASSET_STORE],'readwrite',(tx,set,fail)=>{
    const req=tx.objectStore('tasks').openCursor();
    req.onerror=()=>fail(req.error);
    const known=new Map();
    req.onsuccess=()=>{try{
     const c=req.result;
     if(c){
      const r=c.value;
      if(r.task?.image)throw new BankAssetError('Остались неперенесённые изображения','ASSET_MIGRATION');
      if(r.imageAsset){
       const ref=r.imageAsset,prior=known.get(ref.key);
       if(prior){if(prior.mime!==ref.mime||prior.size!==ref.size||prior.sha256!==ref.sha256)throw new BankAssetError('Несогласованные ссылки','ASSET_CORRUPT');c.continue();}
       else bankAssetCollect(tx,[r],assets=>{bankAssetValidate(assets.get(ref.key),ref);known.set(ref.key,{mime:ref.mime,size:ref.size,sha256:ref.sha256});c.continue();},fail);
      }else c.continue();return;
     }
     tx.objectStore('meta').put({key:'assetMigration',state:'complete'});
    }catch(e){fail(e);}};
   });
   return true;
  }catch(error){this.assetMigrationError=error.message||'Перенос изображений не завершён';return false;}
 }
 async getTask(id){
  const data=await bankTransaction(this._db(),['tasks',BANK_ASSET_STORE],'readonly',(tx,set,fail)=>{
   const req=tx.objectStore('tasks').get(String(id));req.onerror=()=>fail(req.error);
   req.onsuccess=()=>{const records=req.result?[req.result]:[];bankAssetCollect(tx,records,assets=>set({records,assets}),fail);};
  });return (await bankHydrateSet(data))[0];
 }
 async coverageRows(){
  return bankTransaction(this._db(),'tasks','readonly',(tx,set)=>{
   const rows=[],r=tx.objectStore('tasks').openCursor();
   r.onsuccess=()=>{const cursor=r.result;if(!cursor){set(rows);return;}const {subject,grade,exam,topic,subtopic,difficulty,task}=cursor.value;
    rows.push({subject,grade,exam,topic,subtopic,difficulty,illustrated:task.figure!=='none'||!!task.illustrations?.length,solution:!!task.comment?.trim()||!!task.illustrations?.some(a=>a.part==='solution'),criteria:!!task.criteria?.trim()||!!task.illustrations?.some(a=>a.part==='criteria'),olympiad:!!task.olympiad});cursor.continue();};
  });
 }
 async organization(){
  return bankTransaction(this._db(),'meta','readonly',(tx,set)=>{const r=tx.objectStore('meta').get('organization');r.onsuccess=()=>set(r.result?.value||bankEmptyOrganization());});
 }
 async saveOrganization(before,value){
  bankOrganization(value);
  return bankTransaction(this._db(),['meta','tasks'],'readwrite',(tx,set,fail)=>{
   const store=tx.objectStore('meta'),r=store.get('organization');
   r.onsuccess=()=>{if(bankStableJSON(r.result?.value||bankEmptyOrganization())!==bankStableJSON(before)){fail(Error('Подборки изменились в другом окне. Откройте их снова.'));return;}
    const previous=bankOrganizationIds(before),tasks=tx.objectStore('tasks');
    for(const id of bankOrganizationIds(value))if(!previous.has(id)){
     const check=tasks.getKey(id);check.onsuccess=()=>{if(check.result===undefined)fail(Error('Задание уже удалено. Обновите список.'));};
    }
    store.put({key:'organization',value});set(value);};
  });
 }
 async summariesById(ids){
  return bankTransaction(this._db(),'tasks','readonly',(tx,set)=>{
   const result=new Array(ids.length);let left=ids.length;if(!left)set([]);
   ids.forEach((id,i)=>{const r=tx.objectStore('tasks').get(id);r.onsuccess=()=>{if(r.result)result[i]=bankAssetWithoutImage(r.result);if(!--left)set(result.filter(Boolean));};});
  });
 }
 async snapshotMetadata(){
  return bankTransaction(this._db(),'tasks','readonly',(tx,set,fail)=>{
   const list=[],req=tx.objectStore('tasks').openCursor();req.onerror=()=>fail(req.error);
   req.onsuccess=()=>{const c=req.result;if(!c){set(list);return;}list.push(bankPortable(bankAssetWithoutImage(c.value)));c.continue();};
  });
 }
 async listTasks(filters={},pagination={}){
  filters={...filters,examYear:bankYearFilter(filters.examYear)};
  const limit=Math.min(BANK_PAGE_LIMIT,Math.max(1,Math.floor(Number(pagination.limit)||30)));
  const offset=Math.max(0,Math.floor(Number(pagination.offset)||0));
  const descending=pagination.descending===true;
  if(bankExactNumber(filters)!==null)return this._exactNumberQuery(filters,{limit,offset,includeImages:pagination.includeImages!==false});
  if(this.indexedInkCatalogue&&bankCatalogueState(filters))return this._indexedInkQuery(filters,{limit,offset,descending,includeImages:pagination.includeImages!==false});
  const key=!['all','none'].includes(filters.examYear)?'examYears':(BANK_FILTER_FIELDS.find(k=>k!=='type'&&k!=='grade'&&filters[k]&&filters[k]!=='__empty'&&filters[k]!=='all')||
   (filters.type&&filters.type!=='all'?'type':null));
  const data=await bankTransaction(this._db(),['tasks',BANK_ASSET_STORE],'readonly',(tx,set,fail)=>{
   const store=tx.objectStore('tasks'),source=key?store.index(key):store.index('bankNumber');
   const done=(items,total)=>{
    const result={total,offset,limit,hasMore:offset+items.length<total};
    if(pagination.includeImages===false){set({...result,items:items.map(bankAssetWithoutImage)});return;}
    bankAssetCollect(tx,items,assets=>set({...result,records:items,assets}),fail);
   };
   const read=(request,success)=>{
    request.onerror=()=>fail(request.error||Error('Ошибка поиска по банку'));
    request.onsuccess=()=>{try{success(request.result);}catch(error){fail(error);}};
   };
   const hasSearch=!!String(filters.search||'').trim();
   if(!key&&!hasSearch&&filters.topic!=='__empty'&&filters.subtopic!=='__empty'&&!filters.tags?.length&&(!filters.grade||filters.grade==='all')&&(!filters.olympiad||filters.olympiad==='all')&&(!filters.examYear||filters.examYear==='all')){
    read(source.count(),total=>{
     if(offset>=total){done([],total);return;}
     if(!offset&&!descending){read(source.getAll(null,limit),items=>done(items,total));return;}
     const items=[];let skip=offset;
     read(source.openCursor(null,descending?'prev':'next'),cursor=>{
      if(!cursor){done(items,total);return;}
      if(skip){cursor.advance(skip);skip=0;return;}
      items.push(cursor.value);
      if(items.length===limit)done(items,total);else cursor.continue();
     });
    });
    return;
   }
   const items=[],matches=[];let total=0;
   read(source.openCursor(key?IDBKeyRange.only(key==='examYears'?Number(filters.examYear):filters[key]):null,descending?'prev':'next'),cursor=>{
    if(!cursor){
     if(!key){done(items,total);return;}
     // Equal category keys are traversed by ID. Order by the permanent number
     // before paging, retaining only IDs and numbers outside the returned page.
     matches.sort((a,b)=>descending?b.number-a.number:a.number-b.number);
     const page=matches.slice(offset,offset+limit),records=new Array(page.length);
     let remaining=page.length;
     if(!remaining){done([],total);return;}
     page.forEach(({id},index)=>read(store.get(id),record=>{
      records[index]=record;if(!--remaining)done(records,total);
     }));
     return;
    }
    const entry=cursor.value;
    if(bankSearchMatch(entry,filters)){
     if(key)matches.push({id:entry.id,number:entry.bankNumber});
     else if(total>=offset&&items.length<limit)items.push(entry);
     total++;
    }
    cursor.continue();
   });
  });
  if(data.items)return data;
  const {assets,records,...result}=data;
  return {...result,items:await bankHydrateSet({assets,records})};
 }
 async _exactNumberQuery(filters,{limit=30,offset=0,includeImages=false,targets=false}={}){
  const number=bankExactNumber(filters),state=this.indexedInkCatalogue?bankCatalogueState(filters):null;
  if(state){
   const id=await bankTransaction(this._db(),'tasks','readonly',(tx,set,fail)=>{const r=tx.objectStore('tasks').index('bankNumber').getKey(number);r.onsuccess=()=>set(r.result);r.onerror=()=>fail(r.error);});
   if(id!==undefined)await this._refreshCatalogueRow(id);
  }
  const names=['tasks',BANK_ASSET_STORE,...(state?[BANK_INK_CATALOGUE,'meta']:[])];
  const data=await bankTransaction(this._db(),names,'readonly',(tx,set,fail)=>{
   const read=(req,done)=>{req.onerror=()=>fail(req.error);req.onsuccess=()=>{try{done(req.result);}catch(e){fail(e);}};};
   const finish=row=>{
    if(targets){set(row?[{id:row.id,revision:row.revision,exam:row.exam,inkGeneration:row.inkGeneration||null}]:[]);return;}
    const result={total:row?1:0,offset,limit,hasMore:false};
    if(!row||offset){set({...result,items:[]});return;}
    if(!includeImages){set({...result,items:[bankAssetWithoutImage(row)]});return;}
    bankAssetCollect(tx,[row],assets=>set({...result,records:[row],assets}),fail);
   };
   read(tx.objectStore('tasks').index('bankNumber').get(number),row=>{
    if(!row||!bankSearchMatch(row,filters)){finish(null);return;}
    if(!state){finish(row);return;}
    read(tx.objectStore(BANK_INK_CATALOGUE).get(row.id),p=>{
     if(!bankCatalogueMatches(p,row)||p.state==='unknown')throw new BankStorageError('Банк изменился во время проверки решения','REVISION_CONFLICT');
     if(!row.inkGeneration){finish(p.state===state?row:null);return;}
     read(tx.objectStore('meta').get('inkBank'),bank=>{
      if(p.bankId!==(bank?.value||null))throw new BankStorageError('Банк изменился во время проверки решения','REVISION_CONFLICT');
      finish(p.state===state?row:null);
     });
    });
   });
  });
  if(targets||data.items)return data;
  const {assets,records,...result}=data;return {...result,items:await bankHydrateSet({assets,records})};
 }
 async listFacets(fields=['topic','subtopic','year']){
  const keys=fields.filter(k=>(BANK_INDEX_FIELDS.includes(k)&&k!=='bankNumber')||k==='examYear'||k==='tags');
  return bankTransaction(this._db(),'tasks','readonly',(tx,set,fail)=>{
   const result={};let remaining=keys.length;
   if(!remaining){set(result);return;}
   const done=()=>{if(!--remaining)set(result);};
   for(const key of keys){
    result[key]=[];
    if(key==='tags'){
     const seen=new Map(),cursor=tx.objectStore('tasks').openCursor();
     cursor.onerror=()=>fail(cursor.error);
     cursor.onsuccess=()=>{const c=cursor.result;if(c){for(const tag of c.value.task.tags||[])if(!seen.has(qwTagKey(tag)))seen.set(qwTagKey(tag),tag);c.continue();}
      else{result.tags=[...seen.values()];done();}};
     continue;
    }
    const req=tx.objectStore('tasks').index(key==='examYear'?'examYears':key).openKeyCursor(null,'nextunique');
    req.onerror=()=>fail(req.error||Error('Не удалось прочитать категории'));
    req.onsuccess=()=>{
     const cursor=req.result;
     if(!cursor){done();return;}
     if(cursor.key)result[key].push(String(cursor.key));
     cursor.continue();
    };
   }
  });
 }
 // Take a consistent snapshot; known projection rows require no manuscript
 // or raster reads. Unknown rows are checked outside IDB, then CAS-published.
 async _catalogueSnapshot(id){
  return bankTransaction(this._db(),['tasks','meta',BANK_ASSET_STORE,BANK_INK_CATALOGUE],'readonly',(tx,set,fail)=>{
   const tasks=tx.objectStore('tasks'),meta=tx.objectStore('meta'),row=tasks.get(id),
    projected=tx.objectStore(BANK_INK_CATALOGUE).get(id),bank=meta.get('inkBank');
   row.onerror=projected.onerror=bank.onerror=()=>fail(row.error||projected.error||bank.error);
   bank.onsuccess=()=>{try{
    const entry=row.result,p=projected.result,bankId=bank.result?.value||null;
    if(!entry){set({state:'missing'});return;}
    if(bankCatalogueMatches(p,entry)&&['missing','ready','review'].includes(p.state)&&
       (!entry.inkGeneration||p.bankId===bankId)){set({state:p.state});return;}
    if(!entry.inkGeneration){set({entry,bankId,pin:null,assets:new Map()});return;}
    const get=meta.get(bankInkKey(entry.inkGeneration,entry.inkRevision));
    get.onerror=()=>fail(get.error);get.onsuccess=()=>{try{
     const pin=get.result?.value||null;
     if(!pin||!pin.ink?.pages?.some(p=>p.strokes?.length)){set({entry,bankId,pin,assets:new Map()});return;}
     bankAssetCollect(tx,[entry],assets=>set({entry,bankId,pin,assets}),fail);
    }catch(e){fail(e);}};
   }catch(e){fail(e);}};
  });
 }
 async _refreshCatalogueRow(id){
  const snap=await this._catalogueSnapshot(id);
  if(snap.state)return snap.state;
  const {entry,pin,bankId,assets}=snap;
  let state=entry.inkGeneration?'review':'missing',conditionHash=null,attachmentHash=null;
  if(pin&&bankId&&pin.bankId===bankId&&pin.taskId===entry.id&&pin.born===entry.createdAt&&
     pin.generation===entry.inkGeneration&&pin.revision===entry.inkRevision){
   // A bad or incomplete historical attachment must never become ready.
   let valid=false;try{await InkContract.verify(pin);valid=true;}catch{}
   if(valid){
    attachmentHash=pin.sha256;
    if(!pin.ink.pages.some(p=>p.strokes.length))state='missing';
    else{
     const [hydrated]=await bankHydrateSet({records:[entry],assets});
     conditionHash=await InkContract.digest(InkContract.condition(hydrated.task));
     state=conditionHash===pin.sourceHash?'ready':'review';
    }
   }
  }
  return bankTransaction(this._db(),['tasks','meta',BANK_INK_CATALOGUE],'readwrite',(tx,set,fail)=>{
   const tasks=tx.objectStore('tasks'),meta=tx.objectStore('meta'),row=tasks.get(id),bank=meta.get('inkBank');
   row.onerror=bank.onerror=()=>fail(row.error||bank.error);
   const finish=currentPin=>{try{
    const current=row.result;
    if(!current||bankStableJSON(current)!==bankStableJSON(entry)||(bank.result?.value||null)!==bankId||
       bankStableJSON(currentPin)!==bankStableJSON(pin)){set('unknown');return;}
    tx.objectStore(BANK_INK_CATALOGUE).put(bankCatalogueEntry(current,{state,bankId,conditionHash,attachmentHash}));set(state);
   }catch(e){fail(e);}};
   bank.onsuccess=()=>{try{
    if(!entry.inkGeneration){finish(null);return;}
    const get=meta.get(bankInkKey(entry.inkGeneration,entry.inkRevision));
    get.onerror=()=>fail(get.error);get.onsuccess=()=>finish(get.result?.value||null);
   }catch(e){fail(e);}};
  });
 }
 async rebuildInkCatalogue(){
  if(!this.indexedInkCatalogue)return;
  for(;;){
   const keys=await bankTransaction(this._db(),BANK_INK_CATALOGUE,'readonly',(tx,set,fail)=>{const r=tx.objectStore(BANK_INK_CATALOGUE).index('stateNumber').getAllKeys(bankCatalogueRange('unknown'),32);r.onsuccess=()=>set(r.result);r.onerror=()=>fail(r.error);});
   if(!keys.length)return;
   for(const id of keys)if(await this._refreshCatalogueRow(id)==='unknown')throw new BankStorageError('Банк изменился во время проверки решений. Повторите поиск.','REVISION_CONFLICT');
   await new Promise(resolve=>setTimeout(resolve,0));
  }
 }
 async _indexedInkQuery(filters,{limit=30,offset=0,descending=false,includeImages=false,targets=false}={}){
  const state=bankCatalogueState(filters);
  await this.rebuildInkCatalogue();
  const data=await bankTransaction(this._db(),['tasks',BANK_ASSET_STORE,BANK_INK_CATALOGUE],'readonly',(tx,set,fail)=>{
   const store=tx.objectStore('tasks'),index=tx.objectStore(BANK_INK_CATALOGUE).index('stateNumber'),range=bankCatalogueRange(state);
   const items=[];let total=0;
   const blank=v=>v===undefined||v===null||v===''||v==='all';
   const simple=BANK_FILTER_FIELDS.every(k=>blank(filters[k]))&&blank(filters.examYear)&&blank(filters.olympiad)&&!filters.tags?.length&&!String(filters.search||'').trim();
   const read=(req,done)=>{req.onerror=()=>fail(req.error);req.onsuccess=()=>{try{done(req.result);}catch(e){fail(e);}};};
   const finish=()=>{
    if(targets){set(items);return;}
    const result={total,offset,limit,hasMore:offset+items.length<total};
    if(!includeImages){set({...result,items:items.map(bankAssetWithoutImage)});return;}
    bankAssetCollect(tx,items,assets=>set({...result,records:items,assets}),fail);
   };
   const target=p=>({id:p.id,revision:p.revision,exam:p.exam,inkGeneration:p.generation});
   const scan=()=>{
    let skip=simple&&!targets?offset:0;
    read(index.openCursor(range,descending?'prev':'next'),cursor=>{
     if(!cursor){finish();return;}
     if(skip){cursor.advance(skip);skip=0;return;}
     const p=cursor.value;
     if(simple&&targets){items.push(target(p));cursor.continue();return;}
     read(store.get(p.id),row=>{
      if(!row||!bankCatalogueMatches(p,row))throw new BankStorageError('Нарушена согласованность каталога','CATALOGUE_CONFLICT');
      if(simple){items.push(row);if(items.length===limit)finish();else cursor.continue();return;}
      if(bankSearchMatch(row,filters)){
       if(targets)items.push(target(p));else if(total>=offset&&items.length<limit)items.push(row);
       total++;
      }
      cursor.continue();
     });
    });
   };
   // A concurrent write may have invalidated a row after the rebuild. Never
   // return an apparently complete filtered result from that mixed snapshot.
   read(index.count(bankCatalogueRange('unknown')),unknown=>{
    if(unknown)throw new BankStorageError('Банк изменился во время проверки решений. Повторите поиск.','REVISION_CONFLICT');
    if(simple&&!targets)read(index.count(range),count=>{total=count;if(offset>=total)finish();else scan();});else scan();
   });
  });
  if(targets||data.items)return data;
  const {assets,records,...result}=data;return {...result,items:await bankHydrateSet({assets,records})};
 }
 async inkReadiness(ids){
  if(this.indexedInkCatalogue){
   const states=Object.create(null);for(const id of ids)states[id]=await this._refreshCatalogueRow(id);return states;
  }
  const result=Object.create(null);
  for(let offset=0;offset<ids.length;offset+=8){
   const keys=ids.slice(offset,offset+8);
   const data=await bankTransaction(this._db(),['tasks','meta',BANK_ASSET_STORE],'readonly',(tx,set,fail)=>{
    const tasks=tx.objectStore('tasks'),meta=tx.objectStore('meta'),items=[],records=[];let left=keys.length;
    const finish=()=>{if(!--left)bankAssetCollect(tx,records,assets=>set({items,records,assets}),fail);};
    for(const id of keys){
     const row=tasks.get(id);row.onerror=()=>fail(row.error);
     row.onsuccess=()=>{try{
      const entry=row.result;
      if(!entry||!entry.inkGeneration){items.push({id,entry:null,ink:null});finish();return;}
      const pin=meta.get(bankInkKey(entry.inkGeneration,entry.inkRevision));pin.onerror=()=>fail(pin.error);
      pin.onsuccess=()=>{try{
       const a=pin.result?.value,ink=a?{taskId:a.taskId,born:a.born,generation:a.generation,revision:a.revision,sourceHash:a.sourceHash,ink:{pages:[{strokes:a.ink?.pages?.some(p=>p.strokes?.length)?[1]:[]}]}}:null;
       items.push({id,entry,ink});if(ink?.ink.pages[0].strokes.length)records.push(entry);finish();
      }catch(e){fail(e);}};
     }catch(e){fail(e);}};
    }
   });
   const hydrated=new Map((await bankHydrateSet(data)).map(r=>[r.id,r]));
   for(const item of data.items)result[item.id]=await bankInkReadiness(hydrated.get(item.id)||item.entry,item.ink);
  }
  return result;
 }
 async readInk(id){
  const data=await bankTransaction(this._db(),['tasks','meta',BANK_ASSET_STORE,INK_VECTOR_STORE],'readonly',(tx,set,fail)=>{
   const tasks=tx.objectStore('tasks'),meta=tx.objectStore('meta'),row=tasks.get(id),bank=meta.get('inkBank');
   row.onerror=bank.onerror=()=>fail(row.error||bank.error);
   bank.onsuccess=()=>{try{
    const entry=row.result;if(!entry)throw new BankStorageError('Задание отсутствует','NOT_FOUND');
    const load=ink=>bankAssetCollect(tx,[entry],assets=>{
     bankInkResources(tx,ink?[ink]:[],resources=>set({entry,bank:bank.result?.value,ink,assets,resources}),fail);
    },fail);
    if(!entry.inkGeneration){load(null);return;}
    const get=meta.get(bankInkKey(entry.inkGeneration,entry.inkRevision));
    get.onerror=()=>fail(get.error);get.onsuccess=()=>{try{if(!get.result)throw Error('Нет текущей редакции Ink');load(get.result.value);}catch(e){fail(e);}};
   }catch(e){fail(e);}};
  });
  const [entry]=await bankHydrateSet({records:[data.entry],assets:data.assets});
  const result=await bankInkSession(entry,data.bank,data.ink);
  if(data.ink?.version===3)await inkVerifyResourceSet([data.ink],data.resources);
  return {...result,resources:data.resources};
 }
 async saveInk(record,expected,previousHash=null,resources=[]){
  record=structuredClone(record);resources=structuredClone(resources);
  await InkContract.verify(record);
  // Hash and decode BEFORE opening IDB. The write transaction only performs
  // synchronous comparisons and queues IDB requests. No await can auto-close it.
  await inkVerifyResourceSet([record],resources);
  const immutable=structuredClone(resources);
  return bankTransaction(this._db(),['tasks','meta',BANK_ASSET_STORE,INK_VECTOR_STORE],'readwrite',(tx,set,fail)=>{
   const tasks=tx.objectStore('tasks'),meta=tx.objectStore('meta');
   const row=tasks.get(record.taskId),bank=meta.get('inkBank');
   const previous=meta.get(bankInkKey(record.generation,record.revision-1));
   previous.onsuccess=()=>{try{
    const old=row.result;
    if(!old||old.revision!==expected||old.createdAt!==record.born||(previous.result?.value.sha256||null)!==previousHash||
       (bank.result&&bank.result.value!==record.bankId)||(old.inkGeneration&&old.inkGeneration!==record.generation)||
       ![2,3].includes(record.version)||record.revision!==(old.inkRevision||0)+1)throw Error('Задание или рукопись изменились. Откройте решение заново.');
    bankInkWriteResources(tx,immutable,fail);
    meta.add({key:bankInkKey(record.generation,record.revision),value:record});
    if(!bank.result)meta.add({key:'inkBank',value:record.bankId});
    old.inkGeneration=record.generation;old.inkRevision=record.revision;old.revision++;old.updatedAt=new Date().toISOString();
    tasks.put(old);bankCatalogueWrite(tx,old);set(old.revision);
   }catch(error){fail(error);}};
  });
 }
 async currentInkIdentity(){return (await this._meta('inkBank'))?.value||null;}
 async draftInkIdentity(){return await this.currentInkIdentity()||bankIdentity();}
 async listInkRecoveries(){return bankTransaction(this._db(),'meta','readonly',(tx,set,fail)=>{const r=tx.objectStore('meta').getAll(IDBKeyRange.bound('inkRecoveryInfo:','inkRecoveryInfo;'));r.onsuccess=()=>set(r.result.map(row=>row.value));r.onerror=()=>fail(r.error);});}
 async readInkRecovery(id){
  if(!this.experimentalCompactRecovery)return bankRecoveryDecode(id,(await this._meta(bankRecoveryKey(id)))?.value);
  // One consistent read transaction pins both the manifest and resources.
  const snapshot=await bankTransaction(this._db(),['meta',BANK_ASSET_STORE,INK_VECTOR_STORE],'readonly',(tx,set,fail)=>{
   const req=tx.objectStore('meta').get(bankRecoveryKey(id));
   req.onerror=()=>fail(req.error);req.onsuccess=()=>{try{
    const envelope=req.result?.value;if(envelope?.format!=='refs-v1'){set({envelope});return;}
    const index=tx.objectStore('meta').get(bankRecoveryInfoKey(id));index.onerror=()=>fail(index.error);
    index.onsuccess=()=>{try{
     if(bankStableJSON(index.result?.value)!==bankStableJSON(envelope.info))throw Error('Индекс черновика не соответствует манифесту');
     const record=JSON.parse(envelope.body).inkDraft.record;
     bankInkResources(tx,[record],resources=>set({envelope,resources}),fail);
    }catch(e){fail(e);}};
   }catch(e){fail(e);}};
  });
  if(snapshot.envelope?.format!=='refs-v1')return bankRecoveryDecode(id,snapshot.envelope);
  const data=await bankCompactRecovery(id,snapshot.envelope);
  data.inkDraft.resources=snapshot.resources;
  await bankRecoveryValidate(id,data);return {...data,token:snapshot.envelope.token};
 }
 async writeCompactInkRecovery(id,data,expected=null){
  const key=bankRecoveryKey(id);
  await bankRecoveryValidateMetadata(id,data);
  const refs=inkArchiveRefs([data.inkDraft.record]),entries=data.inkDraft.resources;
  if(!Array.isArray(entries)||entries.length!==refs.size)throw Error('Неполный набор ресурсов черновика');
  const previous=(await this._meta(key))?.value;
  if((previous?.token||null)!==expected)throw Error('Черновик изменён в другом окне. Не перезаписываем его.');
  const known=previous?.format==='refs-v1'?inkArchiveRefs([(await bankCompactRecovery(id,previous)).inkDraft.record]):new Map();
  const staged=[],seen=new Set(),reuse=[];
  for(const entry of entries){
   const ref=entry?.ref;
   if(!ref||seen.has(ref.key)||!refs.has(ref.key)||!inkResourceEqual(refs.get(ref.key),ref))throw Error('Несогласованный ресурс черновика');
   seen.add(ref.key);
   if(Object.hasOwn(entry,'data')){
    // Full bytes must be validated, even on a duplicate key. Callers with
    // an acknowledged immutable reference can omit data on stroke-only edits.
    await inkVerifyResource(entry);staged.push(entry);
   }else{
    if(!known.has(ref.key)||!inkResourceEqual(known.get(ref.key),ref))throw Error('Неподтверждённый ресурс черновика');
    reuse.push(ref);
   }
  }
  const {resources,...draft}=data.inkDraft;
  const body=JSON.stringify({...data,inkDraft:draft}),bytes=new TextEncoder().encode(body);
  if(bytes.length>BANK_RECOVERY_LIMIT)throw Error('Черновик превышает 160 МиБ');
  const token=bankIdentity(),sha256=await bankAssetSHA(bytes);
  const envelope={format:'refs-v1',token,sha256,body,info:{id,token,baseRevision:data.baseRevision,updatedAt:data.updatedAt,title:String(data.candidate.task?.title||data.candidate.task?.prompt||'Новое задание').slice(0,100)}};
  return bankTransaction(this._db(),['meta',BANK_ASSET_STORE,INK_VECTOR_STORE],'readwrite',(tx,set,fail)=>{
   const meta=tx.objectStore('meta'),req=meta.get(key);
   req.onerror=()=>fail(req.error);req.onsuccess=()=>{try{
    if((req.result?.value.token||null)!==expected)throw Error('Черновик изменён в другом окне. Не перезаписываем его.');
    bankInkWriteResources(tx,staged,fail);
    for(const ref of reuse){
     const get=tx.objectStore(ref.kind==='raster'?BANK_ASSET_STORE:INK_VECTOR_STORE).getKey(ref.key);
     get.onerror=()=>fail(get.error);get.onsuccess=()=>{if(get.result===undefined)fail(Error('Ресурс защищённого черновика отсутствует'));};
    }
    meta.put({key,value:envelope});meta.put({key:bankRecoveryInfoKey(id),value:envelope.info});set(token);
   }catch(e){fail(e);}};
  });
 }
 async writeInkRecovery(id,data,expected=null){
  if(this.experimentalCompactRecovery)return this.writeCompactInkRecovery(id,data,expected);
  const key=bankRecoveryKey(id),envelope=await bankRecoveryEnvelope(id,data);
  return bankTransaction(this._db(),'meta','readwrite',(tx,set,fail)=>{
   const meta=tx.objectStore('meta'),req=meta.get(key);
   req.onerror=()=>fail(req.error);req.onsuccess=()=>{try{
    if((req.result?.value.token||null)!==expected)throw Error('Черновик изменён в другом окне. Не перезаписываем его.');
    meta.put({key,value:envelope});meta.put({key:bankRecoveryInfoKey(id),value:envelope.info});set(envelope.token);
   }catch(e){fail(e);}};
  });
 }
 async discardInkRecovery(id,expected){
  return bankTransaction(this._db(),'meta','readwrite',(tx,set,fail)=>{
   const meta=tx.objectStore('meta'),key=bankRecoveryKey(id),req=meta.get(key);
   req.onerror=()=>fail(req.error);req.onsuccess=()=>{try{
    if((req.result?.value.token||null)!==expected)throw Error('Черновик изменён в другом окне. Не удаляем его.');
    meta.delete(key);meta.delete(bankRecoveryInfoKey(id));set(true);
   }catch(e){fail(e);}};
  });
 }
 async createTask(input,{inkDraft=null}={}){
  const clean=this._clean({...input,id:input.id||bankIdentity()});inkDraft=await bankPrepareInkDraft(clean,inkDraft);
  const packed=await bankAssetPrepareMany([clean]),candidate=packed.records[0];
  const saved=await bankTransaction(this._db(),['tasks','meta',BANK_ASSET_STORE,INK_VECTOR_STORE],'readwrite',(tx,set,fail)=>{
   bankAssetWriteSet(tx,packed.assets,fail);
   const tasks=tx.objectStore('tasks'),meta=tx.objectStore('meta');
   let sequence,high,ready=0;
   const finish=()=>{
    if(++ready!==2)return;
    const number=Math.max(sequence,high)+1;
    if(number>this._numberLimit()){fail(new BankStorageError('Номера банка закончились','BANK_NUMBERS_EXHAUSTED'));return;}
    const now=new Date().toISOString(),record={...candidate,bankNumber:number,revision:1,createdAt:inkDraft?.record.born||now,updatedAt:now};
    const exists=tasks.get(record.id);
    exists.onsuccess=()=>{
     if(exists.result){fail(new BankStorageError('Такой ID уже существует','DUPLICATE_ID'));return;}
     bankAttachDraft(tx,record,inkDraft,()=>{tasks.add(record);bankCatalogueWrite(tx,record,inkDraft);meta.put({key:'sequence',value:number});set(record);},fail);
    };
    exists.onerror=()=>fail(exists.error);
   };
   const seq=meta.get('sequence');seq.onsuccess=()=>{sequence=Number(seq.result?.value)||0;finish();};seq.onerror=()=>fail(seq.error);
   const last=tasks.index('bankNumber').openKeyCursor(null,'prev');
   last.onsuccess=()=>{high=Number(last.result?.key)||0;finish();};last.onerror=()=>fail(last.error);
  });
  return bankAssetUnpack(saved,packed.assets);
 }
 async updateTask(id,input,revision,{confirmExamReset=false,inkDraft=null}={}){
  const clean=this._clean({...input,id});inkDraft=await bankPrepareInkDraft(clean,inkDraft);
  const packed=await bankAssetPrepareMany([clean]),candidate=packed.records[0];
  const saved=await bankTransaction(this._db(),['tasks','meta',BANK_ASSET_STORE,INK_VECTOR_STORE],'readwrite',(tx,set,fail)=>{
   bankAssetWriteSet(tx,packed.assets,fail);
   const store=tx.objectStore('tasks'),req=store.get(String(id));
   req.onsuccess=()=>{
    const old=req.result;
    if(!old){fail(new BankStorageError('Запись удалена из банка','NOT_FOUND'));return;}
    if(!Number.isInteger(revision)||revision!==old.revision){
     fail(new BankStorageError('Задание изменено в другом окне. Скопируйте текст и откройте запись заново.','REVISION_CONFLICT'));return;
    }
    if(old.exam===candidate.exam&&candidate.examYears===undefined&&old.examYears!==undefined)candidate.examYears=old.examYears;
    if(old.exam!==candidate.exam&&bankValidateExamYears(old).length&&!confirmExamReset){
     fail(new BankStorageError('Подтвердите сброс годов при смене экзамена','EXAM_RESET_REQUIRED'));return;
    }
    const next={...candidate,...(old.inkGeneration?{inkGeneration:old.inkGeneration,inkRevision:old.inkRevision}:{}),id:old.id,bankNumber:old.bankNumber,revision:old.revision+1,
     createdAt:old.createdAt,updatedAt:new Date().toISOString()};
    bankAttachDraft(tx,next,inkDraft,()=>{store.put(next);bankCatalogueWrite(tx,next,inkDraft);set(next);},fail);
   };
   req.onerror=()=>fail(req.error);
  });
  return bankAssetUnpack(saved,packed.assets);
 }
 // A single metadata-only snapshot for page/filter-wide selection.
 async listYearTargets(filters={}){
  filters={...filters,examYear:bankYearFilter(filters.examYear)};
  if(bankExactNumber(filters)!==null)return this._exactNumberQuery(filters,{targets:true});
  if(this.indexedInkCatalogue&&bankCatalogueState(filters))return this._indexedInkQuery(filters,{targets:true});
  return bankTransaction(this._db(),'tasks','readonly',(tx,set,fail)=>{
   const list=[],specific=!['all','none'].includes(filters.examYear),req=tx.objectStore('tasks').index(specific?'examYears':'bankNumber').openCursor(specific?IDBKeyRange.only(Number(filters.examYear)):null);
   req.onerror=()=>fail(req.error);req.onsuccess=()=>{try{const c=req.result;if(!c){if(specific)list.sort((a,b)=>a.bankNumber-b.bankNumber);set(list.map(({bankNumber,...target})=>target));return;}
    const r=c.value;if(bankSearchMatch(r,filters))list.push({id:r.id,revision:r.revision,exam:r.exam,bankNumber:r.bankNumber,inkGeneration:r.inkGeneration||null});c.continue();
   }catch(e){fail(e);}};
  });
 }
 async updateExamYears(targets,mode,values){
  if(!Array.isArray(values))throw new BankStorageError('Требуется массив годов','INVALID_EXAM_YEARS');
  const years=bankExamYears(values);
  if(!['add','remove','replace'].includes(mode)||!Array.isArray(targets)||targets.length>20000||new Set(targets.map(t=>t.id)).size!==targets.length)throw new BankStorageError('Некорректная массовая операция','INVALID_EXAM_YEARS');
  return this._updateSelected(targets,old=>{
   const next=bankChangeExamYears(old,mode,years);
   return bankCanonicalJSON(next)===bankCanonicalJSON(bankValidateExamYears(old))?old:{...old,examYears:next};
  });
 }
 async updateClassification(targets,mode,values){
  return this._updateSelected(targets,old=>qwClassChange(old,mode,values));
 }
 async _updateSelected(targets,change){
  if(!Array.isArray(targets)||targets.length>20000||new Set(targets.map(t=>t.id)).size!==targets.length)throw Error('Недопустимый набор заданий');
  return bankTransaction(this._db(),'tasks','readwrite',(tx,set,fail)=>{
   const store=tx.objectStore('tasks');let remaining=targets.length,changed=0;const now=new Date().toISOString();
   if(!remaining){set({changed:0});return;}
   for(const target of targets){const req=store.get(target.id);req.onerror=()=>fail(req.error);
    req.onsuccess=()=>{try{const old=req.result;if(!old||!Number.isInteger(target.revision)||old.revision!==target.revision)throw new BankStorageError('Банк изменился. Повторите выбор.','REVISION_CONFLICT');
     const next=change(old);
     if(next!==old&&JSON.stringify(next)!==JSON.stringify(old)){const updated={...next,revision:old.revision+1,updatedAt:now};store.put(updated);bankCatalogueWrite(tx,updated);changed++;}
     if(!--remaining)set({changed});
    }catch(e){fail(e);}};
   }
  });
 }
 async deleteTask(id,revision){
  return bankTransaction(this._db(),['tasks','meta',BANK_ASSET_STORE],'readwrite',(tx,set,fail)=>{
   const store=tx.objectStore('tasks'),req=store.get(String(id));
   req.onsuccess=()=>{
    const old=req.result;
    if(!old){fail(new BankStorageError('Запись удалена из банка','NOT_FOUND'));return;}
    if(revision!==undefined&&revision!==old.revision){fail(new BankStorageError('Запись уже изменена в другом окне','REVISION_CONFLICT'));return;}
    bankAssetCollect(tx,[old],assets=>{const portable=bankAssetUnpack(old,assets);store.delete(old.id);if(tx.objectStoreNames.contains(BANK_INK_CATALOGUE))tx.objectStore(BANK_INK_CATALOGUE).delete(old.id);const meta=tx.objectStore('meta'),org=meta.get('organization');org.onsuccess=()=>{if(org.result){const v=org.result.value;for(const ids of [v.favorites,v.recent,...v.collections.map(c=>c.ids)]){const i=ids.indexOf(old.id);if(i>=0)ids.splice(i,1);}meta.put(org.result);}set(portable);};},fail);
   };
   req.onerror=()=>fail(req.error);
  });
 }
 async importBank(file,{signal}={}){
  const data=typeof file==='string'?JSON.parse(file):file;
  if(!data||data.format!=='quantum-work-bank'||!Array.isArray(data.items)||
   ![1,2,4].includes(data.version)||data.items.length>(data.version===1?500:20000))
   throw new BankStorageError('Требуется QWBANK v1, v2 или v4','BAD_IMPORT');
  if(data.version===4&&data.schema!==1)throw new BankStorageError('Неподдерживаемая схема QWBANK','BAD_IMPORT');
  if(data.version!==1&&(data.count!==data.items.length||data.checksum!==bankHash(JSON.stringify(data.items))))
   throw new BankStorageError('Контрольная сумма QWBANK не совпадает. Импорт не выполнен.','BAD_CHECKSUM');
  if(signal?.aborted)throw new BankAssetError('Импорт отменён','ASSET_CANCELLED');
  if(this.assetMigrationError)throw new BankAssetError('Сначала завершите перенос изображений: '+this.assetMigrationError,'ASSET_MIGRATION');
  if(data.items.some(e=>Number(e.bankNumber)>BANK_LEGACY_NUMBER_LIMIT))throw new BankStorageError('QWBANK прежних версий не поддерживает номера выше 99999','LEGACY_NUMBER_LIMIT');
  const packed=await bankAssetPrepareMany(data.items.map(e=>this._clean({...e,id:e.id||bankIdentity()})));
  const entries=packed.records;
  if(signal?.aborted)throw new BankAssetError('Импорт отменён','ASSET_CANCELLED');
  return bankTransaction(this._db(),['tasks','meta',BANK_ASSET_STORE],'readwrite',(tx,set,fail)=>{
   const abort=()=>fail(new BankAssetError('Импорт отменён','ASSET_CANCELLED'));
   if(signal){signal.addEventListener('abort',abort,{once:true});for(const event of ['complete','abort'])tx.addEventListener(event,()=>signal.removeEventListener('abort',abort),{once:true});if(signal.aborted){abort();return;}}
   bankAssetWriteSet(tx,packed.assets,fail);
   const store=tx.objectStore('tasks'),meta=tx.objectStore('meta'),signatures=new Map(),used=new Set(),ids=new Set();
   let high=0,sequence=0;
   const marker=meta.get('sequence');
   marker.onsuccess=()=>{sequence=Number(marker.result?.value)||0;};
   marker.onerror=()=>fail(marker.error);
   const metadata=e=>({years:bankValidateExamYears(e),classification:JSON.stringify([e.subject,e.grade,e.exam,e.year,e.topic,e.subtopic,e.origin,e.difficulty,e.slot,e.part,e.task.grade,e.task.exam,e.task.topic,e.task.subtopic,e.task.origin,e.task.part,e.task.olympiad,e.task.tags])});
   const cursor=store.index('bankNumber').openCursor();
   cursor.onerror=()=>fail(cursor.error);
   cursor.onsuccess=()=>{
    const c=cursor.result;if(c){const e=c.value,key=bankStoredSignature(e);if(!signatures.has(key))signatures.set(key,[]);signatures.get(key).push(metadata(e));used.add(e.bankNumber);ids.add(e.id);high=Math.max(high,e.bankNumber);c.continue();return;}
    // All existing keys and the sequence are consulted in the same write
    // transaction, so two tabs cannot reserve the same number.
    let imported=0,skipped=0,yearConflicts=0,classificationConflicts=0;let next=Math.max(sequence,high);
    const now=new Date().toISOString();
    for(const e of entries){
     const signature=bankStoredSignature(e);
     const meta=metadata(e),candidates=signatures.get(signature)||[],existing=candidates.find(x=>x.classification===meta.classification)||candidates[0];
     if(existing){skipped++;if(bankCanonicalJSON(existing.years)!==bankCanonicalJSON(meta.years))yearConflicts++;if(existing.classification!==meta.classification)classificationConflicts++;continue;}
     signatures.set(signature,[meta]);
     let bankNumber=e.bankNumber;
     if(!bankNumber||used.has(bankNumber)||bankNumber<=next){
      do{next++;}while(used.has(next)&&next<=this._numberLimit());
      bankNumber=next;
     }else next=Math.max(next,bankNumber);
     if(bankNumber>this._numberLimit()){fail(new BankStorageError('Номера банка закончились','BANK_NUMBERS_EXHAUSTED'));return;}
     used.add(bankNumber);
     let id=e.id;
     if(ids.has(id)){do{id=bankIdentity();}while(ids.has(id));}
     ids.add(id);
     if(signal?.aborted){abort();return;}
     try{const row={...e,id,bankNumber,revision:1,createdAt:now,updatedAt:now};store.add(row);bankCatalogueWrite(tx,row);imported++;}catch(error){fail(error);return;}
    }
    meta.put({key:'sequence',value:next});
    set({imported,skipped,...(yearConflicts?{yearConflicts}:{}),...(classificationConflicts?{classificationConflicts}:{})});
   };
  });
 }

 /** Consistent bank snapshot, including metadata required to continue numbering.
  * All reads occur inside one IndexedDB readonly transaction. */
 async _captureBackupSnapshot(){
  const snapshot=await bankTransaction(this._db(),['tasks','meta',BANK_ASSET_STORE,INK_VECTOR_STORE],'readonly',(tx,set,fail)=>{
   const records=[],result={records,meta:{sequence:0,legacyMigration:null,legacyBackup:null}};
   let remaining=6;
   const finish=()=>{if(!--remaining)bankAssetCollect(tx,records,assets=>set({...result,assets}),fail);};
   const meta=tx.objectStore('meta');
   bankReadCompleteInkArchive(tx,ink=>{if(ink)result.meta.ink=ink;finish();},fail);
   const org=meta.get('organization');org.onsuccess=()=>{if(org.result)result.meta.organization=org.result.value;finish();};
   for(const [key,field] of [['sequence','sequence'],['legacyMigration','legacyMigration'],['legacyBackup','legacyBackup']]){
    const req=meta.get(key);
    req.onerror=()=>fail(req.error);
    req.onsuccess=()=>{
     result.meta[field]=key==='sequence'?Number(req.result?.value)||0:req.result||null;
     finish();
    };
   }
   const cur=tx.objectStore('tasks').openCursor();
   cur.onerror=()=>fail(cur.error);
   cur.onsuccess=()=>{
    const c=cur.result;
    if(!c){finish();return;}
    records.push(c.value);c.continue();
   };
  });
  if(snapshot.meta.ink?.resources)await inkVerifyResourceSet(snapshot.meta.ink.versions,snapshot.meta.ink.resources);
  return {records:await bankHydrateSet(snapshot),meta:snapshot.meta};
 }
 // A protective generation is discovered only through the durable chain.
 // Do not open user-supplied DB names, create missing files, or mutate it.
 async _archiveProtected(name=null){
  if(!this.experimentalCompactRecovery)throw new BankStorageError('Только испытательная база','ARCHIVE_DISABLED');
  const open=name=>new Promise((resolve,reject)=>{
   const q=this.factory.open(name,6);
   q.onupgradeneeded=()=>q.transaction.abort();
   q.onerror=()=>reject(q.error);q.onsuccess=()=>resolve(q.result);
  });
  const result=[],seen=new Set();let current=this.dbName,parent=null;
  for(;;){
   if(seen.has(current))throw new BankStorageError('Цикл поколений','RESTORE_POINTER');
   seen.add(current);const db=await open(current);bankGenerationReadOnly.add(db);
   let retained=false;
   try{
    const read=key=>bankRequest(db.transaction('meta').objectStore('meta').get(key));
    if(parent){const p=(await read(BANK_ARCHIVE_PARENT))?.value;if(p?.name!==parent.name||p.token!==parent.token)throw new BankStorageError('Повреждён указатель поколения','RESTORE_POINTER');}
    const next=(await read(BANK_ARCHIVE_NEXT))?.value;if(!next)break;
    if(!bankGenerationName(this.dbName,next.name))throw new BankStorageError('Повреждён указатель поколения','RESTORE_POINTER');
    const info=await bankTransaction(db,['meta','tasks'],'readonly',(tx,set,fail)=>{
     const m=tx.objectStore('meta'),count=tx.objectStore('tasks').count(),draft=m.getAll(IDBKeyRange.bound('inkRecoveryInfo:','inkRecoveryInfo;')),seq=m.get('sequence'),bank=m.get('inkBank');
     for(const q of [count,draft,seq,bank])q.onerror=()=>fail(q.error);
     bank.onsuccess=()=>set({name:current,protectedAt:next.at,tasks:count.result,drafts:draft.result.map(r=>r.value),sequence:seq.result?.value??0,bankId:bank.result?.value??null});
    });
    if(name===current){
     const readOnly=new BankRepository({indexedDB:this.factory,dbName:this.dbName,experimentalCompactRecovery:true,productionIntegration:this.productionIntegration,normalize:this.normalize,legacyStorage:{getItem(){return null;}}});
     readOnly.db=db;retained=true;return {repo:readOnly,info};
    }
    result.push(info);parent={name:current,token:next.token};current=next.name;
   }finally{if(!retained)db.close();}
  }
  if(name!==null)throw new BankStorageError('Защитная копия не найдена','ARCHIVE_NOT_FOUND');
  return result.reverse();
 }
 async listProtectiveSnapshots(){await this.open();return this._archiveProtected();}
 async exportProtectiveSnapshot(name,options={}){
  const {repo}=await this._archiveProtected(name);
  try{return await bankZipExport(repo,options);}finally{await repo.close();}
 }
 async readProtectiveDraft(name,id){
  const {repo}=await this._archiveProtected(name);
  try{return await repo.readInkRecovery(id);}finally{await repo.close();}
 }
 async listArchiveTemporaryFiles(){return bankZipTemporaryList(this);}
 async openArchiveTemporaryFile(name){return bankZipTemporaryOpen(this,name);}
 async downloadArchiveTemporaryFile(name,options={}){return bankZipTemporaryDownload(this,name,options);}
 async removeArchiveTemporaryFile(name,options={}){return bankZipTemporaryRemove(this,name,options);}
 async listDetachedArchiveCandidates(){
  await this.open();
  if(!this.experimentalCompactRecovery||typeof this.factory.databases!=='function')throw new BankStorageError('Браузер не предоставляет перечень баз','ARCHIVE_UNSUPPORTED');
  const reachable=new Set([this.dbName,this._db().name,...(await this._archiveProtected()).map(x=>x.name)]);
  // Observation only: a concurrent operation could still own an unreachable
  // candidate. Never delete on the basis of enumeration.
  return (await this.factory.databases()).filter(x=>bankGenerationName(this.dbName,x.name)&&!reachable.has(x.name)).map(x=>({name:x.name,version:x.version,status:'unlinked-or-in-progress'}));
 }
 async exportZip64(options={}){return bankZipExport(this,options);}
 async verifyZip64(file,options={}){return bankZipInspect(this,file,options);}
 async restoreZip64(file,inspection,options={}){return bankZipRestore(this,file,inspection,options);}
 async createVerifiedBackup({signal,onProgress}={}){
  await this.open();
  if(signal?.aborted)throw new BankStorageError('Создание копии отменено','BACKUP_CANCELLED');
  onProgress?.('Чтение согласованного снимка IndexedDB…');
  const snapshot=await this._captureBackupSnapshot();
  onProgress?.('Расчёт SHA-256 и проверка архива…');
  const archive=await createBankBackupV3(snapshot,{signal});
  onProgress?.('Проверка SHA-256 завершена');
  return archive;
 }
 /** Preview verification never writes to IDB. Replaces a prior uncommitted plan. */
 async inspectRestore(input,{signal}={}){
  await this.open();
  this._restorePlan=null;
  const checked=await verifyBankBackupV3(input,{signal});
  // The ordinary data normalizer validates QWORK content but MUST NOT
  // change what is restored. Persist the original, complete record unchanged.
  for(const r of checked.archive.records){
   const clean=this._clean(r);
   if(bankStableJSON(clean.task)!==bankStableJSON(qwComparableTask(r.task)))
    throw new BankStorageError('Нормализация меняет исходное содержание задания; восстановление запрещено','RESTORE_CONTENT');
  }
  const legacy=checked.archive.meta;
  if(legacy.legacyMigration?.state==='complete'&&
    (bankHash(legacy.legacyBackup?.raw||'')!==legacy.legacyBackup?.hash||
     legacy.legacyMigration.hash!==legacy.legacyBackup.hash))
   throw new BankStorageError('Исходная копия миграции повреждена','RESTORE_LEGACY');
  await bankAssetPrepareMany(checked.archive.records);
  const before=await this._captureBackupSnapshot();
  const token=bankIdentity();
  this._restorePlan={token,archive:structuredClone(checked.archive),before};
  return {token,createdAt:checked.createdAt,count:checked.count,version:checked.version,
   schema:checked.schema,sequence:checked.sequence,sha256:checked.sha256,
   bytes:checked.bytes,currentCount:before.records.length,
   mode:before.records.length||before.meta.ink?'replace':'empty'};
 }
 cancelRestore(){this._restorePlan=null;}
 /** Single IndexedDB readwrite transaction: compare old complete snapshot,
  * clear/rebuild tasks, replace numbering and migration metadata, or abort all.
  * No deletion occurs before input SHA-256/structure/QWORK validation. */
 async restoreVerifiedBackup({token,mode,signal,_injectAfterWrites}={}){
  await this.open();
  const plan=this._restorePlan;
  if(!plan||plan.token!==token)
   throw new BankStorageError('Предварительная проверка архива не найдена; проверьте файл заново','RESTORE_NOT_INSPECTED');
  if(!['empty','replace'].includes(mode))
   throw new BankStorageError('Укажите способ восстановления','RESTORE_MODE');
  if(mode==='empty'&&(plan.before.records.length||plan.before.meta.ink))
   throw new BankStorageError('Банк не пуст. Требуется явное подтверждение замены','RESTORE_NOT_EMPTY');
  const validated=await verifyBankBackupV3(plan.archive,{signal});
  if(signal?.aborted)throw new BankStorageError('Восстановление отменено','RESTORE_CANCELLED');
  const expected=plan.before;
  const archived=validated.archive,packed=await bankAssetPrepareMany(archived.records);
  // Preserve all current resources in v6 until separate verified GC. Read
  // protected checkpoints before restore and compare exact envelopes inside
  // the write transaction so a concurrent checkpoint cannot be overwritten.
  let protectedDrafts=null;
  const draftRange=()=>IDBKeyRange.bound('inkRecovery:','inkRecovery;');
  if(this.experimentalCompactRecovery){
   protectedDrafts=await bankTransaction(this._db(),'meta','readonly',(tx,set,fail)=>{const r=tx.objectStore('meta').getAll(draftRange());r.onsuccess=()=>set(r.result);r.onerror=()=>fail(r.error);});
   for(const m of protectedDrafts){
    const data=await this.readInkRecovery(m.key.slice('inkRecovery:'.length));
    if(!data||data.token!==m.value.token)throw Error('Черновик изменился во время проверки восстановления');
   }
  }
  if(signal?.aborted)throw new BankStorageError('Восстановление отменено','RESTORE_CANCELLED');
  await bankTransaction(this._db(),['tasks','meta',BANK_ASSET_STORE,INK_VECTOR_STORE],'readwrite',(tx,set,fail)=>{
   const store=tx.objectStore('tasks'),meta=tx.objectStore('meta');
   const cancelled=()=>fail(new BankStorageError('Восстановление отменено','RESTORE_CANCELLED'));
   if(signal){
    signal.addEventListener('abort',cancelled,{once:true});
    tx.addEventListener('complete',()=>signal.removeEventListener('abort',cancelled),{once:true});
    tx.addEventListener('abort',()=>signal.removeEventListener('abort',cancelled),{once:true});
    if(signal.aborted){cancelled();return;}
   }
   // Serialize writer and restore in one transaction; compare every prior row
   // and metadata against the inspected snapshot to reject changes from tabs.
   let index=0;const readAssets=new Map(),urls=new Map();
   const cursor=store.openCursor();
   cursor.onerror=()=>fail(cursor.error);
   cursor.onsuccess=()=>{
    const c=cursor.result;
    if(c){
     bankAssetCollect(tx,[c.value],assets=>{
      const current=bankAssetUnpack(c.value,assets,urls);
      if(index>=expected.records.length||bankStableJSON(current)!==bankStableJSON(expected.records[index++])){
       fail(new BankStorageError('Банк изменился после проверки архива. Проверьте архив заново.','RESTORE_CONFLICT'));return;
      }
      c.continue();
     },fail,readAssets);return;
    }
    if(index!==expected.records.length){
     fail(new BankStorageError('Количество записей изменилось','RESTORE_CONFLICT'));return;
    }
    bankReadCompleteInkArchive(tx,ink=>compareMetadata(ink),fail);
    const compareMetadata=ink=>{
    const values={};
    const names=['sequence','legacyMigration','legacyBackup','organization'];
    let left=names.length;
    for(const key of names){
     const req=meta.get(key);
     req.onerror=()=>fail(req.error);
     req.onsuccess=()=>{
      values[key]=key==='sequence'?Number(req.result?.value)||0:req.result||null;
      if(!--left){
       const current={sequence:values.sequence,legacyMigration:values.legacyMigration,legacyBackup:values.legacyBackup};
       if(values.organization)current.organization=values.organization.value;
       if(ink)current.ink=ink;
       if(bankStableJSON(current)!==bankStableJSON(expected.meta)){
        fail(new BankStorageError('Метаданные банка изменились в другом окне','RESTORE_CONFLICT'));return;
       }
       const apply=()=>{try{
        store.clear();if(tx.objectStoreNames.contains(BANK_INK_CATALOGUE))tx.objectStore(BANK_INK_CATALOGUE).clear();
        // Never clear resource stores with reference-only checkpoints.
        // Old unreferenced assets remain until explicit verified GC.
        if(!protectedDrafts){tx.objectStore(BANK_ASSET_STORE).clear();tx.objectStore(INK_VECTOR_STORE).clear();}
        meta.delete(bankInkRange());meta.delete('inkBank');
        if(archived.meta.ink){
         meta.put({key:'inkBank',value:archived.meta.ink.bankId});
         for(const record of archived.meta.ink.versions)meta.add({key:bankInkKey(record.generation,record.revision),value:record});
        }
        // Deduplicate task and Ink raster writes before queueing store.add.
        for(const e of archived.meta.ink?.resources||[]){
         if(e.ref.kind==='raster'){
          const a=inkResourceStorage(e),prior=packed.assets.get(a.key);
          if(prior&&bankAssetB64(new Uint8Array(prior.bytes))!==e.data)throw Error('Коллизия ресурса при восстановлении');
          packed.assets.set(a.key,a);
         }else if(protectedDrafts)bankInkWriteResources(tx,[e],fail);
         else tx.objectStore(INK_VECTOR_STORE).add(inkResourceStorage(e));
        }
        bankAssetWriteSet(tx,packed.assets,fail);
        let writes=0;
        for(const record of packed.records){
         if(signal?.aborted){cancelled();return;}
         store.add(record);bankCatalogueWrite(tx,record);
         writes++;
         if(Number.isInteger(_injectAfterWrites)&&writes===_injectAfterWrites){
          fail(new BankStorageError('Сбой во время восстановления (тест)','RESTORE_INJECTED'));return;
         }
        }
        if(archived.meta.organization)meta.put({key:'organization',value:archived.meta.organization});else meta.delete('organization');
        meta.put({key:'sequence',value:archived.meta.sequence});
        meta.put({key:'assetMigration',state:'complete'});
        const marker=archived.meta.legacyMigration||
         {key:'legacyMigration',state:'none',createdAt:new Date().toISOString()};
        meta.put({...marker,key:'legacyMigration'});
        if(archived.meta.legacyBackup)meta.put({...archived.meta.legacyBackup,key:'legacyBackup'});
        else meta.delete('legacyBackup');
        meta.put({key:'lastRestore',at:new Date().toISOString(),count:archived.count,sha256:archived.manifest.sha256});
        set({count:archived.count,sequence:archived.meta.sequence});
       }catch(error){fail(error);}};
       if(protectedDrafts){
        const req=meta.getAll(draftRange());
        req.onerror=()=>fail(req.error);req.onsuccess=()=>{try{
         if(bankStableJSON(req.result)!==bankStableJSON(protectedDrafts))throw Error('Черновики изменились после проверки восстановления');
         apply();
        }catch(e){fail(e);}};
       }else apply();
      }
     };
    }
    };
   };
  });
  this.migration=archived.meta.legacyMigration||{state:'none'};this.assetMigrationError=null;
  this._restorePlan=null;
  // Post-commit exhaustive check, not a claim of cross-storage atomicity.
  const after=await this._captureBackupSnapshot();
  if(after.records.length!==archived.records.length||
   bankStableJSON(after.records.slice().sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0))!==
   bankStableJSON(archived.records.slice().sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0))||
   bankStableJSON(after.meta.ink||null)!==bankStableJSON(archived.meta.ink||null)||
   bankStableJSON(after.meta.organization||null)!==bankStableJSON(archived.meta.organization||null)||after.meta.sequence!==archived.meta.sequence||
   (archived.meta.legacyMigration?
    bankStableJSON(after.meta.legacyMigration)!==bankStableJSON(archived.meta.legacyMigration):
    after.meta.legacyMigration?.state!=='none')||
   bankStableJSON(after.meta.legacyBackup)!==bankStableJSON(archived.meta.legacyBackup||null))
   throw new BankStorageError('Контроль после записи не совпал. Не считайте восстановление успешным.','RESTORE_VERIFY');
  return {restored:archived.count,sequence:archived.meta.sequence,verified:true};
 }

 async exportBank(){
  const items=(await this._captureBackupSnapshot()).records.map(bankPortable);
  if(items.some(e=>e.bankNumber>BANK_LEGACY_NUMBER_LIMIT))throw new BankStorageError('QWBANK прежних версий не поддерживает номера выше 99999','LEGACY_NUMBER_LIMIT');
  if(items.length>20000)throw new BankStorageError('QWBANK прежних версий допускает не более 20000 заданий','BAD_EXPORT');
  if(items.some(e=>e.task.illustrations?.length||e.task.type==='matching'))return {format:'quantum-work-bank',version:4,schema:1,count:items.length,checksum:bankHash(JSON.stringify(items)),items};
  if(items.length<=500)return {format:'quantum-work-bank',version:1,items};
  // QWBANK v2 is the preliminary large-bank interchange format. A complete
  // binary-attachment backup with cryptographic manifest belongs to TASK166.4.
  return {format:'quantum-work-bank',version:2,schema:1,
   count:items.length,checksum:bankHash(JSON.stringify(items)),items};
 }
 /** Mark-and-sweep: the reference scan and deletion share one write transaction. */
 async assetDiagnostics({clean=false,signal}={}){
  const names=['tasks','meta',BANK_ASSET_STORE,INK_VECTOR_STORE];
  const snapshot=(tx,done,fail)=>{
   const data={};let remaining=names.length;
   for(const name of names){
    const req=tx.objectStore(name).getAll();req.onerror=()=>fail(req.error);
    req.onsuccess=()=>{try{data[name]=req.result;if(!--remaining)done(data);}catch(e){fail(e);}};
   }
  };
  const before=await bankTransaction(this._db(),names,'readonly',(tx,set,fail)=>snapshot(tx,set,fail));
  const rasters=new Map(before[BANK_ASSET_STORE].map(a=>[a.key,a])),vectors=new Map(before[INK_VECTOR_STORE].map(a=>[a.key,a]));
  // The full hash pass runs outside the transaction; the write pass compares
  // all original bytes and metadata before deleting anything.
  await bankAssetVerifyMap(rasters);
  const history=before.meta.filter(m=>m.key.startsWith('ink:')),bank=before.meta.find(m=>m.key==='inkBank')?.value;
  const versions=history.map(m=>m.value);
  for(const m of history){if(!bank||m.value.bankId!==bank||m.key!==bankInkKey(m.value.generation,m.value.revision))throw Error('Повреждён индекс истории Ink');await InkContract.verify(m.value);}
  if(this.experimentalCompactRecovery)for(const m of before.meta){
   if(m.key.startsWith('inkRecovery:')&&m.value?.format==='refs-v1'){
    const id=m.key.slice('inkRecovery:'.length),draft=await bankCompactRecovery(id,m.value);
    if(bankStableJSON(before.meta.find(x=>x.key===bankRecoveryInfoKey(id))?.value)!==bankStableJSON(m.value.info))throw Error('Индекс черновика не соответствует манифесту');
    versions.push(draft.inkDraft.record);
   }
  }
  const refs=inkArchiveRefs(versions),entries=[];
  for(const ref of refs.values())entries.push(inkPortableResource(ref,(ref.kind==='raster'?rasters:vectors).get(ref.key)));
  await inkVerifyResourceSet(versions,entries);
  // Verify orphan vector records too, so corruption never triggers cleanup.
  for(const [key,a] of vectors)if(!refs.has(key))await inkVerifyResource({ref:a.ref,data:a.data});
  const used=new Set(refs.keys());
  const report={count:rasters.size+vectors.size,bytes:0,references:0,orphans:0,orphanBytes:0,deleted:0,inline:0};
  for(const r of before.tasks){
   if(r.task?.image)report.inline++;
   for(const ref of [...(r.imageAsset?[r.imageAsset]:[]),...bankExtraRefs(r)]){
    bankAssetValidate(rasters.get(ref.key),ref);used.add(ref.key);report.references++;
   }
  }
  for(const a of versions)for(const page of a.ink.pages)for(const s of page.strokes)if(s.tool==='image')report.references++;
  const orphans=[];
  for(const [store,map] of [[BANK_ASSET_STORE,rasters],[INK_VECTOR_STORE,vectors]])for(const [key,a] of map){
   const size=store===BANK_ASSET_STORE?a.size:a.ref.size;report.bytes+=size;
   if(!used.has(key)){report.orphans++;report.orphanBytes+=size;orphans.push([store,key]);}
  }
  if(signal?.aborted)throw new BankAssetError('Очистка отменена','ASSET_CANCELLED');
  if(!clean)return report;
  return bankTransaction(this._db(),names,'readwrite',(tx,set,fail)=>{
   const abort=()=>fail(new BankAssetError('Очистка отменена','ASSET_CANCELLED'));
   if(signal){signal.addEventListener('abort',abort,{once:true});for(const event of ['complete','abort'])tx.addEventListener(event,()=>signal.removeEventListener('abort',abort),{once:true});if(signal.aborted){abort();return;}}
   snapshot(tx,current=>{
    const same=(a,b)=>a.length===b.length&&a.every((x,i)=>bankStableJSON(x)===bankStableJSON(b[i]));
    const sameRaster=(a,b)=>a.length===b.length&&a.every((x,i)=>{
     const y=b[i],{bytes:xb,...xm}=x,{bytes:yb,...ym}=y;
     const xx=new Uint8Array(xb),yy=new Uint8Array(yb);
     return bankStableJSON(xm)===bankStableJSON(ym)&&xx.length===yy.length&&xx.every((v,j)=>v===yy[j]);
    });
    // The guard itself rotates the stamp in this transaction. Compare the
    // pre-write token, plus every original domain row and resource byte.
    const originalStamp=before.meta.find(x=>x.key===BANK_ARCHIVE_STAMP)?.value??null;
    const tokenConflict=bankGenerationManaged(this._db())&&bankGenerationPriorToken.get(tx)!==originalStamp;
    const domain=rows=>rows.filter(x=>x.key!==BANK_ARCHIVE_STAMP);
    if(tokenConflict||!same(current.tasks,before.tasks)||!same(domain(current.meta),domain(before.meta))||!same(current[INK_VECTOR_STORE],before[INK_VECTOR_STORE])||!sameRaster(current[BANK_ASSET_STORE],before[BANK_ASSET_STORE]))
     throw new BankAssetError('Банк изменился во время проверки; повторите диагностику','ASSET_CONFLICT');
    for(const [store,key] of orphans){if(signal?.aborted){abort();return;}tx.objectStore(store).delete(key);report.deleted++;}
    set(report);
   },fail);
  });
 }
 async getStatistics(){
  const [count,migration,backup]=await Promise.all([
   bankTransaction(this._db(),'tasks','readonly',(tx,set,fail)=>{const r=tx.objectStore('tasks').count();r.onsuccess=()=>set(r.result);r.onerror=()=>fail(r.error);}),
   this._meta('legacyMigration'),this._meta('lastBackup')]);
  let estimatedBytes=null;
  try{estimatedBytes=(await navigator.storage?.estimate?.())?.usage??null;}catch{}
  return {count,estimatedBytes,lastBackupAt:backup?.at||null,
   migration:migration?.state||'none',assetMigrationError:this.assetMigrationError,migrationWarning:this.migrationWarning,storage:'IndexedDB'};
 }
 async close(){if(this._opening)await this._opening;if(this.db){this.db.close();this.db=null;}}
}
function createBankRepository(options){return new BankRepository(options);}
export {BANK_DB_NAME,BANK_DB_VERSION,BANK_LEGACY_KEY,BANK_PAGE_LIMIT,
 BankStorageError,BankRepository,createBankRepository,bankSignature,bankSearchMatch,bankExactNumber,bankSearchInput,bankRecoveryEnvelope,bankRecoveryDecode,bankCompactEnvelope,bankCompactRecovery,bankRecoveryValidate,bankRequest,bankTransaction,bankCatalogueWrite,bankCatalogueEntry,bankInkKey,bankGenerationCancel,bankRecoveryInfoKey,bankHash};
