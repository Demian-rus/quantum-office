import { validateWorkbook } from './workbook.js';

export const STORE_KEY='quantum-office.workspace.v3';
export const PREVIOUS_KEY='quantum-office.workspace.v3.previous';
const blank=()=>({version:3,books:[],active:null});
export function validateWorkspace(data){if(!data||data.version!==3||!Array.isArray(data.books)||data.books.length>300)throw Error('Некорректный архив Quantum Office');const seen=new Set();for(const book of data.books){validateWorkbook(book);if(seen.has(book.id))throw Error('Повторяющийся документ');seen.add(book.id);}return data;}
// Browser storage is synchronous but read/compare/write across tabs is not atomic.
const workspaceReaders=new WeakMap(),workspaceWriters=new WeakMap();
const workspaceConflict='Черновик таблиц изменён в другой вкладке. Ваши правки остались в этом окне: сохраните отдельную копию .qbook.';
export function beginWorkspaceWriter(storage,locks,lifecycle){
 const session={state:'pending',epoch:0,expected:undefined,release:null};
 workspaceWriters.set(storage,session);
 try{session.expected=storage.getItem(STORE_KEY);}catch{session.state='unavailable';return session;}
 function release(){
  session.epoch++;session.state='inactive';session.release?.();session.release=null;
 }
 function acquire(){
  if(!locks||typeof locks.request!=='function'){session.state='unavailable';return;}
  let settled;session.decision=new Promise(resolve=>{settled=resolve;});
  const epoch=++session.epoch;session.state='pending';
  try{Promise.resolve(locks.request(STORE_KEY,{mode:'exclusive',ifAvailable:true},lock=>{
   if(epoch!==session.epoch){settled();return;}
   if(!lock){session.state='busy';settled();return;}
   session.state='owned';settled();
   return new Promise(resolve=>{session.release=resolve;});
  })).catch(()=>{if(epoch===session.epoch)session.state='unavailable';settled();});}
  catch{session.state='unavailable';settled();}
 }
 session.retry=acquire;
 acquire();
 lifecycle?.addEventListener('pagehide',release);
 lifecycle?.addEventListener('pageshow',e=>{if(e.persisted&&session.state==='inactive')acquire();});
 return session;
}
// Wait for the lock decision, never the promise for the lifetime of the lock.
export async function awaitWorkspaceRestoreAccess(data,storage=globalThis.localStorage,timeout=1800){
 const s=workspaceWriters.get(storage);
 if(s?.state==='busy')s.retry();
 if(s?.state==='pending'){
  let timer;try{await Promise.race([s.decision,new Promise(resolve=>{timer=setTimeout(resolve,timeout);})]);}finally{clearTimeout(timer);}
 }
 try{return assertWorkspaceWritable(data,storage);}catch(e){
  if(s?.state==='pending'||s?.state==='busy')throw Error('Запись таблиц '+(s.state==='busy'?'занята другим окном. Закройте другую тестовую или рабочую вкладку Office после сохранения её документов.':'пока не разрешена браузером.')+' Данные не заменены. Снова нажмите «Восстановить редакторы» или закройте проверку архива.');
  throw e;
 }
}
export function assertWorkspaceWritable(data,storage=globalThis.localStorage){
 const session=workspaceWriters.get(storage);
 if(session&&session.state!=='owned'){
  const reason=session.state==='busy'?'Черновики таблиц уже открыты для записи в другой вкладке.':session.state==='pending'?'Ожидается разрешение на запись черновиков таблиц.':'Браузер не предоставил безопасную запись общих черновиков.';
  throw Error(reason+' Сохраните изменения отдельным файлом .qbook.');
 }
 const existing=storage.getItem(STORE_KEY);
 const read=workspaceReaders.get(data);
 if((session&&session.expected!==existing)||(read&&read.storage===storage&&read.primary!==existing))throw Error(workspaceConflict);
 return existing;
}
export function loadWorkspace(storage=globalThis.localStorage){
 let primary;
 for(const key of [STORE_KEY,PREVIOUS_KEY]){
  try{
   const raw=storage.getItem(key);if(key===STORE_KEY)primary=raw;
   if(raw){const data=validateWorkspace(JSON.parse(raw));workspaceReaders.set(data,{storage,primary});return data;}
  }catch{continue;}
 }
 const data=blank();workspaceReaders.set(data,{storage,primary});return data;
}
// A raw value can be syntactically valid JSON and still be an unusable workspace.
// Only a known-good primary may replace the recovery generation.
const verifiedPrimary=new WeakMap();
export function saveWorkspace(data,storage=globalThis.localStorage){
 validateWorkspace(data);
 const next=JSON.stringify(data),existing=assertWorkspaceWritable(data,storage);
 if(existing&&existing!==next){
  try{
   if(verifiedPrimary.get(storage)!==existing)validateWorkspace(JSON.parse(existing));
   storage.setItem(PREVIOUS_KEY,existing);
  }catch{ /* Corrupt primary or no room for a backup: leave the old recovery generation intact. */ }
 }
 storage.setItem(STORE_KEY,next);
 verifiedPrimary.set(storage,next);workspaceReaders.set(data,{storage,primary:next});
 const session=workspaceWriters.get(storage);if(session)session.expected=next;
}
/** Roll back a multi-key synchronous write without consuming the space needed
 * for an old larger value. Verify every raw key; persistent I/O failure is not
 * presented as a completed rollback. The caller retains its in-memory model. */
export function restoreStorageSnapshot(storage,previous){
 const grow=[];
 for(const [key,old] of previous){
  try{const current=storage.getItem(key);if(current===old)continue;
   if(old===null)storage.removeItem(key);
   else if(current!==null&&old.length<=current.length)storage.setItem(key,old);
   else grow.push([key,old]);
  }catch{ /* verify below, including inaccessible keys */ }
 }
 for(const [key,old] of grow){try{storage.setItem(key,old);}catch{}}
 // String length is only a heuristic for backend quota accounting. Failed
 // writes may fit after another key shrinks; retry every remaining mismatch
 // while progress is made, without removing an already restored generation.
 for(let pass=0;pass<previous.size;pass++){
  let progress=false;
  for(const [key,old] of previous){try{
   if(storage.getItem(key)===old)continue;
   if(old===null)storage.removeItem(key);else storage.setItem(key,old);
   if(storage.getItem(key)===old)progress=true;
  }catch{}}
  if(!progress)break;
 }
 return [...previous].every(([key,old])=>{try{return storage.getItem(key)===old;}catch{return false;}});
}
export function newWorkspace(){return blank();}
export function encodeBook(book){validateWorkbook(book);return JSON.stringify({format:'quantum-office-book-v1',book},null,2);}
export function decodeBook(raw){const value=JSON.parse(raw);if(value?.format!=='quantum-office-book-v1')throw Error('Неподдерживаемый формат .qbook');return validateWorkbook(value.book);}
export function encodeWorkspace(workspace){validateWorkspace(workspace);return JSON.stringify({format:'quantum-office-backup-v1',workspace},null,2);}
export function decodeWorkspace(raw){const value=JSON.parse(raw);if(value?.format!=='quantum-office-backup-v1')throw Error('Неподдерживаемый формат резервной копии');return validateWorkspace(value.workspace);}
