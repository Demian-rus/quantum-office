const materialSession={doc:null,revision:0,epoch:0,editSeq:0,ackSeq:0,inkBase:null,writing:null,recoveryNote:'',journalWarning:'',recoveryId:null,recoveryPending:null,conflict:false,recoveryVersions:[],rows:[],ready:false,dirty:false,pending:null,error:'',timer:0,carousel:{},
 directory:{revision:0,data:materialEmptyDirectory()},collection:'all',folder:null,folderWidth:264,folded:new Set(),globalSearch:false,screen:'catalog',sort:'recent',catalogTop:0,undo:[],redo:[],baseline:null,group:null,lastEdit:0,busy:false,left:true,right:false,objectPanel:null,outlineWidth:'auto',propertiesWidth:'auto',pageWidth:'wide',editorZoom:100,hideNotes:false,query:'',filter:'',active:null,bookmark:null};
const MATERIAL_VIEW_KEY='quantum-office.material-view.v1';
function materialLoadView(){
 try{
  const view=JSON.parse(localStorage.getItem(MATERIAL_VIEW_KEY)||'{}'),s=materialSession;
  if(Number.isFinite(view.folderWidth))s.folderWidth=Math.max(180,Math.min(520,view.folderWidth));
  if(['wide','compact'].includes(view.pageWidth))s.pageWidth=view.pageWidth;
  if([75,90,100,110,125,150].includes(view.editorZoom))s.editorZoom=view.editorZoom;
  if([100,125,150,175,200].includes(view.readerZoom))materialReader.zoom=view.readerZoom;
  for(const key of ['outlineWidth','propertiesWidth'])if(['auto','narrow','wide'].includes(view[key]))s[key]=view[key];
  for(const key of ['left','right'])if(typeof view[key]==='boolean')s[key]=view[key];
 }catch{/* Missing or invalid profile preferences use the session defaults. */}
}
function materialSaveView(){
 const {pageWidth,editorZoom,left,right,folderWidth,outlineWidth,propertiesWidth}=materialSession;
 try{localStorage.setItem(MATERIAL_VIEW_KEY,JSON.stringify({pageWidth,editorZoom,left,right,folderWidth,outlineWidth,propertiesWidth,readerZoom:materialReader.zoom}));}
 catch(e){status('Не удалось сохранить настройки Studio: '+e.message,true);}
}
const materialRoot=()=>document.getElementById('material-studio');
const materialControl=name=>materialRoot()?.querySelector('[data-ms="'+name+'"]');
// The catalog create action and the document reading action are primary in different views.
const materialCommandRoles=Object.freeze({
 'new':'command','open':'command','archive':'command','backup':'command','restore':'command','atlas':'command','to-catalog':'command','export':'command','copy':'command','voice':'command',
 'txt':'command','md':'command','print':'command','duplicate':'command','delete':'danger','left':'command','right':'command',
 'read':'primary','insert':'command','add-section':'command','undo':'tool','redo':'tool','bold':'tool','italic':'tool',
 'underline':'tool','bullet':'tool','numbered':'tool'
});
const materialButton=(key,label,extra='',role=materialCommandRoles[key])=>'<button '+(role?'data-qo-command="'+role+'" ':'')+'type="button" data-ms="'+key+'" '+extra+'>'+label+'</button>';
async function materialInkRefreshVersions(){
 const s=materialSession;const entries=await materialInkRecoveryList();
 s.recoveryVersions=entries.filter(e=>e.id!==s.recoveryId||s.conflict);materialNotify();
}
function wfRecoveryIdentity(entry,entries){
 // Keep the label stable, and extend an ambiguous suffix for same-second copies.
 const id=String(entry.id);let n=Math.min(8,id.length);
 while(n<id.length&&entries.some(other=>other.id!==entry.id&&String(other.id).endsWith(id.slice(-n))))++n;
 return id.slice(-n);
}
async function materialInkRecoveryDialog(){
 const s=materialSession;await materialInkRefreshVersions();
 const d=qwDialog('Непринятые версии рукописей','<p>Эти версии сохранены отдельно. Они не заменяют материалы библиотеки автоматически.</p><div data-recovery-list></div>');
 const list=d.querySelector('[data-recovery-list]');
 for(const entry of s.recoveryVersions){
  const section=document.createElement('section'),title=document.createElement('p');
  const key=wfRecoveryIdentity(entry,s.recoveryVersions);const pages=entry.doc?.blocks?.[0]?.items?.[0]?.model?.pages;
  const details=Array.isArray(pages)?' · листов: '+pages.length+' · штрихов: '+pages.reduce((n,p)=>n+(p.strokes?.length||0),0):'';
  section.dataset.recoveryId=entry.id;title.textContent=(entry.doc?.title||'Старый журнал')+' · '+new Date(entry.at).toLocaleString('ru')+' · '+(entry.doc?(entry.conflict?'Конфликт версий':'Версия без подтверждения записи'):'Неполный журнал: исходная версия недоступна')+details+' · версия '+key;section.append(title);
  const action=(label,fn)=>{const b=document.createElement('button');b.type='button';b.dataset.qoCommand='command';b.textContent=label;b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){status(String(e.message||e),true);}finally{b.disabled=false;}};section.append(b);return b;};
  action(entry.doc?'Сохранить как файл отдельно':'Сохранить исходный журнал',async()=>{
   if(entry.doc){const doc=await materialCheckImages(materialValidate(structuredClone(entry.doc)));await materialExport(doc,{variant:key});}
   else await download('Studio-Ink-'+entry.id+'.json',entry.raw,'application/json');
  });
  action('Отказаться от версии',async()=>{
   if(!confirm('Удалить эту отдельную версию рукописи? '+(entry.doc?.title||'Старый журнал')+' · версия '+key+'. Это действие нельзя отменить.'))return;
   if(entry.id===s.recoveryId&&s.dirty)throw Error('Сначала откройте версию библиотеки, чтобы закрыть текущий черновик.');
   await materialInkRecoveryDiscard(entry);section.remove();s.recoveryNote='';await materialInkRefreshVersions();if(!s.recoveryVersions.length)d.close();
  });
  list.append(section);
 }
 if(!s.recoveryVersions.length)list.textContent='Нет отдельных версий.';
}
function materialSaveLabel(){
 const s=materialSession;
 return s.error?'Ошибка записи Studio':s.pending?'Запись в библиотеку…':s.dirty||s.editSeq!==s.ackSeq?'Есть несохранённые изменения':s.doc?'Сохранено в библиотеке':'Каталог материалов';
}
function materialNotify(){
 if(!materialRoot())return;
 updateSaveIndicator();
 const el=materialControl('status');
 if(el){
  const s=materialSession;el.textContent=s.error||s.journalWarning||s.recoveryNote;
  if(s.recoveryVersions.length){
   const versions=document.createElement('button');versions.type='button';versions.dataset.qoCommand='command';versions.textContent='Непринятые версии ('+s.recoveryVersions.length+')';versions.onclick=()=>void materialInkRecoveryDialog();el.append(' ',versions);
  }
  if(s.error&&s.dirty){
   const retry=document.createElement('button');retry.type='button';retry.dataset.qoCommand='command';retry.textContent='Повторить запись';
   retry.onclick=()=>{void materialFlush().catch(()=>{});};
   const reload=document.createElement('button');reload.type='button';reload.dataset.qoCommand='command';reload.textContent=s.conflict?'Открыть версию библиотеки':'Открыть сохранённую версию';
   reload.onclick=async()=>{
    if(s.busy||s.pending)return;
    if(!s.conflict&&!confirm('Отбросить незаписанные изменения? Перед этим можно сохранить материал в файл.'))return;
    const finish=materialBusy(materialRoot()),id=s.doc.id;clearTimeout(s.timer);
    try{
     const stored=await materialStore('get',{id});
     const doc=stored?await materialCheckImages(materialValidate(stored.doc)):null;
     if(s.doc.type==='handwriting'){
      if(s.conflict){await materialInkRecoveryPersist(materialInkRecoveryEntry(s));}
      else if(s.recoveryId)await materialInkRecoveryRemove(s.recoveryId);
      materialInkJournalClear(id,s.recoveryId,s.recoveryOriginalRaw);
     }
     materialSelect(doc,stored?.revision||0);await materialInkRefreshVersions();
     if(!doc)s.screen='catalog';s.rows=await materialStore('list');materialDraw();
    }catch(e){status(String(e.message||e),true);}finally{finish();}
   };el.append(' ',retry,' ',reload);
   if(s.doc?.type==='handwriting'){
    const save=document.createElement('button');save.type='button';save.dataset.qoCommand='command';save.textContent='Сохранить как файл отдельно';save.onclick=()=>void materialExport(s.doc).catch(e=>status(e.message,true));el.append(' ',save);
   }
  }
 }
}
// Binary strings, styles and science models are immutable within an edit.
// Copy just the document/section/item containers for bounded in-session undo.
function materialSnapshot(doc){
 return {...doc,tags:[...doc.tags],blocks:doc.blocks.map(block=>({...block,items:block.items.map(item=>({...item}))}))};
}
function materialHistory(direction){
 const s=materialSession,from=s[direction],other=direction==='undo'?s.redo:s.undo;
 if(!from.length)return;
 other.push(s.baseline);s.doc=materialSnapshot(from.pop());
 if(!materialObjectLocation(s.active))s.active=s.doc.blocks[0].items[0].id;
 s.group=null;s.bookmark=null;materialChanged(null,true);materialDraw();
}
function materialChanged(group=null,restoring=false){
 const s=materialSession,now=Date.now();
 if(!restoring){
  if(s.baseline&&(!group||group!==s.group||now-s.lastEdit>700))s.undo.push(s.baseline);
  if(s.undo.length>20)s.undo.shift();
  s.redo=[];s.group=group;s.lastEdit=now;
 }
 s.baseline=materialSnapshot(s.doc);
 const undo=materialControl('undo'),redo=materialControl('redo');
 if(undo)undo.disabled=!s.undo.length;if(redo)redo.disabled=!s.redo.length;
 s.dirty=true;s.editSeq++;s.error='';
 const oldStamp=Date.parse(s.doc.updatedAt);
 s.doc.updatedAt=new Date(Math.max(now,Number.isFinite(oldStamp)?Math.min(oldStamp+1,now+1000):now)).toISOString();
 clearTimeout(s.timer);
 if(s.doc.type==='handwriting'){
  materialInkJournalWrite(s);
  // Start the primary write on the completed operation, never on pointermove.
  void materialFlush().catch(()=>{});
 }else{s.timer=setTimeout(()=>materialFlush().catch(()=>{}),220);materialNotify();}
}
async function materialFlush(){
 const s=materialSession;clearTimeout(s.timer);
 if(s.pending)return s.pending;
 if(!s.dirty)return;
 const epoch=s.epoch,id=s.doc.id;
 const active=()=>s.epoch===epoch&&s.doc?.id===id;
 const job=Promise.resolve().then(async()=>{
  while(active()&&s.dirty){
   const seq=s.editSeq,rev=s.revision;
   // Ink revision objects are immutable; copy the mutable document shell only.
   const doc=s.doc.type==='handwriting'?materialSnapshot(s.doc):structuredClone(s.doc);
   s.writing={doc,rev};s.dirty=false;s.error='';
   try{
    if(doc.type==='handwriting'){
     // A complete independent recovery version must be durable before CAS.
     if(!s.recoveryId||!s.recoveryPending||s.recoveryFailed)materialInkJournalWrite(s);
     await s.recoveryPending;
     if(!active())return;
    }
    const revision=await materialStore('put',{id,revision:rev,doc});
    if(!active())return;
    s.revision=revision;s.ackSeq=seq;s.inkBase=doc.type==='handwriting'?doc:null;
    s.rows=[materialMeta(doc),...s.rows.filter(r=>r.id!==id)];
    if(s.editSeq===seq){
     materialInkJournalClear(id,s.recoveryId,s.recoveryOriginalRaw);const recoveryId=s.recoveryId;
     // Rotate before awaiting deletion: a new operation must own a new ID.
     materialInkRecoveryUnlock(s);s.recoveryId=null;s.recoveryOriginalRaw=null;s.recoveryPending=null;s.recoveryFailed=false;s.journalWarning='';s.conflict=false;s.recoveryNote=s.recoveryNote.startsWith('Восстановлены')?s.recoveryNote:'';
     if(recoveryId)try{await materialInkRecoveryRemove(recoveryId);}catch{}
     if(active())s.recoveryVersions=s.recoveryVersions.filter(e=>e.id!==recoveryId);
    }
   }catch(e){
    if(active()){
     s.dirty=true;s.conflict=doc.type==='handwriting'&&String(e.message||e).includes('Материал изменён в другом окне');
     if(doc.type==='handwriting'&&s.conflict){try{await s.recoveryPending;await materialInkRecoveryPersist(materialInkRecoveryEntry(s));}catch{s.journalWarning='Не удалось сохранить отдельную версию. Не закрывайте материал; сохраните его в файл.';}}
     s.error=String(e.message||e)+'. Изменения остались открыты. Доступно сохранение материала в файл.';
     if(doc.type==='handwriting')await materialInkRefreshVersions();
    }
    throw e;
   }finally{if(active())s.writing=null;}
  }
 });
 s.pending=job;materialNotify();
 try{await job;}finally{if(active()&&s.pending===job){s.pending=null;materialNotify();materialCatalog();}}
}
function materialBusy(root){
 const s=materialSession;s.busy=true;root.inert=true;let done;
 s.idle=new Promise(resolve=>{done=resolve;});
 return ()=>{s.busy=false;s.idle=null;root.inert=false;done();};
}
globalThis.qoMaterialNeedsFlush=()=>Boolean(materialInkBusy()||materialSession.pending||materialSession.dirty||materialSession.busy);
globalThis.qoMaterialFlush=async()=>{if(materialInkBusy())throw Error('Завершите действие в рукописном материале');if(materialSession.idle)await materialSession.idle;await materialFlush();};
window.addEventListener('beforeunload',e=>{if(globalThis.qoMaterialNeedsFlush()){e.preventDefault();e.returnValue='';}});
// Stable IDs and the existing routes are also used by the compact catalog controls.
const materialTypeGlyph=key=>({lecture:'pages',mini:'file-text',script:'play',post:'layout-template',handwriting:'pencil'})[key]||'file-text';
function materialCatalog(){
 const s=materialSession,list=materialControl('list');if(!list)return;
 const links=new Map(s.directory.data.links.map(l=>[l.id,l]));
 const within=row=>{
  const link=links.get(row.id);
  if(s.globalSearch&&s.query)return true;
  if(s.collection==='favorites')return link?.favorite;
  if(s.collection==='recent')return Boolean(link?.opened);
  if(s.collection==='folder'||s.collection==='root')return (link?.folder||null)===s.folder;
  return true;
 };
 const rows=s.rows.filter(row=>within(row)&&(!s.filter||row.type===s.filter)&&[row.title,row.topic,...row.tags].join(' ').toLocaleLowerCase().includes(s.query.toLocaleLowerCase()))
 .sort((a,b)=>{
  if(s.sort==='title')return a.title.localeCompare(b.title,'ru')||a.id.localeCompare(b.id);
  if(s.sort==='created')return (b.createdAt||'').localeCompare(a.createdAt||'');
  if(s.collection==='recent'&&s.sort==='recent')return (links.get(b.id)?.opened||'').localeCompare(links.get(a.id)?.opened||'');
  return s.sort==='old'?a.updatedAt.localeCompare(b.updatedAt):b.updatedAt.localeCompare(a.updatedAt);
 });
 if(list.contains(materialMenu?.menu)){list.dataset.pendingRefresh='true';return;}
 delete list.dataset.pendingRefresh;
 const total=materialControl('visible-total');if(total)total.textContent='В разделе: '+rows.length;
 const commands=[['open','Открыть'],['rename','Переименовать'],['duplicate','Создать копию'],['move','Переместить в папку'],['export','Сохранить в файл'],['delete','Удалить']];
 list.innerHTML=rows.map(row=>'<div class="ms-catalog-row" draggable="true"><button data-material-id="'+esc(row.id)+'" aria-current="'+(row.id===s.doc?.id)+'"><strong title="'+esc(row.title)+'">'+esc(row.title)+'</strong><span class="ms-kind">'+qoWorkIcon(materialTypeGlyph(row.type),16)+MATERIAL_TYPES[row.type]+'</span><time>'+esc(new Date(row.updatedAt).toLocaleDateString('ru'))+'</time></button><button data-qo-command="tool" data-row-action="favorite" aria-label="Избранное" title="'+(links.get(row.id)?.favorite?'Убрать из избранного':'Добавить в избранное')+'" aria-pressed="'+Boolean(links.get(row.id)?.favorite)+'">'+qoWorkIcon('star',16)+'</button><details class="ms-catalog-menu"><summary data-qo-command="tool" aria-label="Команды материала '+esc(row.title)+'" title="Команды материала">'+qoWorkIcon('ellipsis',17)+'</summary><div>'+commands.map(([key,title])=>'<button data-qo-command="'+(key==='delete'?'danger':'command')+'" data-row-action="'+key+'">'+title+'</button>').join('')+'</div></details></div>').join('')||(!s.rows.length&&!s.query&&!s.filter&&s.collection==='all'?'<div class="di-studio-empty" data-empty-library><strong>Здесь появятся твои материалы.</strong></div>':'<div class="di-studio-empty"><strong>'+(s.query||s.filter?'Ничего не найдено':'В этом разделе пока нет материалов')+'</strong><p>'+(s.query||s.filter?'Измени запрос или тип материала.':'Создай материал или открой файл QMATERIAL. Каталог хранит лекции, сценарии и рукописи.')+'</p></div>');
 list.ondragstart=e=>{const row=e.target.closest('.ms-catalog-row');if(row)e.dataTransfer.setData('application/x-qo-material',row.querySelector('[data-material-id]').dataset.materialId);};
 list.oncontextmenu=e=>{
  const menu=e.target.closest('.ms-catalog-row')?.querySelector('details');if(!menu)return;
  e.preventDefault();if(!menu.open)menu.firstElementChild.click();menu.querySelector('button').focus();
 };
 list.onclick=e=>{
  const button=e.target.closest('button');if(!button)return;
  const id=button.closest('.ms-catalog-row').querySelector('[data-material-id]').dataset.materialId;
  materialCatalogCommand(id,button.dataset.rowAction||'open');
 };
}
function materialCatalogCommand(id,action){
 const s=materialSession,row=s.rows.find(r=>r.id===id);if(!row)return;
 materialCloseMenu();
 if(action==='move'){materialMoveDialog('document',id);return;}
 if(action==='favorite'){void materialAction(()=>materialSaveDirectory(dir=>{const l=materialDirectoryLink(dir,id);l.favorite=!l.favorite;}));return;}
 if(action==='export'&&id===s.doc?.id){void materialExport().catch(e=>{s.error=e.message;materialNotify();});return;}
 if(action==='open'){s.catalogTop=materialControl('list')?.scrollTop||0;void materialAction(async()=>{await materialOpen(id);await materialSaveDirectory(dir=>{materialDirectoryLink(dir,id).opened=new Date().toISOString();});s.screen='editor';});return;}
 let title;
 if(action==='rename'){title=prompt('Новое название материала',row.title)?.trim();if(!title||title===row.title)return;
  if(title.length>240){status('Название должно содержать до 240 символов',true);return;}}
 if(action==='delete'&&!confirm('Удалить «'+row.title+'» из каталога?'))return;
 void materialAction(async()=>{
  const current=s.doc?.id===id;
  const record=current?{doc:s.doc,revision:s.revision}:await materialStore('get',{id});
  if(!record)throw Error('Материал уже удалён');
  if(action==='export'){await materialExport(record.doc);return;}
  if(action==='duplicate'){const copy=materialCopy(record.doc);copy.title=copy.title.slice(0,230)+' — копия';await materialAdd(copy);return;}
  if(action==='rename'){
   if(current){s.doc.title=title;materialChanged();await materialFlush();}
   else{const updated={...record.doc,title,updatedAt:new Date().toISOString()};await materialStore('put',{id,doc:updated,revision:record.revision});s.rows=await materialStore('list');}
   return;
  }
  const change=materialDirectoryChange(dir=>{dir.links=dir.links.filter(l=>l.id!==id);});
  await materialStore('delete',{id,revision:record.revision,change});s.directory=await materialStore('directory');s.rows=s.rows.filter(r=>r.id!==id);materialPositions.delete(id);
  if(current){materialSelect(null,0);s.screen='catalog';}
 },null,action==='duplicate'||(action!=='export'&&id===s.doc?.id));
}
function materialSelect(doc,revision){
 const s=materialSession;
 materialControl('body')?.sd02Selection?.clear();
 clearTimeout(s.timer);s.epoch++;s.editSeq=s.ackSeq=0;s.pending=s.writing=null;
 materialInkRecoveryUnlock(s);s.inkBase=doc?.type==='handwriting'?materialSnapshot(doc):null;s.recoveryNote=s.journalWarning='';s.recoveryId=null;s.recoveryOriginalRaw=null;s.recoveryPending=null;s.recoveryFailed=false;s.conflict=false;
 s.undo=[];s.redo=[];s.group=null;s.baseline=doc?materialSnapshot(doc):null;
 s.objectPanel=null;s.carousel={};s.doc=doc;s.revision=revision;s.active=doc?.blocks[0]?.items[0]?.id;s.bookmark=null;s.error='';s.dirty=false;
}
async function materialOpen(id){
 const record=await materialStore('get',{id});
 if(!record||record.doc.type==='illustration')throw Error('Материал недоступен в Studio');
 if(materialSession.doc?.id!==id||materialSession.revision!==record.revision){
  const stored=await materialCheckImages(materialValidate(record.doc)),restored=await materialInkRecover(record);
  materialSelect(stored,record.revision);
  if(restored?.doc){
   // CAS against this exact material/revision; never replace a newer document.
   const s=materialSession;s.doc=restored.doc;s.baseline=materialSnapshot(s.doc);s.recoveryId=restored.recoveryId||null;s.recoveryOriginalRaw=restored.originalRaw||null;if(s.recoveryId)materialInkRecoveryLock(s,s.recoveryId);
   s.editSeq=Math.max(1,(restored.seq||0)+1);s.dirty=true;s.recoveryNote='Восстановлены изменения рукописного материала.';materialInkJournalWrite(s);
   try{await materialFlush();}catch{/* Editable draft + explicit retry/discard are retained. */}
  }else if(restored?.note)materialSession.recoveryNote=restored.note;
 }
 await materialInkRefreshVersions();
}
async function materialAdd(doc,keepDate=false){
 if(!keepDate)doc.updatedAt=new Date().toISOString();
 const change=materialDirectoryChange(dir=>{const l=materialDirectoryLink(dir,doc.id);l.folder=materialSession.folder;l.opened=new Date().toISOString();});
 const revision=await materialStore('put',{id:doc.id,revision:0,doc,change});materialSession.directory=await materialStore('directory');
 materialSession.rows.unshift(materialMeta(doc));materialSelect(doc,revision);
}
async function materialExport(doc=materialSession.doc,options={}){
 if(!doc){status('Сначала выберите материал');return;}
 return await download(safeFile(doc.title)+(options.variant?'--'+safeFile(options.variant):'')+'.qmaterial',JSON.stringify(materialValidate(doc),null,doc.type==='handwriting'?0:2),'application/json',options);
}
async function materialSaveLibrary(){
 if(!materialSession.doc||materialSession.screen!=='editor'){status('Откройте материал в каталоге');return;}
 const id=materialSession.doc.id,epoch=materialSession.epoch;
 try{await materialFlush();const s=materialSession;if(page!=='studio'||s.doc?.id!==id||s.epoch!==epoch)return;if(!s.error&&!s.dirty&&!s.pending&&s.editSeq===s.ackSeq)wfFileNotice('Материал сохранён в библиотеке');else materialNotify();}
 catch(error){status('Не удалось сохранить материал в библиотеке: '+error.message,true);}
}
async function materialAction(run,afterDraw,redraw=true){
 const s=materialSession,root=materialRoot();if(s.busy||!root)return;
 const finish=materialBusy(root);
 try{await materialFlush();await run();}
 catch(e){
  s.error=String(e.message||e);
  if(s.error.includes('Каталог изменён')){
   s.directory=await materialStore('directory');s.rows=await materialStore('list');
   if(s.folder&&!s.directory.data.folders.some(f=>f.id===s.folder)){s.folder=null;s.collection='all';}
   if(s.screen==='catalog')materialCatalogScreen(root);
  }
  materialNotify();return;
 }
 finally{finish();}
 if(redraw)materialDraw();else materialCatalog();
 afterDraw?.();
}
async function materialMount(){
 qwStudyFonts();
 const root=materialRoot(),s=materialSession;
 if(!root)return;
 if(s.ready){materialDraw();return;}
 if(s.mounting){await s.mounting;return;}
 materialLoadView();root.textContent='Открытие каталога…';
 s.mounting=(async()=>{
  s.directory=await materialStore('directory');s.rows=await materialStore('list');
  s.rows.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
  s.screen='catalog';
  await materialInkRefreshVersions();await qoRestoreStudioView();
  s.ready=true;if(materialRoot())materialDraw();
 })().catch(e=>{if(materialRoot())materialRoot().textContent='Не удалось открыть каталог. '+String(e.message||e);});
 try{await s.mounting;}finally{s.mounting=null;}
}
function materialCreateDialog(options){
 materialCloseMenu();
 const dialog=qwDialog('Новый материал','<form id="ms-create-material" class="ms-new-form"><label>Тип материала<select size="5" data-ms="newtype">'+options+'</select></label><div class="ms-create-fields"><div class="ms-type-hint" aria-live="polite"></div><label>Название<input data-ms="new-title" maxlength="240"></label><label hidden>Ориентация A4<select data-ms="orientation"><option value="portrait">Книжная</option><option value="landscape">Альбомная</option></select></label></div></form>','<button type="button" data-qo-command="command" data-ms-cancel>Отмена</button><button data-qo-command="primary" class="qw-primary" data-ms="create" type="submit" form="ms-create-material">Создать</button>');
 dialog.classList.add('ms-create-dialog');
 const type=dialog.querySelector('select'),name=dialog.querySelector('input');
 type.selectedIndex=0;
 const hints={lecture:'Разделы, объяснения и иллюстрации для занятия.',mini:'Короткое объяснение одной идеи.',script:'Сцены, таймкоды и режиссёрские заметки.',post:'Текст с иллюстрациями для публикации.',handwriting:'Листы A4 для письма и чертежей.'};
 const hint=dialog.querySelector('.ms-type-hint'),explain=()=>{hint.innerHTML=qoWorkIcon(materialTypeGlyph(type.value),18)+'<span>'+hints[type.value]+'</span>';};explain();dialog.querySelector('[data-ms-cancel]').onclick=()=>dialog.close();
 let suggestion=MATERIAL_TYPES[type.value];name.value=suggestion;
 const paper=dialog.querySelector('[data-ms="orientation"]');
 type.onchange=()=>{paper.parentElement.hidden=type.value!=='handwriting';const useDefault=!name.value.trim()||name.value===suggestion;suggestion=MATERIAL_TYPES[type.value];if(useDefault)name.value=suggestion;explain();};
 name.focus();name.select();
 dialog.querySelector('form').onsubmit=e=>{
  e.preventDefault();const draft=materialNew(type.value,paper.value);draft.title=name.value.trim()||draft.title;dialog.close();
  void materialAction(async()=>{await materialAdd(draft);materialSession.screen='editor';},()=>materialFocusText(draft.blocks[0].items[0].id,true));
 };
}

function materialScienceStrip(){
 const controls=[['graph','chart-line','График'],['diagram','shapes','Физическая схема'],['geometry','triangle','Чертёж'],['formula','formula-editor','Формула']];
 return '<div class="ms-science-strip" role="group" aria-label="Научные объекты"><span class="ms-science-label">Вставить</span>'+
 controls.map(([key,icon,name])=>'<button type="button" data-ms-quick="'+key+'" title="Вставить: '+name+'">'+qoWorkIcon(icon,16)+'<span>'+name+'</span></button>').join('')+
 '<button type="button" data-ms="science-edit" hidden></button></div>';
}
function materialBindScienceStrip(root){
 for(const b of root.querySelectorAll('[data-ms-quick]')){
  b.onmousedown=e=>e.preventDefault();
  b.onclick=()=>{const loc=materialObjectLocation(materialSession.active);if(!loc){status('Сначала выберите раздел или объект материала');return;}
   const text=['text','quote','note'].includes(loc.item.kind);
   materialChooseInsertion(b.dataset.msQuick,text?null:loc.item.id);
  };
 }
}
function materialScienceContext(root,entry){
 const edit=root.querySelector('[data-ms="science-edit"]');if(!edit)return;
 const on=entry&&['graph','diagram'].includes(entry.kind);edit.hidden=!on;edit.onclick=null;
 if(on){edit.textContent=entry.kind==='graph'?'Изменить график':entry.drawing==='geometry'?'Изменить чертёж':'Изменить схему';
  edit.onclick=()=>materialOpenScience(entry.kind,entry);}
 root.classList.toggle('ms-figure-context',!!entry);
}

function materialToolbar(){
 const button=materialButton;
 const group=(label,controls)=>'<div class="ms-tool-group di-group" data-qo-command-group="toolbar" role="group" aria-label="'+label+'">'+controls+'</div>';
 const icon=(key,symbol,label)=>button(key,qoWorkIcon(symbol),'title="'+label+'" aria-label="'+label+'"');
 const fonts=Object.entries(QW_TEXT_FONTS).map(entry=>{const [id,name]=qwFontChoice(entry);return '<option value="'+id+'">'+esc(name)+'</option>';}).join('');
 const panelWidth=(key,label)=>'<label>'+label+'<select data-ms="'+key+'"><option value="auto">По ширине окна</option><option value="narrow">Компактная</option><option value="wide">Увеличенная</option></select></label>';
 const view='<details class="ms-view"><summary data-qo-command="command">Вид</summary><div><label>Ширина листа<select data-ms="page-width"><option value="compact">Компактная</option><option value="wide">Широкая</option></select></label><label>Масштаб<select data-ms="editor-zoom">'+[75,90,100,110,125,150].map(v=>'<option value="'+v+'">'+v+'%</option>').join('')+'</select></label>'+panelWidth('outline-width','Ширина содержания')+panelWidth('properties-width','Ширина свойств')+'</div></details>';
 return '<div class="ms-tools" role="toolbar" aria-label="Редактирование материала">'+
 group('История',icon('undo','undo','Отменить')+icon('redo','redo','Повторить'))+
 group('Шрифт и размер','<select data-ms="font" aria-label="Гарнитура"><option value="">—</option>'+fonts+'</select><input data-ms="size" title="Кегль, пт" aria-label="Кегль в пунктах" inputmode="decimal">')+
 group('Начертание и цвет',button('bold','<b>Ж</b>','title="Полужирный" aria-label="Полужирный"')+button('italic','<i>К</i>','title="Курсив" aria-label="Курсив"')+button('underline','<u>Ч</u>','title="Подчёркивание" aria-label="Подчёркивание"')+'<input data-ms="color" type="color" title="Цвет текста" aria-label="Цвет текста">')+
 group('Абзац и списки','<select data-ms="align" title="Выравнивание" aria-label="Выравнивание"><option value="">—</option><option value="left">Слева</option><option value="center">По центру</option><option value="right">Справа</option><option value="justify">По ширине</option></select>'+icon('bullet','bullet','Маркированный список')+icon('numbered','numbered','Нумерованный список'))+
 group('Форматирование',materialParagraphTools()+qwLibraryMarkup(false).replace('Текущему заданию','Текущему фрагменту'))+
 group('Вставка',materialInsertionTools())+group('Представление',view)+'</div>';
}
function materialBindFile(root){
 const control=materialControl;
 const file=root.querySelector('#material-file');
 if(control('open'))control('open').onclick=()=>file.click();
 file.onchange=()=>{const selected=file.files[0];file.value='';if(selected)void materialAction(async()=>{
  if(selected.size>MATERIAL_LIMIT)throw Error('Файл больше 64 МБ');
  let raw;try{raw=JSON.parse(await selected.text());}catch(e){if(!(e instanceof SyntaxError))throw e;throw Error('Не удалось прочитать QMATERIAL: файл не содержит корректный JSON.');}
  const imported=await materialCheckImages(materialValidate(raw));
  if(imported.type==='illustration')throw Error('Откройте иллюстрацию в банке иллюстраций.');
  const existing=await materialStore('get',{id:imported.id});
  if(existing && bankStableJSON(existing.doc)===bankStableJSON(imported)){materialSelect(imported,existing.revision);materialSession.screen='editor';return;}
  await materialAdd(existing?materialCopy(imported):imported,!existing);materialSession.screen='editor';
 });};
}
function materialCatalogScreen(root){
 const s=materialSession;
 materialControl('body')?.sd02Selection?.clear();
 materialCloseMenu();root.onfocusin=null;root.onkeydown=null;
 const old=root.querySelector('.ms-directory-list');if(old)s.catalogTop=old.scrollTop;
 const opts=Object.entries(MATERIAL_TYPES).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('');
 root.className='material-studio ms-directory di-workspace di-studio-library';
 root.innerHTML='<main class="ms-directory-main"><header><div class="di-studio-heading"><span class="di-kicker">Quantum Studio</span><h1>Каталог материалов</h1></div><div class="ms-bar di-toolbar" data-qo-command-group="toolbar">'+
  materialButton('new',qoWorkIcon('plus',16)+' Новый материал','','primary')+materialButton('open',qoWorkIcon('folder',16)+' Открыть файл','title="Открыть материал QMATERIAL"')+materialButton('atlas','Научный атлас','aria-haspopup="dialog"')+materialArchiveControls()+
  '<input hidden type="file" id="material-file" accept=".qmaterial"></div></header><div class="ms-directory-layout"><nav data-ms="folders" aria-label="Каталог материалов"></nav><div class="ms-folder-divider" role="separator" aria-label="Ширина панели папок" aria-orientation="vertical" aria-valuemin="180" aria-valuemax="520" tabindex="0"></div><section class="ms-directory-results"><div class="di-studio-register-head"><h2 data-ms="location"></h2><button type="button" class="ms-resume-link" data-ms="resume-material" data-qo-command="command" hidden></button><output data-ms="visible-total" aria-live="polite"></output></div><div class="ms-filters">'+
  '<label>Поиск<input type="search" data-ms="search" placeholder="Название или тег"></label>'+
  '<label>Область поиска<select data-ms="scope"><option value="local">В разделе</option><option value="all">Везде</option></select></label><label>Тип материала<select data-ms="filter"><option value="">Все типы</option>'+opts+'</select></label>'+
  '<label>Сортировка<select data-ms="sort"><option value="recent">По последнему изменению</option><option value="created">По дате создания</option><option value="old">Ранние изменения</option><option value="title">По названию</option></select></label></div>'+
  '<div class="di-studio-columns" aria-hidden="true"><span>Материал</span><span>Вид</span><span>Изменён</span></div><div class="ms-directory-list" data-ms="list"></div></section></div></main><div data-ms="status" role="alert"></div>';
 materialDirectoryNav();materialBindFolderWidth(root);materialControl('location').textContent=({all:'Все материалы',root:'Верхний уровень',favorites:'Избранное',recent:'Недавние'})[s.collection]||materialFolderPath(s.directory.data,s.folder);
 const scope=materialControl('scope');scope.value=s.globalSearch?'all':'local';scope.onchange=()=>{s.globalSearch=scope.value==='all';s.catalogTop=0;materialCatalog();materialControl('list').scrollTop=0;};
 for(const [name,key] of [['search','query'],['filter','filter'],['sort','sort']]){
  const el=materialControl(name);el.value=s[key];el[name==='search'?'oninput':'onchange']=()=>{s[key]=el.value;s.catalogTop=0;materialCatalog();materialControl('list').scrollTop=0;};
 }
 const resume=materialControl('resume-material'),opened=s.directory.data.links.filter(l=>l.opened).sort((a,b)=>b.opened.localeCompare(a.opened)),recent=(s.doc&&s.rows.find(r=>r.id===s.doc.id))||opened.map(l=>s.rows.find(r=>r.id===l.id)).find(Boolean);
 if(recent){resume.hidden=false;resume.innerHTML=qoWorkIcon('clock',15)+' Продолжить';resume.title='Продолжить: '+recent.title;resume.setAttribute('aria-label',resume.title);resume.onclick=()=>materialCatalogCommand(recent.id,'open');}
 materialControl('new').onclick=()=>materialCreateDialog(opts);materialBindFile(root);materialArchiveBind();
 const atlasEntry=materialControl('atlas');atlasEntry.onclick=async()=>{try{await qoScientificLibrary04Open({session:root});if(!atlasEntry.isConnected)return;const rows=await materialStore('list');if(atlasEntry.isConnected){s.rows=rows;materialCatalog();}}catch(e){if(atlasEntry.isConnected)status(e.message,true);}};
 materialCatalog();materialNotify();const list=materialControl('list');list.scrollTop=s.catalogTop;list.onscroll=()=>{if(list.isConnected)s.catalogTop=list.scrollTop;};
 if(typeof qoDesign05TeachingShelf==='function')qoDesign05TeachingShelf(root);
}
function materialDraw(position){
 const root=materialRoot(),s=materialSession,doc=s.doc;if(!root)return;
 if(s.screen==='catalog'||!doc){materialCatalogScreen(root);return;}
 if(doc.type==='handwriting'){materialControl('body')?.sd02Selection?.clear();materialInkMount(root,doc);return;}
 const pos=position||materialPosition();
 materialCloseMenu();
 const body=materialControl('body');
 if(doc&&body?.studioDocument===doc&&body.refreshSections){
  body.refreshSections();materialProperties();materialOutline();materialRestorePosition(pos);materialScrollSection();body.sd02Selection?.restore();return;
 }
 const opts=Object.entries(MATERIAL_TYPES).map(([key,name])=>'<option value="'+key+'">'+name+'</option>').join('');
 const button=materialButton;
 root.sd01Arrange=null;
 root.className='material-studio di-workspace di-studio-desk sd01-desk'+(s.left?' ms-left':'')+((s.right||s.objectPanel)&&doc?' ms-right':'');
 root.innerHTML='<div class="ms-bar di-studio-commandbar di-toolbar">'+
 '<div class="di-group di-studio-docnav" data-qo-command-group="toolbar" role="group" aria-label="Навигация">'+button('to-catalog',qoWorkIcon('arrow-left')+' Каталог','aria-label="К каталогу"')+
 '</div>'+
 '<div class="di-group di-studio-editoractions" data-qo-command-group="toolbar" role="group" aria-label="Работа с материалом">'+button('left','Содержание','aria-controls="sd01-outline" aria-expanded="'+s.left+'"')+button('right','Инструменты и свойства','aria-controls="material-properties" aria-expanded="'+s.right+'"')+button('read',qoWorkIcon('eye',16)+' Читать','class="di-command di-command--primary"')+'</div>'+
 '<div class="di-group di-studio-fileactions" data-qo-command-group="utilities" role="group" aria-label="Файлы и публикация">'+button('new',qoWorkIcon('plus',16),'title="Новый материал" aria-label="Новый материал"')+button('open',qoWorkIcon('folder',16),'title="Открыть файл" aria-label="Открыть файл"')+materialArchiveControls()+button('export','QMATERIAL','title="Экспорт QMATERIAL" aria-label="Экспорт QMATERIAL"')+materialExportMenu(doc)+'</div>'+
 '<input hidden type="file" id="material-file" accept=".qmaterial"></div><div class="ms-layout">'+
 '<aside class="ms-catalog ms-navigation" id="sd01-outline" aria-label="Содержание документа"><div data-ms="outline"></div></aside>'+
 '<section class="ms-editor">'+(doc?materialToolbar()+materialScienceStrip()+'<div class="ms-scroll"><div class="ms-page"><div class="ms-head"><span>'+MATERIAL_TYPES[doc.type]+'</span><textarea data-ms="title" aria-label="Название материала" title="Переименовать материал" maxlength="240" rows="1"></textarea></div><article data-ms="body"></article><div class="ms-section-footer">'+button('add-section','+ Добавить раздел')+'</div></div></div>':
 '<div class="ms-empty"><h1>Студия</h1><p>Создайте первый материал или откройте файл QMaterial.</p></div>')+'</section>'+
 (doc?'<aside class="ms-properties" id="material-properties" aria-label="Свойства"><div data-ms="object-properties"></div><div class="ms-document-properties" data-ms="doc-properties"><div class="ms-panel-heading"><h2>Свойства материала</h2><button data-qo-command="tool" type="button" data-ms="close-properties" aria-label="Закрыть панель свойств" title="Закрыть">'+qoWorkIcon('x',16)+'</button></div><div class="ms-property-group"><h3>Материал</h3><label class="ms-property-field"><span>Предмет</span><input data-ms="subject" maxlength="120"></label><label class="ms-property-field"><span>Класс</span><input data-ms="grade" maxlength="40"></label><label class="ms-property-field"><span>Тема</span><input data-ms="topic" maxlength="240"></label><label class="ms-property-field"><span>Тематические теги</span><input data-ms="tags" placeholder="Через запятую"></label><label class="qo-choice ms-notes-toggle"><input type="checkbox" data-ms="show-notes"><span>Показывать заметки</span></label></div><div class="ms-property-actions" role="group" aria-label="Действия с материалом">'+button('duplicate','Создать копию')+button('delete','Удалить материал')+'</div></div></aside>':'')+'</div><div data-ms="status" role="alert"></div>';
 const control=materialControl;
 control('to-catalog').onclick=()=>{materialRememberPosition();void materialAction(()=>{s.screen='catalog';});};
 materialArchiveBind();
 control('new').onclick=()=>materialCreateDialog(opts);
 control('left').onclick=()=>{const position=materialPosition();s.left=!s.left;root.classList.toggle('ms-left',s.left);control('left').setAttribute('aria-expanded',s.left);materialRestorePosition(position);materialSaveView();};
 materialBindFile(root);
 materialCatalog();materialNotify();
 if(!doc)return;
 const view=()=>{
  root.dataset.pageWidth=s.pageWidth;root.querySelector('.ms-page').style.zoom=s.editorZoom/100;
  control('page-width').value=s.pageWidth;control('editor-zoom').value=String(s.editorZoom);
  for(const [key,field] of [['outlineWidth','outline-width'],['propertiesWidth','properties-width']]){root.dataset[key]=s[key];control(field).value=s[key];}
 };
 control('page-width').onchange=e=>{s.pageWidth=e.target.value;view();materialSaveView();};
 control('editor-zoom').onchange=e=>{s.editorZoom=Number(e.target.value);view();materialSaveView();};
 for(const [key,field] of [['outlineWidth','outline-width'],['propertiesWidth','properties-width']])control(field).onchange=e=>{const pos=materialPosition();s[key]=e.target.value;view();materialRestorePosition(pos);materialSaveView();};view();
 control('add-section').onclick=()=>materialBlockOperation(doc.blocks.at(-1),'add');
 control('right').onclick=()=>{const position=materialPosition();s.right=!root.classList.contains('ms-right');s.objectPanel=null;materialProperties();materialRestorePosition(position);materialSaveView();};
 control('close-properties').onclick=()=>{const position=materialPosition();s.right=false;s.objectPanel=null;materialProperties();materialRestorePosition(position);materialSaveView();control('right')?.focus({preventScroll:true});};
 control('read').onclick=()=>{materialRememberPosition();control('body')?.sd02Selection?.clear();const loc=materialObjectLocation(s.active);materialReader.index=loc?doc.blocks.indexOf(loc.block):0;materialRead();};
 control('export').onclick=()=>materialExport().catch(e=>{s.error=e.message;materialNotify();});
 for(const command of ['duplicate','delete'])control(command).onclick=()=>materialCatalogCommand(doc.id,command);
 root.onfocusin=e=>{
  materialMarkSection(e.target.closest('[data-section]')?.dataset.section);
  if(e.target.matches('[data-block=title],.ms-timing input')){
   const section=doc.blocks.find(b=>b.id===e.target.closest('[data-section]').dataset.section);
   s.active=section.items[0].id;s.bookmark=null;
  }
  if(e.target.matches('[data-ms=title],[data-block=title],.ms-timing input')){
   if(s.objectPanel){s.objectPanel=null;materialProperties();}materialTextTools(false);
  }
 };
 control('title').value=doc.title;
 control('title').oninput=e=>{const title=e.target.value.trim();if(title){doc.title=title;const row=s.rows.find(r=>r.id===doc.id);if(row)row.title=title;materialCatalog();materialChanged();}};
 control('title').onblur=e=>{e.target.value=doc.title;};
 materialBindExport(doc);
 control('show-notes').checked=!s.hideNotes;
 control('show-notes').onchange=e=>{s.hideNotes=!e.target.checked;
  if(s.hideNotes&&materialObjectLocation(s.active)?.item.kind==='note'){s.active=doc.blocks.flatMap(b=>b.items).find(i=>i.kind!=='note')?.id||s.active;s.bookmark=null;}
  materialDraw();};
 for(const k of ['undo','redo']){control(k).disabled=!s[k].length;control(k).onmousedown=e=>e.preventDefault();control(k).onclick=()=>materialHistory(k);}
 root.onkeydown=e=>{
  if(e.key==='Escape'&&!e.defaultPrevented&&!materialMenu&&!root.querySelector('dialog[open]')){
   e.preventDefault();
   const selection=control('body')?.sd02Selection;if(selection?.count){selection.clear();return;}
   if(s.objectPanel){s.objectPanel=null;materialProperties();}
   else control('to-catalog').click();
   return;
  }
  if(!e.defaultPrevented&&(e.ctrlKey||e.metaKey)&&!e.altKey&&e.target.closest('[data-ms-text]')&&['KeyZ','KeyY'].includes(e.code)){
   e.preventDefault();materialHistory(e.code==='KeyY'||e.shiftKey?'redo':'undo');

  }
 };
 for(const key of ['subject','grade','topic']){const field=control(key);field.value=doc[key]||'';field.onchange=()=>{if(field.value.trim())doc[key]=field.value.trim();else delete doc[key];materialChanged();};}
 control('tags').value=doc.tags.join(', ');
 control('tags').onchange=e=>{const tags=[...new Set(e.target.value.split(',').map(v=>v.trim()).filter(Boolean))];
  if(tags.length>32||tags.some(t=>t.length>64)){e.target.value=doc.tags.join(', ');status('До 32 тегов по 64 символа',true);return;}doc.tags=tags;materialChanged();};
 const scroll=root.querySelector('.ms-scroll');scroll.dataset.docId=doc.id;
 // Pointer, keyboard and wheel gestures return the outline to live scroll tracking.
 const releaseOutline=()=>{scroll.sd01OutlineTarget=null;};
 scroll.addEventListener('pointerdown',releaseOutline,{passive:true});scroll.addEventListener('wheel',releaseOutline,{passive:true});
 scroll.addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' '].includes(e.key))releaseOutline();});
 let scrollFrame=0;scroll.onscroll=()=>{if(!scrollFrame)scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;if(scroll.isConnected)materialScrollSection();});};
 materialBindScienceStrip(root);materialContent(root,doc);materialProperties();
 const last=materialPositions.get(doc.id);if(!pos&&last&&materialObjectLocation(last.active)){s.active=last.active;s.bookmark=last.mark;}
 materialRestorePosition(pos?.docId===doc.id?pos:materialPositions.get(doc.id));materialScrollSection();
 // Native authoring desk: keep the current editing context on screen; advanced typesetting
 // is the same working set of controls, disclosed in place (never cloned).
 const bar=root.querySelector('.ms-editor>.ms-tools'),groups=bar?[...bar.children]:[];
 if(groups.length===7){
  const advanced=groups.slice(1,5),key='diStudioTypeOpen';
  const trigger=document.createElement('button');trigger.type='button';trigger.className='di-studio-type';
  trigger.innerHTML='<b aria-hidden="true">Aa</b> Набор и абзац';trigger.setAttribute('aria-controls',advanced.map((el,i)=>(el.id='di-ms-type-'+i)).join(' '));
  const draw=()=>{trigger.setAttribute('aria-expanded',String(Boolean(s[key])));advanced.forEach(el=>{el.hidden=!s[key];});};
  trigger.onmousedown=e=>e.preventDefault();trigger.onclick=()=>{s[key]=!s[key];draw()};groups[0].after(trigger);draw();
 }
 materialStudioDesk(root,bar);
}

/* Arrange the actual bound controls, not visually similar duplicate buttons.
   A closed inspector gives its text/science controls back to the editor. */
function materialStudioDesk(root,tools){
 if(!tools)return;
 const header=root.querySelector('.di-studio-commandbar'),properties=root.querySelector('.ms-properties'),science=root.querySelector('.ms-science-strip');
 const compose=document.createElement('div');compose.className='sd01-compose';compose.setAttribute('role','group');compose.setAttribute('aria-label','Редактирование и вид');
 for(const name of ['История','Вставка','Представление']){
  const group=Array.from(tools.children).find(el=>el.getAttribute('aria-label')===name);
  if(group)compose.append(group);
 }
 header.querySelector('.di-studio-fileactions').before(compose);
 const context=document.createElement('section');context.className='sd01-context';context.setAttribute('aria-label','Инструменты материала');
 context.append(tools,science);
 const rail=document.createElement('div');rail.className='sd01-dock';root.querySelector('.ms-scroll').before(rail);
 root.sd01Arrange=()=>{
  const open=root.classList.contains('ms-right'),target=open?properties:rail;
  if(context.parentElement!==target)target.prepend(context);
  rail.hidden=open;
 };
 root.sd01Arrange();
}
function materialProperties(){
 const s=materialSession,root=materialRoot(),host=materialControl('object-properties');if(!host)return;
 const loc=materialObjectLocation(s.objectPanel);
 const figure=loc&&root.querySelector('[data-ms-object="'+loc.item.id+'"] figure');
 if(!figure)s.objectPanel=null;materialScienceContext(root,figure?loc.item:null);
 root.classList.toggle('ms-right',Boolean(s.right||s.objectPanel));
 root.sd01Arrange?.();
 materialControl('right').setAttribute('aria-expanded',String(Boolean(s.right||s.objectPanel)));
 materialControl('doc-properties').hidden=Boolean(s.objectPanel);
 host.replaceChildren();
 for(const obj of root.querySelectorAll('[data-ms-object][aria-current]'))obj.removeAttribute('aria-current');
 if(!figure)return;
 figure.parentElement.setAttribute('aria-current','true');
 const heading=document.createElement('div');heading.className='ms-panel-heading';
 const title=document.createElement('h2');title.textContent={image:'Изображение',graph:'График',diagram:'Схема'}[loc.item.kind];
 const close=document.createElement('button');close.type='button';close.className='ms-close-properties';close.dataset.qoCommand='tool';close.innerHTML=qoWorkIcon('x',16);close.title='Закрыть панель свойств';close.setAttribute('aria-label','Закрыть панель свойств');
 close.onclick=()=>{const position=materialPosition();s.right=false;s.objectPanel=null;materialProperties();materialRestorePosition(position);materialSaveView();(figure.isConnected?figure:materialControl('right'))?.focus({preventScroll:true});};
 heading.append(title,close);host.append(heading);
 if(loc.item.kind==='image')materialImageSettings(loc.item,figure,host);else materialScienceSettings(loc.item,host);
}
function materialSelectFigure(entry,figure){
 figure.tabIndex=0;figure.setAttribute('role','button');figure.setAttribute('aria-label','Свойства: '+(entry.caption||{image:'иллюстрация',graph:'график',diagram:'схема'}[entry.kind]));
 // Reopening the same inspector should use the same scroll anchor as closing it.
 const select=()=>{const pos=materialPosition(materialSession.active===entry.id&&!materialSession.objectPanel?undefined:entry.id);materialMarkSection(figure.closest('[data-section]')?.dataset.section);const s=materialSession;s.active=entry.id;s.bookmark=null;s.objectPanel=entry.id;materialProperties();materialRestorePosition(pos);materialTextTools(false);};
 figure.onclick=select;figure.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select();}};
}
function materialTextTools(enabled){
 const tools=materialRoot()?.querySelector('.ms-tools');if(!tools)return;
 for(const key of ['font','size','bold','italic','color','underline','bullet','numbered','align','line','before','after','indent'])materialControl(key).disabled=!enabled;
 for(const menu of tools.querySelectorAll('.ms-paragraph,.qw-author-library'))menu.firstElementChild.setAttribute('aria-disabled',String(!enabled));
}
function materialContent(root,doc){
 const s=materialSession,body=materialControl('body');
 materialBindInsertion(body);
 // Chromium dispatches click on the common ancestor of press and release.
 // A drag starting in an editable must never trigger the blank-page caret action.
 let pressedInText=false;
 body.addEventListener('pointerdown',e=>{
  const origin=e.button===0?e.target.closest('[data-ms-text],[data-block=title]'):null;
  pressedInText=Boolean(origin);
  body.finishTextSelection=origin?()=>{
   if(!e.ctrlKey&&!e.metaKey&&!body.classList.contains('ms-cross')&&(body.sd02Selection?.count||0)<=1&&origin.dataset.msText&&origin.isConnected&&qwLiveRange(origin))remember(origin);
  }:null;
 },true);
 body.onclick=e=>{
  if(e.detail&&pressedInText)return;
  if(e.target!==body&&!e.target.matches('[data-section],.ms-object,.ms-section-head:empty'))return;
  const section=e.target.closest('[data-section]')||body.lastElementChild;
  const block=doc.blocks.find(b=>b.id===section?.dataset.section);if(!block||block.collapsed)return;
  const last=block.items.filter(i=>i.kind!=='note'||!s.hideNotes).at(-1);
  const target=e.target.closest('[data-ms-object]')?.querySelector('[data-ms-text]')?.dataset.msText;
  if(target||last?.kind==='text')materialFocusText(target||last.id);
  else{const next=materialText();block.items.push(next);s.active=next.id;s.bookmark=null;materialChanged();materialDraw();materialFocusText(next.id);}
 };
 body.studioDocument=doc;
 let typing=null,selection=null;
 const surface=()=>body.querySelector('[data-ms-text="'+s.active+'"]');
 const item=()=>materialObjectLocation(s.active)?.item;
 function remember(el){if(!el)return;if(s.objectPanel){s.objectPanel=null;materialProperties();}materialTextTools(true);const mark=qwLiveBookmark(el);if(mark){s.active=el.dataset.msText;s.bookmark=mark;refresh(el);}}
 function appearance(el=surface()){
  if(selection?.count)return sd02FormatAppearance(selection.parts());
  if(!el)return {};
  const {style}=qwSelectionAppearance(el,qwLiveRange(el));
  if(typing?.el===el&&JSON.stringify(qwLiveBookmark(el))===typing.mark)Object.assign(style,typing.style);
  return style;
 }
 function refresh(el){
  const style=appearance(el),selected=Boolean(selection?.count);
  materialControl('size').value=style.size??'';materialControl('font').value=style.font||'';
  const color=materialControl('color');color.value=style.color||'#000000';color.title=style.color?'Цвет текста':'Разные цвета выделения';color.dataset.sd02Mixed=String(selected&&!style.color);
  const state=(value,on)=>selected&&value===undefined?'mixed':String(value===on);
  materialControl('bold').setAttribute('aria-pressed',state(style.weight,'bold'));
  materialControl('italic').setAttribute('aria-pressed',state(style.slant,'italic'));
  for(const key of ['align','line','before','after','indent'])materialControl(key).value=style[key]??'';
  materialControl('underline').setAttribute('aria-pressed',state(style.underline,true));
  for(const [key,tag] of [['bullet','ul'],['numbered','ol']]){
   const node=el&&qwLiveRange(el)?.startContainer,button=materialControl(key);
   button.disabled=!el||Boolean(selection?.count>1||selection?.parts()?.length>1);
   button.setAttribute('aria-pressed',Boolean((node?.nodeType===1?node:node?.parentElement)?.closest(tag)));
  }
 }
 function save(el,typing=false,project=true){const entry=materialObjectLocation(el.dataset.msText)?.item;entry.source=el.querySelector('span[data-qw-text-style]')?sd02FormatSource(sd02FormatClone(el)):qwLiveSource(el);el.dataset.empty=String(!entry.source.trim());if(project)sd02RefreshMaterialDecoration(el);materialChanged(typing?entry.id:null);}
 function drawSection(block,index){
  const section=document.createElement('section');
  materialSectionHeader(section,doc,block,index);
  if(block.collapsed)return section;
  function drawItem(entry,parent,hidden=false){
   if(entry.kind==='note'&&s.hideNotes)return null;
   const wrap=document.createElement('div');wrap.dataset.msObject=entry.id;wrap.className='ms-object ms-'+entry.kind+'-object';wrap.hidden=hidden;parent.append(wrap);
   if(entry.layoutGroup?.mode==='row')wrap.style.setProperty('--ms-layout-weight',String(materialLayoutWeight(entry)));
   wrap.onpointerdown=e=>{
    if(!e.target.closest('[data-ms-text],figure,.ms-gap,.ms-object-menu')&&s.active!==entry.id){
     s.active=entry.id;s.bookmark=null;s.objectPanel=null;materialProperties();
     materialTextTools(['text','quote','note'].includes(entry.kind));
    }
   };
   wrap.append(materialObjectOps(entry));
   if(entry.kind==='image'){materialImageView(entry,wrap);return wrap;}
   if(['graph','diagram'].includes(entry.kind)){materialScienceView(entry,wrap);return wrap;}
   if(entry.kind!=='text'){const label=document.createElement('small');label.textContent=entry.kind==='note'?(doc.type==='script'?'Режиссёрская заметка':'Личная заметка'):'Цитата';wrap.append(label);}
   const el=document.createElement('div');el.className='ms-text qw-rich';el.contentEditable='true';el.dataset.msText=entry.id;
   el.setAttribute('role','textbox');el.setAttribute('aria-multiline','true');el.setAttribute('aria-label','Текст материала');wrap.append(el);
   if(entry.style)qwLiveApplyStyle(el,entry.style,true);
   qwLiveMount(el,entry.source);sd02ProjectMaterialDecoration(el);el.dataset.empty=String(!entry.source.trim());el.dataset.placeholder=entry.kind==='quote'?'Текст цитаты…':entry.kind==='note'?'Текст заметки…':entry===block.items[0]?'Начните писать…':'Продолжите текст…';
   el.ondblclick=e=>{const atom=e.target.closest('[data-qw-live-atom]');if(atom){s.active=entry.id;s.bookmark=qwLiveBookmark(el);materialFormula(el,atom);}};
   el.onkeydown=e=>{const atom=e.target.closest('[data-qw-live-atom]');if(atom&&['Enter',' '].includes(e.key)){e.preventDefault();atom.click();}};
   el.onbeforeinput=e=>{
    if(!typing||typing.el!==el||!e.cancelable||e.isComposing||e.inputType!=='insertText'||!e.data)return;
    const r=qwLiveRange(el);if(!r?.collapsed||JSON.stringify(qwLiveBookmark(el))!==typing.mark){typing=null;return;}
    e.preventDefault();const span=document.createElement('span'),text=document.createTextNode(e.data);
    qwLiveApplyStyle(span,typing.style);span.append(text);r.insertNode(span);r.setStart(text,text.length);r.collapse(true);
    const sel=getSelection();sel.removeAllRanges();sel.addRange(r);typing=null;save(el,true);remember(el);
   };
   el.oninput=e=>{save(el,['insertText','deleteContentBackward','deleteContentForward'].includes(e.inputType),!e.isComposing);remember(el);};el.onkeyup=()=>remember(el);el.onfocus=()=>{remember(el);materialMarkSection(block.id);};
   el.oncopy=e=>{
    const range=qwLiveRange(el);
    if(!range||range.collapsed)return;
    const part=range.cloneContents();
    if(!part.querySelector('[data-qw-live-atom]'))return;
    e.preventDefault();
    e.clipboardData.setData('text/plain',getSelection().toString());
    e.clipboardData.setData('application/x-quantum-task-markdown',qwLiveSource(part));
   };
   el.onpaste=e=>{if([...e.clipboardData.items].some(i=>i.kind==='file')){s.active=entry.id;s.bookmark=qwLiveBookmark(el);return;}
    e.preventDefault();
    const rich=e.clipboardData.getData('application/x-quantum-task-markdown');
    if(rich&&rich.length<=100000)document.execCommand('insertHTML',false,qwLiveHTML(rich));
    else document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));};
   el.ondrop=e=>e.preventDefault();
   return wrap;
  }
  for(let itemIndex=0;itemIndex<block.items.length;){
   const entry=block.items[itemIndex];
   if(entry.kind==='note'&&s.hideNotes){itemIndex++;continue;}
   if(entry.layoutGroup){
    let end=itemIndex;while(end+1<block.items.length&&block.items[end+1].layoutGroup?.id===entry.layoutGroup.id)end++;
    const members=block.items.slice(itemIndex,end+1),group=document.createElement('div');
    group.className='ms-illustration-group';group.dataset.layout=entry.layoutGroup.mode;group.dataset.count=String(members.length);
    group.setAttribute('role','group');group.setAttribute('aria-label',entry.layoutGroup.mode==='row'?'Ряд иллюстраций':'Карусель иллюстраций');
    section.append(group);
    if(entry.layoutGroup.mode==='row'){
     group.style.setProperty('--ms-group-count',members.length);
     for(const member of members)drawItem(member,group);
    }else{
     const key=materialLayoutGroupKey(block,entry.layoutGroup),saved=s.carousel[key];
     const found=members.findIndex(member=>member.id===saved);
     const current=found>=0?found:Number.isInteger(saved)?Math.min(saved,members.length-1):0;
     s.carousel[key]=members[current].id;
     const controls=document.createElement('div');controls.className='ms-carousel-controls';controls.setAttribute('role','group');controls.setAttribute('aria-label','Переключение иллюстрации');
     const previous=document.createElement('button');previous.type='button';previous.textContent='‹';previous.setAttribute('aria-label','Предыдущая иллюстрация');
     const indicator=document.createElement('span');indicator.setAttribute('aria-live','polite');
     const next=document.createElement('button');next.type='button';next.textContent='›';next.setAttribute('aria-label','Следующая иллюстрация');
     controls.append(previous,indicator,next);group.append(controls);
     const objects=members.map((member,i)=>drawItem(member,group,i!==current));
     const select=target=>{
      const panelOpen=Boolean(s.right||s.objectPanel);s.carousel[key]=members[target].id;
      objects.forEach((object,i)=>{object.hidden=i!==target;});indicator.textContent=(target+1)+' / '+members.length;
      s.active=members[target].id;s.bookmark=null;s.objectPanel=panelOpen?members[target].id:null;
      materialProperties();materialTextTools(false);materialMarkSection(block.id);
      if(panelOpen)materialRestorePosition(materialPosition(members[target].id));
     };
     group.qoRevealMember=id=>{const target=members.findIndex(item=>item.id===id);if(target>=0)select(target);};
     indicator.textContent=(current+1)+' / '+members.length;
     previous.onclick=()=>select((members.findIndex(member=>member.id===s.carousel[key])+members.length-1)%members.length);
     next.onclick=()=>select((members.findIndex(member=>member.id===s.carousel[key])+1)%members.length);
    }
    section.append(materialGap(members.at(-1)));itemIndex=end+1;continue;
   }
   drawItem(entry,section);section.append(materialGap(entry));itemIndex++;
  }
  return section;
 }
 const sections=new Map();
 body.refreshSections=()=>{
  const used=new Set();
  for(const [index,block] of doc.blocks.entries()){
   used.add(block.id);
   // Object values are replaced on visual edits. Text and presentation fields can change in place.
   const signature=[block,index===0,index===doc.blocks.length-1,block.collapsed,block.title,block.time,s.hideNotes,
    ...block.items.flatMap(i=>[i,i.source,i.model,i.caption,i.width,i.align,i.style,i.layoutGroup])];
   const prior=sections.get(block.id);let node=prior?.node;
   if(!prior||signature.length!==prior.signature.length||signature.some((v,i)=>v!==prior.signature[i])){
    node=drawSection(block,index);if(prior)prior.node.replaceWith(node);
    sections.set(block.id,{node,signature});
   }
   if(body.children[index]!==node)body.insertBefore(node,body.children[index]||null);
  }
  for(const [id,entry] of sections)if(!used.has(id)){entry.node.remove();sections.delete(id);}
 };
 body.refreshSections();
 selection=materialSelection(body,remember);
 body.sd02Appearance=()=>appearance();
 function format(key,value){
  try{
   // A selected set is authoritative, even if stale. Never fall through to an
   // unrelated old bookmark after a failed validation.
   if(selection.count){
    const parts=selection.parts();
    if(!parts?.length){status('Выделение изменилось. Выберите текст повторно.',true);return false;}
    typing=null;const result=materialFormatRanges(body,parts,key,value);refresh(surface());return result;
   }
   const el=surface();if(!el||!s.bookmark)return false;
   qwLiveRestore(el,s.bookmark);const range=qwLiveRange(el);if(!range)return false;
   if(!range.collapsed){
    const [start,end]=sd02Offsets(el,range),part={el,range,id:el.dataset.msText,start,end,witness:sd02TextMap(el).witness};
    typing=null;const result=materialFormatRanges(body,[part],key,value);refresh(surface());return result;
   }
   if(key==='clear'){typing=null;remember(el);return true;}
   if(value==='toggle'||value===undefined)value=sd02FormatToggle(key,appearance(el));
   qwTextStyle({version:1,[key]:value});
   if(QW_PARAGRAPH_STYLES.has(key)){qwLiveParagraphStyle(el,range,key,value);save(el);}
   else{
    const mark=JSON.stringify(qwLiveBookmark(el)),prior=typing?.el===el&&typing.mark===mark?typing.style:{version:1};
    typing={el,mark,style:qwTextStyle({...prior,[key]:value})};
   }
   remember(el);return true;
  }catch(error){status(String(error?.message||error),true);return false;}
 }
 body.sd02Format=format;
 selection.subscribe(()=>refresh(surface()));
 if(typeof materialQuickFormat==='function')materialQuickFormat(body);
 selection.restore();
 for(const [key,cmd] of [['bullet','insertUnorderedList'],['numbered','insertOrderedList']]){
  const btn=materialControl(key);btn.onmousedown=e=>e.preventDefault();
  btn.onclick=()=>{const el=surface();if(!el||selection.count>1||selection.parts()?.length>1)return;qwLiveRestore(el,s.bookmark);document.execCommand(cmd);remember(el);};
 }
 for(const [button,key,on,off] of [['bold','weight','bold','normal'],['italic','slant','italic','normal'],['underline','decoration','underline','none']]){
  const element=materialControl(button);element.onmousedown=e=>e.preventDefault();
  element.onclick=()=>format(key,'toggle');
 }
 for(const key of ['font','size','color','align','line','before','after','indent']){
  materialControl(key).onchange=e=>{try{const value=key==='size'?qwPointValue(e.target.value):['line','before','after','indent'].includes(key)?Number(e.target.value):e.target.value;
   qwTextStyle({version:1,[key]:value});format(key,value);}catch(err){status(err.message,true);}};
 }
 const library=root.querySelector('.qw-author-library');
 qwBindLibrary(library,qwReadAuthorStyles,qwWriteAuthorStyles,()=>{
  const el=surface();if(!el)throw Error('Выберите текстовый фрагмент');if(!selection.count){qwLiveRestore(el,s.bookmark);s.bookmark=qwLiveBookmark(el);}
  const style=appearance(el);
  return qwTextStyle(Object.assign({version:1},Object.fromEntries(Object.entries(style).filter(([k,v])=>Object.hasOwn(QW_TEXT_RULES,k)&&v!==undefined))));
 },value=>{if(selection.count>1||selection.parts()?.length>1)throw Error('Для стиля целого текстового блока оставьте одно выделение.');const entry=item(),el=surface();if(!el)throw Error('Выберите текстовый фрагмент');if(value)entry.style=structuredClone(value);else delete entry.style;
  qwLiveApplyStyle(el,value||{version:1},true);sd02ProjectMaterialDecoration(el);materialChanged();selection.restore();refresh(el);});
 materialOutline();
 materialTextTools(Boolean(surface()));if(surface())refresh(surface());
}

// All Studio disclosures share a single top-layer panel; their controls remain
// inside the original details element for keyboard navigation and event handlers.
let materialMenu=null;
function materialCloseMenu(restore=false){
 if(!materialMenu)return;
 const {menu,panel,observer}=materialMenu;materialMenu=null;
 observer.disconnect();globalThis.CSS?.highlights?.delete('studio-selection');
 if(panel.matches(':popover-open'))panel.hidePopover();
 if(menu.matches('details'))menu.open=false;
 else menu.firstElementChild.setAttribute('aria-expanded','false');
 const list=menu.closest('[data-ms=list]');
 if(list?.dataset.pendingRefresh){
  const id=menu.closest('.ms-catalog-row').querySelector('[data-material-id]').dataset.materialId;
  materialCatalog();
  if(restore)list.querySelector('[data-material-id="'+id+'"]')?.parentElement.querySelector('summary')?.focus();
  return;
 }
 if(restore&&menu.isConnected){
  const el=menu.closest('.ms-tools')&&materialRoot()?.querySelector('[data-ms-text="'+materialSession.active+'"]');
  if(el&&materialSession.bookmark){
   // Focusing the editor can synchronously create an intermediate collapsed range.
   qwLiveRestore(el,materialSession.bookmark);materialSession.bookmark=qwLiveBookmark(el);
  }else menu.firstElementChild.focus({preventScroll:true});
 }
}
function materialPositionMenu(){
 if(!materialMenu)return;
 const {menu,panel}=materialMenu,anchor=menu.firstElementChild.getBoundingClientRect();
 if(!menu.isConnected||anchor.width===0){materialCloseMenu();return;}
 const scroll=menu.closest('.ms-scroll')?.getBoundingClientRect();
 if(scroll&&(anchor.bottom<=scroll.top||anchor.top>=scroll.bottom)){materialCloseMenu();return;}
 const gap=6,edge=8,below=innerHeight-anchor.bottom-gap-edge,above=anchor.top-gap-edge;
 const zoom=panel.currentCSSZoom||1;
 panel.style.maxHeight=Math.max(36,Math.max(below,above))/zoom+'px';
 const box=panel.getBoundingClientRect();
 panel.style.left=Math.max(edge,Math.min(anchor.left,innerWidth-box.width-edge))/zoom+'px';
 panel.style.top=Math.max(edge,below>=box.height||below>=above?anchor.bottom+gap:anchor.top-gap-box.height)/zoom+'px';
}
document.addEventListener('pointerdown',e=>{
 if(!materialMenu||materialMenu.menu.contains(e.target))return;
 const background=e.target.closest('.ms-tools,.ms-bar,.ms-catalog')&&!e.target.closest('button,summary,input,select,label');
 if(background)e.preventDefault();
 materialCloseMenu(Boolean(background));
},true);
document.addEventListener('click',e=>{
 const summary=e.target.closest('#material-studio summary,#material-studio [data-ms=archive]');
 if(!summary||!summary.closest('.ms-tools,.ms-bar,.ms-section-head,.ms-object-menu,.ms-catalog-menu,.ms-outline-menu,.ms-gap'))return;
 const menu=summary.parentElement,panel=menu.querySelector(':scope > div');if(!panel)return;
 e.preventDefault();if(summary.getAttribute('aria-disabled')==='true')return;
 if(materialMenu?.menu===menu){materialCloseMenu(true);return;}
 materialCloseMenu();
 if(menu.matches('details'))menu.open=true;
 else summary.setAttribute('aria-expanded','true');
 panel.popover='manual';panel.classList.add('ms-flyout');panel.showPopover();
 const observer=new ResizeObserver(materialPositionMenu);materialMenu={menu,panel,observer};materialPositionMenu();observer.observe(panel);
 if(menu.matches('.ms-object-menu'))panel.querySelector('[data-panel-close]')?.focus({preventScroll:true});
 if(menu.matches('.ms-paragraph,.qw-author-library')&&globalThis.CSS?.highlights&&materialSession.bookmark){
  const el=materialRoot().querySelector('[data-ms-text="'+materialSession.active+'"]');
  const range=el&&qwLiveRange(el);
  if(range&&!range.collapsed)CSS.highlights.set('studio-selection',new Highlight(range.cloneRange()));
 }
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&materialMenu){e.preventDefault();materialCloseMenu(true);}
});
// Release can land outside both the editable and the document page.
document.addEventListener('mouseup',e=>{
 const body=materialControl('body');
 if(e.button!==0||!body?.finishTextSelection)return;
 const finish=body.finishTextSelection;body.finishTextSelection=null;finish();
},true);
document.addEventListener('focusin',e=>{
 if(materialMenu&&!materialMenu.menu.contains(e.target)&&!e.target.closest('[data-ms-text]'))materialCloseMenu();
});
window.addEventListener('resize',materialPositionMenu);
document.addEventListener('scroll',materialPositionMenu,true);