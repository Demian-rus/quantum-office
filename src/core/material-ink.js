// A standalone Studio document owns the complete resource closure of its Ink model.
// There is no task identity, bank attachment, condition or print-layout witness.
function materialInkPaper(orientation){
 if(orientation==='portrait')return {studio:true,width:210,height:297};
 if(orientation==='landscape')return {studio:true,width:297,height:210};
 throw Error('Неизвестная ориентация листа Ink');
}
function materialInkItem(orientation){
 const book=new QuantumInk.Notebook(materialInkPaper(orientation));
 book.model.pages[0].grid=false;
 return {id:materialId(),kind:'ink',orientation,model:{...book.model,version:3},resources:[]};
}
function materialInkValidate(item){
 const paper=materialInkPaper(item.orientation);
 if(item.model?.version!==3||!Array.isArray(item.resources))throw Error('Повреждён документ Ink');
 QuantumInk.validateModel(item.model,paper);
 for(const p of item.model.pages){
  if(p.ruled!==undefined&&(typeof p.ruled!=='boolean'||p.ruled&&p.grid))throw Error('Неверная разметка листа');
 }
 const refs=QuantumInkImages.refs([item.model],paper);
 for(const entry of item.resources){
  const key=entry?.ref?.key;
  if(!refs.has(key)||!inkResourceEqual(entry.ref,refs.get(key))||typeof entry.data!=='string')throw Error('Повреждена ссылка на ресурс Ink');
  refs.delete(key);
 }
 if(refs.size)throw Error('Не все ресурсы Ink доступны');
}
// Only immutable payloads verified against the complete reference are reused on
// consecutive autosaves. Changed bytes or references trigger validation.
const materialInkVerified=new Map();
async function materialInkVerify(item){
 const verified=new Map();
 for(const entry of item.resources){
  const key=inkResourceCanonical(entry.ref);
  if(Object.keys(entry).length!==2||!materialInkVerified.has(key)||materialInkVerified.get(key)!==entry.data)await inkVerifyResource(entry);
  verified.set(key,entry.data);
 }
 materialInkVerified.clear();
 for(const [key,data] of verified)materialInkVerified.set(key,data);
}
function materialInkBusy(){
 return !!materialRoot()?.querySelector('.ms-ink-frame')?.studioInk.busy?.();
}
function materialInkInfo(doc){
 const d=qwDialog('Свойства рукописного материала','<form class="ms-new-form"><label>Название<input name="title" required maxlength="240"></label><label>Тема<input name="topic" maxlength="240"></label><label>Теги через запятую<input name="tags"></label><button class="qw-primary">Применить</button></form>');
 d.classList.add('ms-create-dialog');
 const f=d.querySelector('form'),fields=f.elements;
 fields.title.value=doc.title;fields.topic.value=doc.topic||'';fields.tags.value=doc.tags.join(', ');
 f.oninput=e=>e.target.setCustomValidity('');
 f.onsubmit=e=>{
  e.preventDefault();
  const title=fields.title.value.trim(),tags=[...new Set(fields.tags.value.split(',').map(t=>t.trim()).filter(Boolean))];
  if(!title)fields.title.setCustomValidity('Введите название');
  if(tags.length>32||tags.some(t=>t.length>64))fields.tags.setCustomValidity('До 32 тегов по 64 символа');
  if(!f.reportValidity())return;
  Object.assign(doc,{title,topic:fields.topic.value.trim(),tags});materialChanged(null,true);d.close();
 };
 return new Promise(resolve=>d.addEventListener('close',()=>resolve(doc.title),{once:true}));
}
async function materialInkScience(type,prior,accept){
 if(typeof type==='string'&&type.startsWith('preset:'))return ink02AtlasStage(type.slice(7));
 if(type==='library'){
  const docs=await qoIllustrationPick(32);
  return Promise.all((docs||[]).map(doc=>{
   const {kind,model}=doc.blocks[0].items[0];return inkStageVector(kind,structuredClone(model));
  }));
 }
 const kind=type==='geometry'?'diagram':type;
 const model=prior??materialScienceDefault(type);
 const applied=await new Promise(resolve=>{
  const root=materialRoot();
  qwVisualEditor(kind,{[kind]:structuredClone(model)},async(_,value,context)=>{
   if(!root?.isConnected)throw Error('Исходный материал закрыт. Изменения не применены.');
   const entries=[await inkStageVector(kind,value)];
   if(accept){await accept(entries,context);return ()=>resolve(null);}
   return ()=>resolve(entries);
  },()=>resolve(null),null,root);
 });
 return applied||[];
}
function wfInkPlace(doc,item){const v=wfViewGet('ink',doc.id);if(!v||v.item!==item.id||!item.model.pages.some(p=>p.id===v.active))return null;
 const zoom=(v.zoom==='fit'||v.zoom==='sheet'||Number.isFinite(+v.zoom)&&+v.zoom>=.1&&+v.zoom<=5)?String(v.zoom):'sheet';
 return {active:v.active,zoom,top:0,left:Math.min(100000,Math.max(0,+v.left||0)),relative:Number.isFinite(v.relative)?v.relative:0,pen:v.pen,slot:v.slot,past:[],future:[],extra:[]};}

const materialInkViews=new WeakMap();
function materialInkMount(root,doc){
 if(root.querySelector('.ms-ink-frame')?.studioInk?.owner===doc)return;
 materialCloseMenu();root.onfocusin=root.onkeydown=null;
 root.className='material-studio ms-handwriting';
 root.innerHTML='<div data-ms="status" role="alert"></div><input hidden type="file" id="material-file" accept=".qmaterial">';
 materialBindFile(root);
 const item=doc.blocks[0].items[0],frame=document.createElement('iframe');
 frame.className='ms-ink-frame';frame.title='Quantum Ink · Рукописный материал';frame.allowFullscreen=true;
 const host=frame.studioInk={
  owner:doc,clipboard:qwInkClipboard,creative:true,item,view:materialInkViews.get(doc)||wfInkPlace(doc,item),rememberPlace:v=>{if(doc===materialSession.doc&&v.active)wfViewPut('ink',doc.id,{...v,item:item.id});},paper:materialInkPaper(item.orientation),
  theme:document.documentElement.dataset.qoTheme||'',currentTheme:()=>document.documentElement.dataset.qoTheme||'',appearance:()=>globalThis.qoAppearanceTokens?.()||{},title:doc.title,
  images:{equation:qwInkEquation,stageRaster:blob=>inkStageRasterResource(blob),stageVector:inkStageVector,renderVector:inkRenderVector},
  science:(type,prior,accept)=>type==='atlas'?inkPickAtlasForSheet(root,'Вставить в рукопись',()=>frame.isConnected&&materialSession.doc===doc&&doc.blocks[0]?.items[0]===item):materialInkScience(type,prior,accept),sciencePreview:ink02AtlasPreview,info:()=>materialInkInfo(doc),save:materialFlush,
  exportFile:()=>materialExport(doc,{quietSuccess:true}),png:(blob,n)=>download(safeFile(doc.title)+'-'+n+'.png',blob,'image/png',{quietSuccess:true}),
  printFrame:frame=>qwPrintPreparedFrame(frame,true),
  fullscreen:()=>document.fullscreenElement?document.exitFullscreen():root.requestFullscreen(),
  close:()=>materialAction(async()=>{
   if(document.fullscreenElement===root)await document.exitFullscreen();
   materialSession.screen='catalog';
  }),
  change(model,resources){
   if(!frame.isConnected||doc!==materialSession.doc)return;
   item.model=model;item.resources=resources;materialChanged(null,true);
  }
 };
 const observer=new MutationObserver(()=>{
  if(!frame.isConnected){
   observer.disconnect();host.detach();
   const view=host.release?.();
   if(view){
    // Detach the iframe realm while keeping shared immutable history nodes.
    const copy=structuredClone({view,model:item.model,resources:item.resources});
    item.model=copy.model;item.resources=copy.resources;
    materialInkViews.set(doc,copy.view);
   }
  }else host.updateTheme?.(document.documentElement.dataset.qoTheme||'');
 });
 observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-qo-theme']});
 observer.observe(document.getElementById('app'),{childList:true,subtree:true});
 const appearance=e=>host.updateAppearance?.(e.detail?.tokens||host.appearance());
 window.addEventListener('qo-appearance-change',appearance);
 const full=()=>host.updateFull?.(document.fullscreenElement===root);
 document.addEventListener('fullscreenchange',full);
 host.detach=()=>{document.removeEventListener('fullscreenchange',full);window.removeEventListener('qo-appearance-change',appearance);};
 if(qoNativeDesktop)frame.src='./ink.html';else frame.srcdoc=QO_INK_EDITOR_HTML;
 root.append(frame);materialNotify();
}

// Same-tab reload protection, not the library and not a promise about power loss.
// Ink publishes immutable completed revisions. Keep only the changed geometry and
// ordered references to already persisted pages, strokes and verified resources.
const materialInkJournalLimit=384*1024;
const materialInkJournalKey=id=>'quantum-office.studio-ink-operation.v1:'+id;
function materialInkCompact(base,doc){
 const b=base.blocks[0].items[0],item=doc.blocks[0].items[0];
 const pages=new Map(b.model.pages.map(p=>[p.id,p])),resources=new Map(b.resources.map(r=>[r.ref.key,r]));
 let units=0;
 const model={...item.model,pages:item.model.pages.map(p=>{
  const prior=pages.get(p.id);if(p===prior)return p.id;
  const strokes=new Map(prior?.strokes.map(x=>[x.id,x]));
  return {...p,strokes:p.strokes.map(x=>strokes.get(x.id)===x?x.id:x)};
 })};
 const entries=item.resources.map(r=>{
  if(resources.get(r.ref.key)?.data===r.data)return r.ref.key;
  units+=r.data.length;if(units>materialInkJournalLimit)throw Error('Крупное вложение');return r;
 });
 return {...doc,blocks:[{...doc.blocks[0],items:[{...item,model,resources:entries}]}]};
}
function materialInkExpand(base,patch){
 if(base.type!=='handwriting'||patch.type!==base.type||base.id!==patch.id||patch.createdAt!==base.createdAt||
  base.blocks[0].id!==patch.blocks[0].id||base.blocks[0].items[0].id!==patch.blocks[0].items[0].id)throw Error('Чужой черновик');
 const old=base.blocks[0].items[0],item=patch.blocks[0].items[0],pages=new Map(old.model.pages.map(p=>[p.id,p]));
 const refs=new Map(old.resources.map(r=>[r.ref.key,r]));
 const find=(map,v)=>{if(!map.has(v))throw Error('Не найдена опора черновика');return map.get(v);};
 item.model={...item.model,pages:item.model.pages.map(p=>{
  if(typeof p==='string')return find(pages,p);
  const strokes=new Map(pages.get(p.id)?.strokes.map(x=>[x.id,x]));
  return {...p,strokes:p.strokes.map(x=>typeof x==='string'?find(strokes,x):x)};
 })};
 item.resources=item.resources.map(r=>typeof r==='string'?find(refs,r):r);
 return patch;
}
// Only the speculative second anchor needs a witness: a competing window might
// win the same SQLite/IDB revision. Existing resource bodies are content-addressed.
function materialInkAnchorWitness(doc){
 const block=doc.blocks[0],item=block.items[0];
 return globalThis.sha256(bankStableJSON({...doc,blocks:[{...block,items:[{...item,resources:item.resources.map(r=>r.ref)}]}]}));
}
// A recovery version is independent of the mutable library record and has a
// stable identity per editing binding. Small documents are protected synchronously;
// larger documents are pinned in a separate IndexedDB before the library CAS.
const materialInkRecoveryPrefix='quantum-office.studio-ink-recovery.v2:';
const materialInkRecoveryKey=id=>materialInkRecoveryPrefix+id;
let materialInkRecoveryConnection;
const materialInkLegacyPending=new Map();
function materialInkRecoveryLock(s,id){
 // Locks are advisory only for recovery UI; CAS still protects the library.
 if(!globalThis.navigator?.locks)return;
 let release,ready;const hold=new Promise(ok=>release=ok);s.recoveryUnlock=release;
 s.recoveryLockReady=new Promise(ok=>ready=ok);
 navigator.locks.request(materialInkRecoveryKey(id),()=>{ready();return hold;}).catch(()=>ready());
}
function materialInkRecoveryUnlock(s){s.recoveryUnlock?.();s.recoveryUnlock=null;s.recoveryLockReady=null;}
function materialInkRecoveryBounded(doc){
 const item=doc.blocks[0].items[0];let units=item.resources.reduce((n,r)=>n+r.data.length,0);
 for(const p of item.model.pages){units+=p.strokes.length*100;for(const stroke of p.strokes)units+=(stroke.points?.length||0)*80;}
 return units<=materialInkJournalLimit;
}
function materialInkRecoveryDB(){
 if(!materialInkRecoveryConnection)materialInkRecoveryConnection=new Promise((ok,no)=>{
  const req=indexedDB.open('quantum-office-studio-ink-recovery',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('versions',{keyPath:'id'});
  req.onsuccess=()=>{req.result.onversionchange=()=>{req.result.close();materialInkRecoveryConnection=null;};ok(req.result);};req.onerror=()=>no(req.error);
 }).catch(e=>{materialInkRecoveryConnection=null;throw e;});
 return materialInkRecoveryConnection;
}
async function materialInkRecoveryIDB(op,value){
 const db=await materialInkRecoveryDB();return new Promise((ok,no)=>{
  const tx=db.transaction('versions',op==='list'?'readonly':'readwrite'),store=tx.objectStore('versions');
  const req=op==='list'?store.getAll():op==='put'?store.put(value):store.delete(value);
  tx.oncomplete=()=>ok(req.result);tx.onabort=()=>no(tx.error||Error('Не удалось записать отдельный черновик'));
 });
}
function materialInkRecoveryLocal(entry){
 try{
  const key=materialInkRecoveryKey(entry.id),old=JSON.parse(localStorage.getItem(key)||'null');
  if(old?.seq>entry.seq||old?.seq===entry.seq&&old.conflict===entry.conflict&&JSON.stringify(old.doc)===JSON.stringify(entry.doc)&&old.raw===entry.raw)return true;
  if(entry.doc&&!materialInkRecoveryBounded(entry.doc))return false;
  const value=JSON.stringify(entry);if(value.length>materialInkJournalLimit)return false;
  localStorage.setItem(key,value);return true;
 }catch{return false;}
}
async function materialInkRecoveryPersist(entry){
 if(materialInkRecoveryLocal(entry))return;
 await materialInkRecoveryIDB('put',entry);
}
async function materialInkRecoveryList(id){
 const found=new Map(),resolved=new Set(),add=e=>{if(e?.resolved){resolved.add(e.id);return;}if(e?.id&&e.materialId&&(!id||e.materialId===id)&&(!found.has(e.id)||found.get(e.id).seq<=e.seq))found.set(e.id,e);};
 try{for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key?.startsWith(materialInkRecoveryPrefix)){try{add(JSON.parse(localStorage.getItem(key)));}catch{}}}}catch{}
 try{for(const e of await materialInkRecoveryIDB('list'))add(e);}catch{}
 for(const e of materialInkLegacyPending.values())add(e);
 return [...found.values()].filter(e=>!resolved.has(e.id)).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
}
async function materialInkRecoveryRemove(id){
 if(!id)return;
 // Both stores may contain the same version (e.g. after a quota fallback).
 // Delete IndexedDB first so a failure cannot silently reveal older data.
 const key=materialInkRecoveryKey(id);
 try{await materialInkRecoveryIDB('delete',id);localStorage.removeItem(key);}
 catch(e){
  // A tiny tombstone prevents an older fallback from resurfacing after a
  // temporarily inaccessible IndexedDB. Never treat a failed tombstone as success.
  localStorage.setItem(key,JSON.stringify({id,resolved:true}));
 }
 const legacy=materialInkLegacyPending.get(id);if(legacy){const key=materialInkJournalKey(legacy.materialId);if(sessionStorage.getItem(key)===legacy.raw)sessionStorage.removeItem(key);materialInkLegacyPending.delete(id);}
}
async function materialInkRecoveryDiscard(entry){
 const run=async()=>{
  const latest=(await materialInkRecoveryList(entry.materialId)).find(e=>e.id===entry.id);
  if(!latest||latest.seq!==entry.seq||latest.at!==entry.at||latest.conflict!==entry.conflict||JSON.stringify(latest.doc)!==JSON.stringify(entry.doc)||latest.raw!==entry.raw)throw Error('Версия изменилась. Откройте список заново.');
  await materialInkRecoveryRemove(entry.id);
 };
 if(globalThis.navigator?.locks)return navigator.locks.request(materialInkRecoveryKey(entry.id),{ifAvailable:true},lock=>{if(!lock)throw Error('Этот черновик открыт в другом окне.');return run();});
 if(entry.doc&&!entry.conflict)throw Error('Нельзя проверить, открыта ли версия в другом окне. Сохраните её в файл отдельно.');
 return run();
}
function materialInkRecoveryEntry(s,doc=s.doc,seq=s.editSeq){
 if(!s.recoveryId){s.recoveryId=materialId();materialInkRecoveryLock(s,s.recoveryId);}
 const bounded=materialInkRecoveryBounded(doc)&&materialInkRecoveryBounded(s.inkBase);
 if(bounded&&s.inkWitnessBase!==s.inkBase){s.inkWitnessBase=s.inkBase;s.inkWitness=materialInkAnchorWitness(s.inkBase);}
 return {id:s.recoveryId,materialId:doc.id,seq,at:doc.updatedAt,doc:materialSnapshot(doc),baseRevision:s.revision,baseWitness:bounded?s.inkWitness:null,conflict:!!s.conflict};
}
function materialInkJournalWrite(s){
 if(s.doc?.type!=='handwriting'||!s.inkBase)return;
 const key=materialInkJournalKey(s.doc.id),entry=materialInkRecoveryEntry(s);
 const full=materialInkRecoveryLocal(entry);
 // Start the fallback immediately, even while a previous library CAS is pending.
 // Sequence these writes so an old fallback cannot overwrite a newer revision.
 const previous=s.recoveryPending?.catch(()=>{});
 s.recoveryPending=Promise.resolve(previous).then(()=>s.recoveryLockReady).then(()=>full?undefined:materialInkRecoveryPersist(entry));
 const pending=s.recoveryPending;s.recoveryFailed=false;pending.catch(()=>{if(s.recoveryPending===pending)s.recoveryFailed=true;});
 try{
  // Refuse to overwrite an unrelated/legacy journal until it is safely archived.
  const prior=sessionStorage.getItem(key);if(prior){const old=JSON.parse(prior);if(old.recoveryId!==entry.id)throw Error('Другой черновик');}
  if(!entry.baseWitness)throw Error('Крупная рукопись');
  const variants=[{rev:s.revision,at:s.inkBase.updatedAt,witness:entry.baseWitness,patch:materialInkCompact(s.inkBase,s.doc)}];
  const next=s.writing;
  if(next){
   next.witness??=materialInkAnchorWitness(next.doc);
   variants.push({rev:next.rev+1,at:next.doc.updatedAt,witness:next.witness,patch:materialInkCompact(next.doc,s.doc)});
  }
  const value=JSON.stringify({version:1,id:s.doc.id,at:s.doc.updatedAt,recoveryId:entry.id,seq:entry.seq,witness:materialInkAnchorWitness(s.doc),variants});
  if(value.length>materialInkJournalLimit)throw Error('Размер черновика');
  sessionStorage.setItem(key,value);s.journalWarning=full?'':'Отдельный черновик ещё записывается. Дождитесь записи в библиотеку.';
 }catch{
  // Only invalidate our own superseded compact patch, not an unrelated legacy one.
  try{const prior=JSON.parse(sessionStorage.getItem(key)||'null');if(prior?.recoveryId===entry.id)sessionStorage.removeItem(key);}catch{}
  s.journalWarning=full?'':'Быстрое восстановление недоступно. Дождитесь записи в библиотеку.';
 }
}
function materialInkJournalClear(id,recoveryId,originalRaw){
 if(!id)return;try{const key=materialInkJournalKey(id),raw=sessionStorage.getItem(key);if(!raw)return;
  if(originalRaw&&raw===originalRaw){sessionStorage.removeItem(key);return;}
  const j=JSON.parse(raw);if(j&&recoveryId&&j.recoveryId===recoveryId)sessionStorage.removeItem(key);
 }catch{}
}
function materialInkRecoveryExact(entry,j){return entry?.doc&&entry.seq===j.seq&&j.witness&&materialInkAnchorWitness(entry.doc)===j.witness;}
async function materialInkRecoveryCloseExact(entry,j){
 if(!materialInkRecoveryExact(entry,j))return;
 const run=async()=>{const latest=(await materialInkRecoveryList(entry.materialId)).find(e=>e.id===entry.id);if(materialInkRecoveryExact(latest,j))await materialInkRecoveryRemove(entry.id);};
 try{if(globalThis.navigator?.locks)await navigator.locks.request(materialInkRecoveryKey(entry.id),{ifAvailable:true},lock=>lock?run():undefined);else await run();}catch{}
}
async function materialInkLegacyArchive(id,raw){
 const entry={id:'legacy-'+globalThis.sha256(raw),materialId:id,seq:0,at:new Date().toISOString(),raw};
 try{await materialInkRecoveryPersist(entry);sessionStorage.removeItem(materialInkJournalKey(id));}catch{materialInkLegacyPending.set(entry.id,entry);/* Preserve the original session journal if durable storage is unavailable. */}
 return entry;
}
async function materialInkRecover(record){
 if(record.doc.type!=='handwriting')return null;
 const id=record.doc.id,key=materialInkJournalKey(id),versions=await materialInkRecoveryList(id);
 let raw;try{raw=sessionStorage.getItem(key);}catch{}
 if(!raw)return null;
 try{
  if(raw.length>materialInkJournalLimit)throw Error();
  const j=JSON.parse(raw);
  if(j.version!==1||j.id!==id||!Array.isArray(j.variants)||j.variants.length>2)throw Error();
  if(j.witness&&j.witness===materialInkAnchorWitness(record.doc)){
   materialInkJournalClear(id,j.recoveryId,raw);await materialInkRecoveryCloseExact(versions.find(e=>e.id===j.recoveryId),j);return null;
  }
  const v=j.variants.find(v=>v.rev===record.revision&&v.at===record.doc.updatedAt&&(!v.witness||v.witness===materialInkAnchorWitness(record.doc)));
  if(!v){
   if(materialInkRecoveryExact(versions.find(e=>e.id===j.recoveryId),j))materialInkJournalClear(id,j.recoveryId,raw);else await materialInkLegacyArchive(id,raw);
   return {note:'Черновик от другой версии не применён. Открыта версия библиотеки.'};
  }
  const doc=await materialCheckImages(materialValidate(materialInkExpand(record.doc,v.patch)));
  if(doc.updatedAt!==j.at||j.witness&&j.witness!==materialInkAnchorWitness(doc))throw Error();
  // The compact journal may have been cloned by duplicating a browser tab.
  // Pin a new complete binding before releasing this tab's journal; never wait
  // on or overwrite another live window's recovery ID. Unresolved conflicts
  // retain their original ID; this rotation applies only to proven replay.
  const seq=Math.max(j.seq||0,versions.find(e=>e.id===j.recoveryId)?.seq||0);
  const replay={id:materialId(),materialId:id,seq,at:doc.updatedAt,doc,baseRevision:record.revision,baseWitness:materialInkAnchorWitness(record.doc),conflict:false};
  try{await materialInkRecoveryPersist(replay);materialInkJournalClear(id,j.recoveryId,raw);await materialInkRecoveryCloseExact(versions.find(e=>e.id===j.recoveryId),j);return {doc,recoveryId:replay.id,seq};}
  catch{return {doc,recoveryId:replay.id,seq,originalRaw:raw};}
 }catch{await materialInkLegacyArchive(id,raw);return {note:'Черновик не прошёл проверку. Открыта версия библиотеки.'};}
}
