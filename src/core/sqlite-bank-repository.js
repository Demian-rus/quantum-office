import {bankRecoveryEnvelope,bankRecoveryDecode,bankCompactEnvelope,bankCompactRecovery,bankRecoveryValidate} from './bank-repository.js';
import {bankAssetB64,bankAssetSHA} from './bank-assets.js';
import {inkVerifyResourceSet,inkVerifyResource,inkArchiveRefs,inkResourceEqual,inkIsBlob} from './ink/image-resources.js';
import {qwComparableTask} from './work-classification.js';
/* TASK166.4 — native IPC adapter, sharing QWORK/backup validators. */
const qoNativeDesktop=typeof document!=='undefined'&&!!document.querySelector('meta[name="quantum-office-native"]');
async function qoNativeInvoke(command,args={}){
 const invoke=globalThis.__TAURI__?.core?.invoke;
 if(typeof invoke!=='function')throw new BankStorageError('Нативный интерфейс SQLite недоступен. Переключение на IndexedDB запрещено.','NATIVE_UNAVAILABLE');
 try{return await invoke(command,args);}catch(e){const message=typeof e==='string'?e:e?.message||String(e);throw new BankStorageError(message,message.split(':')[0]||'SQLITE_ERROR');}
}
class SQLiteBankRepository{
 constructor({normalize=e=>e}={}){this.normalize=normalize;this.db=null;this._opening=null;this._restorePlan=null;this.legacyStorage=null;this.assetMigrationError=null;this.storage='SQLite';this.binaryInk=false;this.compactRecovery=false;this.archiveEnabled=false;this.indexedInkCatalogue=false;this.archiveEpoch=null;this.transportMetrics={written:0,read:0,frames:0,reused:0};}
 async _call(operation,payload={},signal,onProgress){
  if(signal?.aborted)throw new BankStorageError('Операция отменена','CANCELLED');
  const requestId=bankIdentity(),abort=()=>void qoNativeInvoke('bank_cancel',{requestId}).catch(()=>{});
  signal?.addEventListener('abort',abort,{once:true});
  if(this.compactRecovery&&operation!=='open')payload={...payload,archiveEpoch:this.archiveEpoch};
  let unlisten;
  try{
   if(onProgress&&operation.startsWith('zip_'))unlisten=await globalThis.__TAURI__.event.listen('qo-archive-progress',event=>{if(event.payload?.requestId===requestId)onProgress(event.payload);});
   bankGenerationCancel(signal);
   return await qoNativeInvoke('bank_command',{operation,payload,requestId});
  }finally{unlisten?.();signal?.removeEventListener('abort',abort);}
 }
 async open(){if(this.db)return this;if(this._opening)return this._opening;
  this._opening=(async()=>{const info=await this._call('open');this.binaryInk=info.binaryInk===true;this.compactRecovery=info.compactRecovery===true;this.archiveEnabled=info.archiveEnabled===true;this.indexedInkCatalogue=info.indexedInkCatalogue===true;this.archiveEpoch=info.archiveEpoch??null;this.db=true;return this;})();
  try{return await this._opening;}finally{this._opening=null;}}
 async close(){if(this._opening)await this._opening;this.db=null;this._restorePlan=null;}
 async _run(operation,payload={},signal,onProgress){await this.open();return this._call(operation,payload,signal,onProgress);}
 getLegacyRecovery(){return null;}
 async _clean(input,validateAssets=true){
  const normalized=this.normalize(structuredClone(input));
  if(!normalized||!normalized.task||typeof normalized.task.prompt!=='string'||typeof normalized.id!=='string'||!normalized.id.trim()||normalized.id.length>80)throw new BankStorageError('Некорректная запись','INVALID_RECORD');
  const record=bankPortable(normalized);record.type=record.task.type;
  if(input.examYears!==undefined)record.examYears=bankValidateExamYears({...record,examYears:input.examYears});
  else if(record.examYears!==undefined)record.examYears=bankValidateExamYears(record);
  if(validateAssets)await bankAssetPrepareMany([record]);return record;
 }
 async getTask(id){return (await this._run('get',{id:String(id)}))??undefined;}
 async _prepareCatalogueFilter(filters,options={}){
  if(!this.indexedInkCatalogue||!filters.inkReady||filters.inkReady==='all')return;
  const number=bankExactNumber(filters);
  if(number===null){await this.rebuildInkCatalogue(options);return;}
  const id=await this._run('number_target',{number});if(id!==null)await this.inkReadiness([id],options);
 }
 async rebuildInkCatalogue({signal,onProgress}={}){
  await this.open();if(!this.indexedInkCatalogue)return;
  let done=0;
  for(;;){
   bankGenerationCancel(signal);
   const ids=await this._run('ink_catalogue_unknown',{},signal);if(!ids.length)return;
   const states=await this.inkReadiness(ids,{signal});
   if(ids.some(id=>states[id]==='unknown'))throw new BankStorageError('Банк изменился во время проверки решений. Повторите поиск.','REVISION_CONFLICT');
   done+=ids.length;onProgress?.({stage:'catalogue-rebuild',done,total:null});
  }
 }
 async inkReadiness(ids,{signal}={}){
  await this.open();
  if(this.indexedInkCatalogue){
   const result=Object.create(null);
   for(let offset=0;offset<ids.length;){
    bankGenerationCancel(signal);
    const rows=await this._run('ink_catalogue_probe',{ids:ids.slice(offset,offset+64)},signal);
    if(!rows.length)throw Error('Пустой пакет проверки каталога');
    const proofs=[];
    for(const row of rows){
     bankGenerationCancel(signal);
     if(row.state){result[row.id]=row.state;continue;}
     const {entry,pin,bankId,stamp}=row;
     let attachmentHash=null,conditionHash=null;
     if(pin&&bankId&&pin.bankId===bankId&&pin.taskId===entry.id&&pin.born===entry.createdAt&&pin.generation===entry.inkGeneration&&pin.revision===entry.inkRevision){
      let valid=false;try{await InkContract.verify(pin);valid=true;}catch{}
      if(valid){
       attachmentHash=pin.sha256;
       if(pin.ink.pages.some(p=>p.strokes.length))conditionHash=await InkContract.digest(InkContract.condition(entry.task));
      }
     }
     proofs.push({id:row.id,stamp,revision:entry.revision,born:entry.createdAt,
      inkGeneration:entry.inkGeneration||null,inkRevision:entry.inkRevision||null,attachmentHash,conditionHash});
    }
    if(proofs.length)Object.assign(result,await this._run('ink_catalogue_publish_batch',{entries:proofs},signal));
    offset+=rows.length;
   }return result;
  }
  const result=Object.create(null);for(let offset=0;offset<ids.length;offset+=8){
   const rows=await this._run('ink_readiness',{ids:ids.slice(offset,offset+8)});
   for(const {id,entry,ink} of rows)result[id]=await bankInkReadiness(entry,ink);
  }return result;
 }
 async _binaryCall(operation,payload,tokens=[],signal){
  if(signal?.aborted)throw new BankStorageError('Операция отменена','CANCELLED');
  const requestId=bankIdentity(),abort=()=>void qoNativeInvoke('bank_cancel',{requestId}).catch(()=>{});
  signal?.addEventListener('abort',abort,{once:true});
  if(this.compactRecovery)payload={...payload,archiveEpoch:this.archiveEpoch};
  try{return await qoNativeInvoke('bank_binary_command',{operation,payload,tokens,requestId});}
  finally{signal?.removeEventListener('abort',abort);}
 }
 async _binaryWrite(operation,payload,part,signal){
  const stage=(operation,payload={})=>qoNativeInvoke('bank_binary_stage',{operation,payload}),tokens=[],wire=[];
  try{
   for(const resource of part.resources){
    signal?.throwIfAborted();const ref=resource.ref;
    if(ref.kind!=='raster'){wire.push(resource);continue;}
    const begin=await stage('begin',{ref});wire.push({ref});
    if(begin.existing){this.transportMetrics.reused++;continue;}
    tokens.push(begin.token);
    const blob=inkIsBlob(resource.data)?resource.data:null,raw=blob?null:atob(resource.data),chunk=begin.chunkBytes;
    const total=blob?blob.size:raw.length;
    for(let offset=0;offset<total;offset+=chunk){
     signal?.throwIfAborted();const length=Math.min(chunk,total-offset),frame=new Uint8Array(24+length);
     frame.set(begin.token.replaceAll('-','').match(/../g).map(v=>parseInt(v,16)));new DataView(frame.buffer).setBigUint64(16,BigInt(offset),true);
     if(blob)frame.set(new Uint8Array(await blob.slice(offset,offset+length).arrayBuffer()),24);
     else for(let i=0;i<length;i++)frame[24+i]=raw.charCodeAt(offset+i);
     const ack=await qoNativeInvoke('bank_binary_chunk',frame);
     if(ack!==offset+length)throw Error('Неполная запись ресурса Ink');
     this.transportMetrics.written+=frame.length;this.transportMetrics.frames++;
    }
    await stage('finish',{token:begin.token});
   }
   signal?.throwIfAborted();
   return await this._binaryCall(operation,part===payload?{...payload,resources:wire}:{...payload,inkDraft:{...part,resources:wire}},tokens,signal);
  }finally{for(const token of tokens)await stage('cancel',{token}).catch(()=>{});}
 }
 async readInk(id,{binaryResources=false}={}){
  await this.open();
  const {entry,bank,ink,resources=[]}=this.binaryInk?await this._binaryCall('ink_read_refs',{id}):await this._run('ink_read',{id});
  if(this.binaryInk)await this._readBinaryResources(resources,binaryResources);
  const result=await bankInkSession(entry,bank,ink);
  if(ink?.version===3)await inkVerifyResourceSet([ink],resources);
  return {...result,resources};
 }
 async _readBinaryResources(resources,binaryResources=false){
  for(const resource of resources){
   const ref=resource.ref;if(ref.kind!=='raster')continue;
   const data=binaryResources?null:new Uint8Array(ref.size),parts=binaryResources?[]:null;
   for(let offset=0;offset<ref.size;offset+=256*1024){
    const bytes=Math.min(256*1024,ref.size-offset),raw=await qoNativeInvoke('bank_binary_read',{reference:ref,offset,bytes});
    if(!(raw instanceof ArrayBuffer)&&!ArrayBuffer.isView(raw))throw Error('Ожидался бинарный ресурс Ink');
    const chunk=raw instanceof ArrayBuffer?new Uint8Array(raw):new Uint8Array(raw.buffer,raw.byteOffset,raw.byteLength);
    if(chunk.length!==bytes)throw Error('Неполное чтение ресурса Ink');
    if(parts)parts.push(chunk);else data.set(chunk,offset);
    this.transportMetrics.read+=chunk.length;
   }
   if(parts){
    // The caller verifies the complete immutable Blob before it is returned.
    // Avoid hashing an extra full contiguous copy here.
    resource.data=new Blob(parts,{type:ref.mime});
   }else{
    if(await bankAssetSHA(data)!==ref.sha256)throw Error('Контрольная сумма ресурса Ink не совпадает');
    resource.data=bankAssetB64(data);
   }
  }
  return resources;
 }
 async saveInk(record,expected,previousHash=null,resources=[],{signal}={}){
  await InkContract.verify(record);await inkVerifyResourceSet([record],resources);
  const {sha256,...body}=record;
  await this.open();const payload={canonical:InkContract.canonical(body),sha256,previousHash,revision:expected,resources,now:new Date().toISOString()};
  return this.binaryInk?this._binaryWrite('ink_save',payload,payload,signal):this._run('ink_save',payload,signal);
 }
 async coverageRows(){return this._run('coverage');}
 async organization(){return await this._run('organization')||bankEmptyOrganization();}
 async saveOrganization(before,value){bankOrganization(value);return this._run('save_organization',{before,value});}
 async summariesById(ids){return this._run('summaries',{ids});}
 async snapshotMetadata(){return this._run('metadata');}
 async listTasks(filters={},pagination={}){await this.open();await this._prepareCatalogueFilter(filters,pagination);return this._run('list',{filters:{...filters,examYear:bankYearFilter(filters.examYear)},offset:Math.max(0,Math.floor(Number(pagination.offset)||0)),limit:Math.min(BANK_PAGE_LIMIT,Math.max(1,Math.floor(Number(pagination.limit)||30))),includeImages:pagination.includeImages!==false,...(pagination.descending===true?{descending:true}:{})});}
 async listFacets(fields=['topic','subtopic','year']){return this._run('facets',{fields});}
 async currentInkIdentity(){return await this._run('ink_identity')||null;}
 async draftInkIdentity(){return await this.currentInkIdentity()||bankIdentity();}
 async listInkRecoveries(){return this._run('ink_recovery_list');}
 async readInkRecovery(id,{binaryResources=false}={}){
  await this.open();
  if(!this.compactRecovery)return bankRecoveryDecode(id,await this._run('ink_recovery_read',{id}));
  const snapshot=this.binaryInk?await this._binaryCall('ink_recovery_read_parts',{id}):await this._run('ink_recovery_read_parts',{id});
  if(!snapshot)return null;
  if(snapshot.envelope.format!=='refs-v1')return bankRecoveryDecode(id,snapshot.envelope);
  const data=await bankCompactRecovery(id,snapshot.envelope);
  data.inkDraft.resources=this.binaryInk?await this._readBinaryResources(snapshot.resources,binaryResources):snapshot.resources;
  await bankRecoveryValidate(id,data);return {...data,token:snapshot.envelope.token};
 }
 async writeInkRecovery(id,data,expected=null){
  await this.open();
  if(!this.compactRecovery){const envelope=await bankRecoveryEnvelope(id,data);return this._run('ink_recovery_write',{id,expected,envelope});}
  const envelope=await bankCompactEnvelope(id,data),refs=inkArchiveRefs([data.inkDraft.record]),resources=data.inkDraft.resources,seen=new Set();
  if(!Array.isArray(resources)||resources.length!==refs.size)throw Error('Неполный набор ресурсов черновика');
  for(const e of resources){
   if(!e.ref||seen.has(e.ref.key)||!inkResourceEqual(refs.get(e.ref.key),e.ref))throw Error('Несогласованный ресурс черновика');
   seen.add(e.ref.key);if(Object.hasOwn(e,'data'))await inkVerifyResource(e);
  }
  const payload={id,expected,envelope,resources};
  return this.binaryInk?this._binaryWrite('ink_recovery_write_compact',payload,payload):this._run('ink_recovery_write_compact',payload);
 }
 async discardInkRecovery(id,expected){return this._run('ink_recovery_discard',{id,expected});}
 async _inkDraft(record,draft){const v=await bankPrepareInkDraft(record,draft);if(!v)return null;const {sha256,...body}=v.record;return {canonical:InkContract.canonical(body),sha256,conditionHash:v.record.sourceHash,previousHash:v.previousHash,resources:v.resources};}
 async createTask(input,{inkDraft=null,signal}={}){const record=await this._clean({...input,id:input.id||bankIdentity()});await this.open();const payload={record,inkDraft:await this._inkDraft(record,inkDraft),now:new Date().toISOString()};return this.binaryInk&&payload.inkDraft?this._binaryWrite('create',payload,payload.inkDraft,signal):this._run('create',payload,signal);}
 async updateTask(id,input,revision,{confirmExamReset=false,inkDraft=null,signal}={}){if(!Number.isInteger(revision))throw new BankStorageError('Требуется revision','REVISION_CONFLICT');const record=await this._clean({...input,id});await this.open();const payload={record,inkDraft:await this._inkDraft(record,inkDraft),revision,confirmExamReset,now:new Date().toISOString()};return this.binaryInk&&payload.inkDraft?this._binaryWrite('update',payload,payload.inkDraft,signal):this._run('update',payload,signal);}
 async listYearTargets(filters={}){await this.open();await this._prepareCatalogueFilter(filters);return this._run('year_targets',{filters:{...filters,examYear:bankYearFilter(filters.examYear)}});}
 async updateExamYears(targets,mode,values){if(!Array.isArray(values))throw new BankStorageError('Требуется массив годов','INVALID_EXAM_YEARS');return this._run('year_update',{targets,mode,years:bankExamYears(values),now:new Date().toISOString()});}
 async updateClassification(targets,mode,values){return this._run('class_update',{targets,mode,values,now:new Date().toISOString()});}
 async deleteTask(id,revision){return this._run('delete',{id:String(id),revision:revision??null});}
 async importBank(file,{signal}={}){
  const data=typeof file==='string'?JSON.parse(file):file;
  if(!data||data.format!=='quantum-work-bank'||!Array.isArray(data.items)||![1,2,4].includes(data.version)||data.items.length>(data.version===1?500:20000))throw new BankStorageError('Требуется QWBANK v1, v2 или v4','BAD_IMPORT');
  if(data.version===4&&data.schema!==1)throw new BankStorageError('Неподдерживаемая схема QWBANK','BAD_IMPORT');
  if(data.version!==1&&(data.count!==data.items.length||data.checksum!==bankHash(JSON.stringify(data.items))))throw new BankStorageError('Контрольная сумма не совпадает','BAD_CHECKSUM');
  if(data.items.some(e=>Number(e.bankNumber)>99999))throw new BankStorageError('QWBANK прежних версий не поддерживает номера выше 99999','LEGACY_NUMBER_LIMIT');
  const records=[];for(const e of data.items){if(signal?.aborted)throw new BankStorageError('Импорт отменён','CANCELLED');records.push(await this._clean({...e,id:e.id||bankIdentity()},false));}
  await bankAssetPrepareMany(records);
  return this._run('import',{records,now:new Date().toISOString()},signal);
 }
 async _captureBackupSnapshot(){const {records,meta}=await this._run('snapshot');return {records,meta};}
 // Explicit isolated native archive path; the legacy browser/file UI remains unchanged.
 async pickZip64(purpose){return qoNativeInvoke('bank_archive_pick',{purpose,testName:null});}
 async releaseZip64(file){if(file?.selection)await qoNativeInvoke('bank_archive_release',{selection:file.selection});}
 _zipPath(file){return file?.selection?{archiveSelection:file.selection}:{name:typeof file==='string'?file:file?.name};}
 async _verifyZipModels(result,{signal,onProgress}={}){
  const token=result.semanticToken;if(!token)throw new BankStorageError(result.semanticError||'Нет кандидата семантической проверки','ARCHIVE_SEMANTIC');
  try{
   for(const kind of ['tasks','ink','vectors','drafts']){
    let after='',done=0;
    for(;;){
     bankGenerationCancel(signal);
     const page=await this._run('zip_semantic_next',{semanticToken:token,kind,after},signal);
     if(!page.items.length)break;
     for(const value of page.items){
      bankGenerationCancel(signal);
      if(kind==='tasks'){
       const clean=this.normalize(structuredClone(value));
       if(bankStableJSON(clean.task)!==bankStableJSON(qwComparableTask(value.task)))throw Error('Нормализация меняет содержание задания '+value.id);
       await bankAssetPrepareMany([value]);
      }else if(kind==='ink')await InkContract.verify(value);
      else if(kind==='vectors')await inkVerifyResource(value);
      else if(value.envelope.format==='refs-v1')await bankCompactRecovery(value.id,value.envelope);
      else await bankRecoveryDecode(value.id,value.envelope);
      done++;
     }
     if(!page.next||page.next===after)throw Error('Некорректный курсор семантической проверки');after=page.next;
     onProgress?.({stage:'semantic-'+kind,done,total:null});
    }
   }
   const {semanticToken,...verified}=result;return {...verified,semanticVerified:true};
  }finally{await this._run('zip_semantic_close',{semanticToken:token}).catch(()=>{});}
 }
 async exportZip64(file,options={}){if(!this.compactRecovery)await this.open();if(!this.compactRecovery)throw new BankStorageError("ZIP64 доступен только в испытательной схеме","ARCHIVE_DISABLED");
  const result=await this._run("zip_export",{...this._zipPath(file),semantic:true},options.signal,options.onProgress);
  try{return await this._verifyZipModels(result,options);}catch(e){throw new BankStorageError('Файл записан, но семантическая проверка не подтверждена: '+e.message,'ARCHIVE_SEMANTIC');}
 }
 async verifyZip64(file,options={}){await this.open();const r=await this._run("zip_verify",{...this._zipPath(file),semantic:true},options.signal,options.onProgress);return this._verifyZipModels(r,options);}
 async restoreZip64(file,inspection,{signal,onProgress}={}){
  if(!inspection?.verified||!inspection.semanticVerified||!inspection.manifestSha256||!inspection.liveStamp)throw new BankStorageError("Сначала проверьте ZIP64 и модели","RESTORE_NOT_INSPECTED");
  const result=await this._run("zip_restore",{...this._zipPath(file),manifestSha256:inspection.manifestSha256,liveStamp:inspection.liveStamp},signal,onProgress);
  this._restorePlan=null;
  if(result.restored===true&&result.liveStamp)this.archiveEpoch=result.liveStamp.archiveEpoch;
  if(result.status==='commit-unknown'||result.status==='committed-unverified')await this.close();
  return result;
 }
 async listProtectiveSnapshots({signal}={}){return (await this._run('zip_protect_list',{},signal)).map(s=>({...s,protectedAt:new Date(s.modifiedUnix*1000).toISOString(),tasks:s.contents?.tasks??0,drafts:s.contents?.draftInfos||[],sequence:s.contents?.sequence??0}));}
 async exportProtectiveSnapshot(snapshot,file,options={}){const r=await this._run('zip_protect_export',{snapshot,...this._zipPath(file),semantic:true},options.signal,options.onProgress);try{return await this._verifyZipModels(r,options);}catch(e){throw new BankStorageError('Файл записан, но семантическая проверка не подтверждена: '+e.message,'ARCHIVE_SEMANTIC');}}
 async readProtectiveDraft(snapshot,id,{signal}={}){
  const value=await this._run('zip_protect_draft',{snapshot,id},signal);if(!value)return null;
  if(value.envelope.format!=='refs-v1')return bankRecoveryDecode(id,value.envelope);
  const data=await bankCompactRecovery(id,value.envelope);data.inkDraft.resources=value.resources;
  await bankRecoveryValidate(id,data);return {...data,token:value.envelope.token};
 }
 async createVerifiedBackup({signal,onProgress}={}){
  onProgress?.('Чтение согласованного снимка SQLite…');const {records,meta}=await this._run('snapshot',{},signal);
  onProgress?.('Проверка SHA-256…');return createBankBackupV3({records,meta},{signal});
 }
 async inspectRestore(input,{signal}={}){
  this._restorePlan=null;const checked=await verifyBankBackupV3(input,{signal});
  for(const r of checked.archive.records){const clean=this.normalize(structuredClone(r));if(bankStableJSON(clean.task)!==bankStableJSON(qwComparableTask(r.task)))throw new BankStorageError('Нормализация меняет исходное содержание','RESTORE_CONTENT');}
  const meta=checked.archive.meta;
  if(meta.legacyMigration?.state==='complete'&&(bankHash(meta.legacyBackup?.raw||'')!==meta.legacyBackup?.hash||meta.legacyMigration.hash!==meta.legacyBackup.hash))throw new BankStorageError('Исходная копия миграции повреждена','RESTORE_LEGACY');
  await bankAssetPrepareMany(checked.archive.records);
  const before=await this._run('state',{},signal),token=bankIdentity();
  this._restorePlan={token,archive:structuredClone(checked.archive),before};
  return {token,createdAt:checked.createdAt,count:checked.count,version:checked.version,schema:checked.schema,sequence:checked.sequence,sha256:checked.sha256,bytes:checked.bytes,currentCount:before.count,mode:before.count||before.hasInk?'replace':'empty'};
 }
 cancelRestore(){this._restorePlan=null;}
 async restoreVerifiedBackup({token,mode,signal}={}){
  const plan=this._restorePlan;if(!plan||token!==plan.token)throw new BankStorageError('Сначала проверьте архив','RESTORE_NOT_INSPECTED');
  if(!['empty','replace'].includes(mode)||mode==='empty'&&(plan.before.count||plan.before.hasInk))throw new BankStorageError('Неверный режим восстановления','RESTORE_MODE');
  const {archive}=await verifyBankBackupV3(plan.archive,{signal}),{manifest,...body}=archive;
  const result=await this._run('restore',{canonical:bankStableJSON(body),sha256:manifest.sha256,generation:plan.before.generation,mode},signal);
  this._restorePlan=null;return result;
 }
 async exportBank(){const items=(await this._captureBackupSnapshot()).records.map(bankPortable);if(items.some(e=>e.bankNumber>99999))throw new BankStorageError('QWBANK прежних версий не поддерживает номера выше 99999','LEGACY_NUMBER_LIMIT');if(items.length>20000)throw new BankStorageError('QWBANK прежних версий допускает не более 20000 заданий','BAD_EXPORT');if(items.some(e=>e.task.illustrations?.length||e.task.type==='matching'))return {format:'quantum-work-bank',version:4,schema:1,count:items.length,checksum:bankHash(JSON.stringify(items)),items};return items.length<=500?{format:'quantum-work-bank',version:1,items}:{format:'quantum-work-bank',version:2,schema:1,count:items.length,checksum:bankHash(JSON.stringify(items)),items};}
 async assetDiagnostics({clean=false,signal}={}){
  if(!clean)return this._run('diagnostics',{clean},signal);
  const {records,meta,generation}=await this._run('snapshot',{},signal);
  await createBankBackupV3({records,meta},{signal});
  return this._run('diagnostics',{clean,generation},signal);
 }
 async getStatistics(){return this._run('statistics');}
 async openDataFolder(){return qoNativeInvoke('open_data_folder');}
 async nativeSnapshot(){return this._run('native_backup');}
}
function createOfficeBankRepository(options){
 if(qoNativeDesktop)return new SQLiteBankRepository(options);
 // Only a separately generated trial HTML opts in. No production DB open,
 // no legacy localStorage migration, no version change.
 if(typeof document!=='undefined'&&document.querySelector('meta[name="quantum-office-archive-trial"]'))return createBankRepository({...options,dbName:'qo-scale-compact-archive-trial-v6',experimentalCompactRecovery:true,legacyStorage:{getItem(){return null;}}});
 if(typeof document!=='undefined'&&document.querySelector('meta[name="quantum-office-storage-integration"]'))return createBankRepository({...options,productionIntegration:true});
 return createBankRepository(options);
}
async function qoNativeSave(name,blob){const bytes=new Uint8Array(await blob.arrayBuffer());return qoNativeInvoke('save_export',{name,data:bankAssetB64(bytes)});}
export {SQLiteBankRepository,createOfficeBankRepository,qoNativeDesktop,qoNativeSave};
