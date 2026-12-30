/* TASK166.2 — portable SHA-256 bank archives. No IndexedDB or UI dependencies.
   All future storage adapters (including SQLite) can use this exact format. */
import {inkVerifyResourceSet,inkArchiveRefs} from './ink/image-resources.js';
export const BANK_BACKUP_FORMAT='quantum-work-bank-backup';
export const BANK_BACKUP_VERSION=3;
export const BANK_BACKUP_MAX_RECORDS=20000;
export const BANK_BACKUP_MAX_BYTES=260_000_000;
const BANK_SERIALIZATION='sorted-json-utf8-v1';
const BANK_SHA='SHA-256';

export class BankBackupError extends Error{
 constructor(message,code='BACKUP_INVALID'){super(message);this.name='BankBackupError';this.code=code;}
}
// Missing metadata is intentionally not materialized in old backups.
export function bankExamYears(value){
 if(value===undefined)return [];
 if(!Array.isArray(value)||value.some(y=>!Number.isInteger(y)||y<1900||y>2099))throw new BankBackupError('Годы актуальности: целые числа от 1900 до 2099','INVALID_EXAM_YEARS');
 return [...new Set(value)].sort((a,b)=>a-b);
}
export function bankValidateExamYears(record){
 const years=bankExamYears(record.examYears);
 if(years.length&&!['ege','oge'].includes(record.exam))throw new BankBackupError('Выберите тип экзамена для годов актуальности','INVALID_EXAM_YEARS');
 return years;
}
export function bankChangeExamYears(record,mode,years){
 const old=bankValidateExamYears(record);
 const result=mode==='add'?bankExamYears([...old,...years]):mode==='remove'?old.filter(y=>!years.includes(y)):mode==='replace'?years:null;
 if(!result)throw new BankBackupError('Неизвестная операция актуальности','INVALID_EXAM_YEARS');
 return bankValidateExamYears({...record,examYears:result});
}
export function bankStableJSON(value){
 if(value===null)return 'null';
 if(typeof value==='string'||typeof value==='boolean')return JSON.stringify(value);
 if(typeof value==='number'){
  if(!Number.isFinite(value))throw new BankBackupError('Недопустимое число в архиве');
  return JSON.stringify(value);
 }
 if(Array.isArray(value))return '['+value.map(bankStableJSON).join(',')+']';
 if(value&&typeof value==='object'){
  const keys=Object.keys(value).sort();
  return '{'+keys.map(k=>{
   if(value[k]===undefined)throw new BankBackupError('Неопределённое поле в архиве: '+k);
   return JSON.stringify(k)+':'+bankStableJSON(value[k]);
  }).join(',')+'}';
 }
 throw new BankBackupError('Недопустимый тип значения в архиве');
}
function archiveBytes(value){
 const canonical=bankStableJSON(value),bytes=new TextEncoder().encode(canonical);
 if(bytes.byteLength>BANK_BACKUP_MAX_BYTES)
  throw new BankBackupError('Размер архива превышает 260 МБ','BACKUP_TOO_LARGE');
 return bytes;
}
async function digestBytes(bytes){
 const subtle=globalThis.crypto?.subtle;
 if(!subtle)throw new BankBackupError('Нужен доступ к Web Crypto SHA-256. Используйте локальный HTML через безопасный origin.','SHA256_UNAVAILABLE');
 const hash=new Uint8Array(await subtle.digest(BANK_SHA,bytes));
 return Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('');
}
export function bankOrganization(value){
 const validIds=a=>Array.isArray(a)&&a.length<=20000&&a.every(id=>typeof id==='string'&&id.length>0&&id.length<=200)&&new Set(a).size===a.length;
 if(!value||!validIds(value.favorites)||!validIds(value.recent)||!Array.isArray(value.collections)||
  !validIds(value.collections.map(c=>c?.id))||value.collections.some(c=>typeof c.name!=='string'||!c.name.trim()||c.name.length>150||!validIds(c.ids)))
  throw Error('Некорректные данные подборок банка');
 if(value.taxonomy!==undefined&&(!Array.isArray(value.taxonomy)||value.taxonomy.length>20000||value.taxonomy.some(r=>!r||['subject','section','topic','subtopic'].some(k=>typeof r[k]!=='string'||r[k].length>120)||!r.subject||!r.topic)))throw Error('Некорректный справочник тем');
 return value;
}
export function bankOrganizationIds(org){return new Set([...org.favorites,...org.recent,...org.collections.flatMap(c=>c.ids)]);}
export function bankEmptyOrganization(){return {favorites:[],recent:[],collections:[]};}
export function validateBankBackupStructure(body){
 if(body?.meta?.organization!==undefined)bankOrganization(body.meta.organization);
 if(!body||typeof body!=='object'||Array.isArray(body)||
  body.format!==BANK_BACKUP_FORMAT)throw new BankBackupError('Это не резервная копия банка QWBANK v3','BACKUP_FORMAT');
 if(body.version!==BANK_BACKUP_VERSION)
  throw new BankBackupError('Неподдерживаемая версия резервной копии: '+String(body.version),'BACKUP_VERSION');
 if(![1,2,3,4].includes(body.schema))
  throw new BankBackupError('Неподдерживаемая версия схемы: '+String(body.schema),'BACKUP_SCHEMA');
 if(!Number.isFinite(Date.parse(body.createdAt))||typeof body.createdAt!=='string')
  throw new BankBackupError('Дата создания копии некорректна');
 if(!Array.isArray(body.records)||body.records.length>BANK_BACKUP_MAX_RECORDS||
  !Number.isInteger(body.count)||body.count!==body.records.length)
  throw new BankBackupError('Количество заданий в архиве неверно','BACKUP_COUNT');
 if(!body.meta||typeof body.meta!=='object'||Array.isArray(body.meta)||
  !Number.isInteger(body.meta.sequence)||body.meta.sequence<0||body.meta.sequence>99999)
  throw new BankBackupError('Счётчик постоянных номеров недействителен','BACKUP_SEQUENCE');
 if(body.meta.legacyMigration!==null&&body.meta.legacyMigration!==undefined&&
  (typeof body.meta.legacyMigration!=='object'||!['none','complete'].includes(body.meta.legacyMigration.state)))
  throw new BankBackupError('Некорректный маркер миграции','BACKUP_LEGACY');
 if(body.meta.legacyBackup!==null&&body.meta.legacyBackup!==undefined&&
  (typeof body.meta.legacyBackup!=='object'||typeof body.meta.legacyBackup.raw!=='string'))
  throw new BankBackupError('Некорректный резервный источник миграции','BACKUP_LEGACY');
 if(body.meta.legacyMigration?.state==='complete'&&
  (!body.meta.legacyBackup||body.meta.legacyMigration.hash!==body.meta.legacyBackup.hash))
  throw new BankBackupError('Неполные данные старой миграции','BACKUP_LEGACY');
 const ids=new Set(),numbers=new Set();let max=0;
 for(const record of body.records){
  if(!record||typeof record!=='object'||Array.isArray(record)||
   typeof record.id!=='string'||!record.id.trim()||record.id.length>80||
   !Number.isInteger(record.bankNumber)||record.bankNumber<1||record.bankNumber>99999||
   !record.task||typeof record.task!=='object'||Array.isArray(record.task)||
   typeof record.task.prompt!=='string'||!Number.isInteger(record.revision)||record.revision<1||
   typeof record.createdAt!=='string'||typeof record.updatedAt!=='string')
   throw new BankBackupError('Некорректная запись банка','BACKUP_RECORD');
  const years=bankValidateExamYears(record);
  if(record.examYears!==undefined&&bankStableJSON(years)!==bankStableJSON(record.examYears))throw new BankBackupError('Неканонические годы актуальности в архиве','INVALID_EXAM_YEARS');
  if(ids.has(record.id))throw new BankBackupError('Повторяется ID записи','BACKUP_DUPLICATE_ID');
  if(numbers.has(record.bankNumber))throw new BankBackupError('Повторяется постоянный номер','BACKUP_DUPLICATE_NUMBER');
  ids.add(record.id);numbers.add(record.bankNumber);max=Math.max(max,record.bankNumber);
 }
 if(body.meta.organization){for(const id of bankOrganizationIds(body.meta.organization))if(!ids.has(id))throw new BankBackupError('Подборка ссылается на отсутствующее задание','BACKUP_REFERENCE');}
 if(body.meta.sequence<max)throw new BankBackupError('Счётчик ниже последнего постоянного номера','BACKUP_SEQUENCE');
 return {count:body.count,createdAt:body.createdAt,version:body.version,schema:body.schema,
  sequence:body.meta.sequence,maxBankNumber:max};
}
export async function createBankBackupV3(snapshot,{signal}={}){
 if(signal?.aborted)throw new BankBackupError('Создание архива отменено','BACKUP_CANCELLED');
 if(snapshot.meta?.sequence>99999||snapshot.records.some(r=>r.bankNumber>99999))throw new BankBackupError('Прежний формат резервной копии не поддерживает номера выше 99999','LEGACY_NUMBER_LIMIT');
 // Snapshot must originate from ONE readonly IndexedDB transaction.
 const extended=!!snapshot.meta?.organization||snapshot.records.some(r=>r.task?.illustrations?.length||r.task?.type==='matching');
 const body={format:BANK_BACKUP_FORMAT,version:BANK_BACKUP_VERSION,schema:snapshot.meta?.ink?.versions.some(a=>a.version===3)?4:snapshot.meta?.ink?3:extended?2:1,
  createdAt:new Date().toISOString(),count:snapshot.records.length,
  meta:structuredClone(snapshot.meta),
  records:structuredClone(snapshot.records).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)};
 validateBankBackupStructure(body);
 const bytes=archiveBytes(body),sha256=await digestBytes(bytes);
 if(signal?.aborted)throw new BankBackupError('Создание архива отменено','BACKUP_CANCELLED');
 const archive={...body,manifest:{algorithm:BANK_SHA,serialization:BANK_SERIALIZATION,
  bytes:bytes.byteLength,sha256}};
 // Verify the exported archive itself before making it available for download.
 await verifyBankBackupV3(archive,{signal});
 return archive;
}
export async function verifyBankBackupV3(input,{signal}={}){
 if(signal?.aborted)throw new BankBackupError('Проверка отменена','BACKUP_CANCELLED');
 let data;
 try{data=typeof input==='string'?JSON.parse(input):input;}catch{
  throw new BankBackupError('Файл содержит повреждённый JSON','BACKUP_JSON');
 }
 if(!data||typeof data!=='object'||Array.isArray(data))
  throw new BankBackupError('Некорректный архив','BACKUP_FORMAT');
 const {manifest,...body}=data;
 const summary=validateBankBackupStructure(body);
 if(!manifest||manifest.algorithm!==BANK_SHA||manifest.serialization!==BANK_SERIALIZATION||
  !Number.isInteger(manifest.bytes)||manifest.bytes<0||
  !/^[a-f0-9]{64}$/.test(manifest.sha256||''))
  throw new BankBackupError('Отсутствует корректный SHA-256 манифест','BACKUP_MANIFEST');
 const bytes=archiveBytes(body);
 if(bytes.byteLength!==manifest.bytes)
  throw new BankBackupError('Размер данных архива не совпадает с манифестом','BACKUP_CHECKSUM');
 const actual=await digestBytes(bytes);
 if(signal?.aborted)throw new BankBackupError('Проверка отменена','BACKUP_CANCELLED');
 if(actual!==manifest.sha256)
  throw new BankBackupError('SHA-256 не совпадает. Восстановление запрещено.','BACKUP_CHECKSUM');
 if(body.schema>=3 || body.meta.ink || body.records.some(r=>r.inkGeneration||r.inkRevision)){
  const archive=body.meta.ink;
  if(![3,4].includes(body.schema)||!archive?.bankId||!Array.isArray(archive.versions))throw new BankBackupError('Нет архива рукописей');
  const latest=new Map();
  for(const a of archive.versions){
   await InkContract.verify(a);
   const prev=latest.get(a.generation);
   if(a.bankId!==archive.bankId||![2,...(body.schema===4?[3]:[])].includes(a.version)||a.revision!==(prev?.revision||0)+1||
     (prev&&(a.taskId!==prev.taskId||a.born!==prev.born)))throw new BankBackupError('Нарушена история рукописи');
   latest.set(a.generation,a);
  }
  if(body.schema===4){
   if(!archive.versions.some(a=>a.version===3))throw new BankBackupError('Нет редакций Ink v3');
   await inkVerifyResourceSet(archive.versions,archive.resources);
  }else if(archive.resources!==undefined||archive.versions.some(a=>a.version===3))throw new BankBackupError('Несовместимые ресурсы Ink');
  for(const r of body.records){
   if(!r.inkGeneration&&!r.inkRevision)continue;
   const a=latest.get(r.inkGeneration);
   if(!a||a.revision!==r.inkRevision||a.taskId!==r.id||a.born!==r.createdAt)throw new BankBackupError('Нарушена связь рукописи с заданием');
  }
 }
 return {...summary,sha256:actual,bytes:bytes.byteLength,
  archive:data};
}
