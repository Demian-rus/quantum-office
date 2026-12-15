/* Independent scientific model documents in the existing material store. */
const QO_IL_TYPE='illustration';
const QO_IL_NAMES={graph:'График',diagram:'Схема / чертёж'};
const QO_IL_BACKUP_PART=100;
const qoIllustrationView={query:'',kind:'',favorites:false,offset:0,selected:[]};
function qoIllustrationModel(kind,model){
 if(kind==='graph')return qwValidateGraph(model);
 if(kind==='diagram')return qwValidateDiagram(model);
 throw Error('Неизвестный тип научной иллюстрации');
}
function qoIllustrationHash(kind,model){return globalThis.sha256.hex(bankStableJSON({kind,model:qoIllustrationModel(kind,model)}));}
function qoIllustrationItem(doc){return doc.blocks[0].items[0];}
function qoIllustrationValidate(doc){
 const m=doc.library,item=doc.blocks?.[0]?.items?.[0];
 if(!m||typeof m!=='object'||Array.isArray(m)||Object.keys(m).some(k=>!['originHash','modelHash','favorite','deleted','source','sourceNumber'].includes(k))
  ||!['bank','studio','manual'].includes(m.source)||typeof m.favorite!=='boolean'||typeof m.deleted!=='boolean'
  ||typeof m.originHash!=='string'||!/^[a-f0-9]{64}$/.test(m.originHash)||doc.id!=='il-'+m.originHash
  ||typeof m.modelHash!=='string'||!/^[a-f0-9]{64}$/.test(m.modelHash)
  ||(m.sourceNumber!==undefined&&(!Number.isSafeInteger(m.sourceNumber)||m.sourceNumber<1||m.source!=='bank'))
  ||typeof doc.topic!=='string'||doc.blocks.length!==1||doc.blocks[0].items.length!==1
  ||!item||!Object.hasOwn(QO_IL_NAMES,item.kind)||item.layoutGroup!==undefined)throw Error('Повреждена запись банка иллюстраций');
 const normalized=qoIllustrationModel(item.kind,item.model);
 if(bankStableJSON(normalized)!==bankStableJSON(item.model)||qoIllustrationHash(item.kind,normalized)!==m.modelHash)throw Error('Исходная модель иллюстрации не соответствует контрольной сумме');
 return doc;
}
function qoIllustrationTags(tags){return [...new Set((Array.isArray(tags)?tags:[]).filter(t=>typeof t==='string').map(t=>t.trim().slice(0,64)).filter(Boolean))].slice(0,32);}
function qoIllustrationDocument(kind,model,{title,topic='',tags=[],source='manual',sourceNumber,createdAt}={}){
 const validated=qoIllustrationModel(kind,model),hash=qoIllustrationHash(kind,validated),date=createdAt&&Number.isFinite(Date.parse(createdAt))?createdAt:new Date().toISOString();
 return materialValidate({format:'quantum-office-material',version:1,id:'il-'+hash,type:QO_IL_TYPE,
  title:String(title||QO_IL_NAMES[kind]).trim().slice(0,240)||QO_IL_NAMES[kind],topic:String(topic||'').slice(0,240),
  tags:qoIllustrationTags(tags),createdAt:date,updatedAt:date,
  library:{originHash:hash,modelHash:hash,favorite:false,deleted:false,source,...(sourceNumber?{sourceNumber}:{})},
  blocks:[{id:'block',title:'',items:[{id:'figure',kind,model:validated}]}]});
}
function qoIllustrationFromTask(row){
 const t=row.task,out=[],number=row.bankNumber;
 if(!t)return out;
 const put=(kind,model,caption='')=>{
  if(!Object.hasOwn(QO_IL_NAMES,kind))return;
  out.push(qoIllustrationDocument(kind,model,{title:caption||QO_IL_NAMES[kind]+' · № '+String(number).padStart(5,'0'),topic:row.topic||t.topic,tags:row.tags,source:'bank',sourceNumber:number,createdAt:row.createdAt}));
 };
 if(Object.hasOwn(QO_IL_NAMES,t.figure))put(t.figure,t[t.figure]);
 for(const a of t.illustrations||[])if(Object.hasOwn(QO_IL_NAMES,a.kind))put(a.kind,a.model,a.caption);
 return out;
}
// Studio already persists the original graph/diagram models, including those in rows and carousels.
// Copy only the validated science model, never a document, its raster resources or layout group.
function qoIllustrationFromStudio(doc){
 if(!doc||!Object.hasOwn(MATERIAL_TYPES,doc.type))return [];
 const out=[];
 for(const block of doc.blocks)for(const item of block.items){
  if(!Object.hasOwn(QO_IL_NAMES,item.kind))continue;
  out.push(qoIllustrationDocument(item.kind,item.model,{title:item.caption||QO_IL_NAMES[item.kind]+' · '+doc.title,topic:doc.topic||block.title||'',tags:doc.tags,source:'studio',createdAt:doc.createdAt}));
 }
 return out;
}
async function qoIllustrationList(){return materialStore('list',{scope:'illustrations'});}
// Stable ID order includes tombstones; no unbounded snapshot or source-bank access.
function qoIllustrationBackupPart(rows,part){
 const ordered=[...rows].sort((a,b)=>a.id.localeCompare(b.id));
 if(!Number.isSafeInteger(part)||part<1||part>Math.ceil(ordered.length/QO_IL_BACKUP_PART))throw Error('Некорректный номер части');
 return ordered.slice((part-1)*QO_IL_BACKUP_PART,part*QO_IL_BACKUP_PART);
}
async function qoIllustrationBackupRows(rows){
 if(!rows.length)throw Error('Нет записей для резервного копирования');
 const documents=[];
 for(const row of rows){const record=await materialStore('get',{id:row.id});if(!record||record.doc.type!==QO_IL_TYPE)throw Error('Запись недоступна: обновите каталог');materialValidate(record.doc);if(bankStableJSON(materialMeta(record.doc))!==bankStableJSON(row))throw Error('Каталог изменился во время резервирования. Повторите операцию.');documents.push(record.doc);}
 return materialEncodeArchive(documents,materialEmptyDirectory());
}
function qoIllustrationKnown(rows){
 const known=new Set();
 for(const row of rows){known.add(row.library.originHash);known.add(row.library.modelHash);}
 return known;
}
// Insert-only transactions prevent indexing from overwriting edits or tombstones.
async function qoIllustrationCaptureRows(rows,known=null){return qoIllustrationCaptureDocuments(rows.flatMap(qoIllustrationFromTask),known);}
async function qoIllustrationCaptureDocuments(docs,known=null){
 if(!docs.length)return 0;
 known??=qoIllustrationKnown(await qoIllustrationList());
 const fresh=[];
 for(const doc of docs){const hash=doc.library.modelHash;if(known.has(hash))continue;known.add(hash);fresh.push(doc);}
 let added=0;
 for(let i=0;i<fresh.length;i+=100){const result=await materialStore('restore',{documents:fresh.slice(i,i+100)});added+=result.added;}
 return added;
}
let qoIllustrationSyncPending=null;
async function qoIllustrationSync(){
 if(qoIllustrationSyncPending)return qoIllustrationSyncPending;
 const run=async()=>{
  const known=qoIllustrationKnown(await qoIllustrationList()),repo=await qwBankOpen();
  let offset=0,added=0;
  for(;;){
   const batch=await repo.listTasks({},{offset,limit:100,includeImages:false});
   added+=await qoIllustrationCaptureRows(batch.items,known);
   if(!batch.hasMore)break;
   if(!batch.items.length)throw Error('Не удалось продолжить чтение каталога заданий');
   offset+=batch.items.length;
  }
  // Read existing Studio records one at a time; no full catalogue snapshot, no new store.
  for(const meta of await materialStore('list',{scope:'studio'})){
   const record=await materialStore('get',{id:meta.id});
   if(record)added+=await qoIllustrationCaptureDocuments(qoIllustrationFromStudio(record.doc),known);
  }
  return added;
 };
 qoIllustrationSyncPending=run();
 try{return await qoIllustrationSyncPending;}finally{qoIllustrationSyncPending=null;}
}
async function qoIllustrationRead(id,expected=null){
 const r=await materialStore('get',{id});
 if(!r||r.doc.type!==QO_IL_TYPE)throw Error('Иллюстрация больше не доступна');
 materialValidate(r.doc);
 if(r.doc.library.deleted)throw Error('Иллюстрация удалена из библиотеки');
 if(expected&&expected.library.modelHash!==r.doc.library.modelHash)throw Error('Иллюстрация изменена в другом окне. Обновите каталог.');
 return r;
}
function qoIllustrationCopies(docs,key='prompt',position=null){
 return qwIllustrations(docs.map(doc=>{
  materialValidate(doc);if(doc.library.deleted)throw Error('Иллюстрация удалена');
  const item=qoIllustrationItem(doc);
  return {id:qwId(),kind:item.kind,model:structuredClone(item.model),part:qwFigurePart(key),
   layout:'below',align:'center',width:60,caption:'',numbered:false,...(position==null?{}:{afterBlock:position.index})};
 }));
}
function qoIllustrationMetadata(doc,revision,onSaved){
 const d=qwDialog(revision?'Сохранить иллюстрацию':'Новая иллюстрация',
  '<div class="qo-il-fields"><label>Название<input data-il-title maxlength="240" required value="'+qwEsc(doc.title)+'"></label>'+
  '<label>Тема<input data-il-topic maxlength="240" value="'+qwEsc(doc.topic)+'"></label>'+
  '<label>Теги<input data-il-tags maxlength="2080" value="'+qwEsc(doc.tags.join(', '))+'" placeholder="Через запятую"></label>'+
  '<p>Изменения сохраняются только в библиотеке. Ранее вставленные рисунки не изменятся.</p></div>',
  '<span role="alert" data-il-error></span><button type="button" data-il-cancel>Отмена</button><button type="button" class="qw-primary" data-il-save>Сохранить</button>');
 d.classList.add('qo-il-metadata');
 const name=d.querySelector('[data-il-title]'),topic=d.querySelector('[data-il-topic]'),tags=d.querySelector('[data-il-tags]'),save=d.querySelector('[data-il-save]'),error=d.querySelector('[data-il-error]');
 let saving=false,committed=false;
 d.qwBusy=()=>saving;d.qwDirty=()=>!committed;d.qwCanLeave=()=>!saving&&(committed||confirm('Отменить несохранённую иллюстрацию?'));
 const close=()=>{if(d.qwCanLeave())d.close();};
 d.querySelector('[data-qw-close]').onclick=close;d.querySelector('[data-il-cancel]').onclick=close;
 d.addEventListener('cancel',e=>{e.preventDefault();close();});
 save.onclick=async()=>{
  if(saving)return;
  try{
   if(!name.value.trim())throw Error('Введите название');
   const list=tags.value.split(',').map(t=>t.trim()).filter(Boolean);
   if(list.length>32||list.some(t=>t.length>64))throw Error('До 32 тегов, каждый до 64 символов');
   const next=structuredClone(doc);next.title=name.value.trim();next.topic=topic.value.trim();next.tags=qoIllustrationTags(list);next.updatedAt=new Date().toISOString();
   saving=true;save.disabled=true;
   let expected=revision;
   if(!expected){
    const existing=await materialStore('get',{id:next.id});
    if(existing){
     materialValidate(existing.doc);
     if(!existing.doc.library.deleted)throw Error('Такая исходная модель уже есть в библиотеке. Откройте существующую карточку.');
     if(!confirm('Такая иллюстрация была удалена. Восстановить её как новую редакцию?'))return;
     expected=existing.revision;next.createdAt=existing.doc.createdAt;
    }
   }
   await materialStore('put',{id:next.id,revision:expected,doc:next});
   committed=true;d.close();onSaved(next.id);
  }catch(e){error.textContent=e.message||String(e);}
  finally{saving=false;save.disabled=false;}
 };
 name.focus();name.select();
}
function qoIllustrationOpenEditor(kind,record,host,onSaved,geometry=false){
 const model=record?structuredClone(qoIllustrationItem(record.doc).model):
  kind==='graph'?qwGraphDefault():geometry?qwValidateDiagram([{kind:'rightTriangle',x:140,y:65,x2:370,y2:245,label:''}]):[];
 qwVisualEditor(kind,{[kind]:model},(_,validated)=>{
  if(!host.isConnected)return;
  let doc;
  if(record){doc=structuredClone(record.doc);qoIllustrationItem(doc).model=qoIllustrationModel(kind,validated);doc.library.modelHash=qoIllustrationHash(kind,validated);}
  else doc=qoIllustrationDocument(kind,validated,{title:geometry?'Чертёж':QO_IL_NAMES[kind]});
  qoIllustrationMetadata(doc,record?.revision||0,onSaved);
 },null,null,host);
}
async function qoIllustrationArchive(file){
 const {documents,directory}=await materialReadArchive(file);
 if(documents.some(d=>d.type!==QO_IL_TYPE)||directory.folders.length||directory.links.length)throw Error('Выберите архив банка иллюстраций');
 return documents;
}
async function qoIllustrationNewTask(docs){
 const task={...qwTask('short'),part:'',illustrations:qoIllustrationCopies(docs)};
 const draft={id:qwId(),bankNumber:0,subject:'physics',grade:'',exam:'general',year:'',part:'',slot:'',difficulty:'',topic:'',subtopic:'',origin:'adapted',task};
 route('bank');
 if(page==='bank')await qwBankEdit(null,draft,qwBankViewState);
}
function qoIllustrationCatalog(root,{picker=false,limit=32,onPick,onCancel}={}){
 const view=picker?{query:'',kind:'',favorites:false,offset:0,selected:[]}:qoIllustrationView;
 const s={rows:[],selected:new Set(view.selected),busy:false,epoch:0,load:0,ready:false,syncing:false};
 const live=()=>root.isConnected,at=sel=>root.querySelector(sel);
 const tell=(message,bad=false)=>{if(!live())return;const el=at('[data-il-status]');el.textContent=message;el.classList.toggle('qw-error',bad);};
 const remember=()=>{view.selected=[...s.selected];if(!picker)qoScheduleEducationView();};
 root.classList.add('qo-il-catalog');
 root.innerHTML='<header class="qo-il-header"><div><h1>'+(picker?'Выберите иллюстрации':'Банк иллюстраций')+'</h1><p>'+(picker?'Выбранные рисунки будут вставлены как независимые копии.':'Научные графики, схемы и чертежи. Исходные модели доступны для редактирования.')+'</p></div>'+
  (picker?'':'<div class="qo-il-actions"><button data-il-action="graph" class="qw-primary">+ График</button><button data-il-action="diagram">+ Схема</button><button data-il-action="geometry">+ Чертёж</button><button data-il-action="refresh">Обновить</button><details class="qo-il-backup"><summary>Резервные копии</summary><div><small>Резервная копия библиотеки создаётся отдельно от копии банка заданий. QMCATALOG: до 2000 записей и 128 МиБ. Для копии по частям скачайте все части без изменения состава каталога.</small><button data-il-action="backup">Скачать всю библиотеку</button><button data-il-action="backup-selected">Скачать выбранные</button><label>Часть каталога <select data-il-backup-part aria-label="Часть каталога"></select></label><button data-il-action="backup-part">Скачать часть (включая удалённые)</button><button data-il-action="restore">Восстановить из копии</button></div></details><input type="file" data-il-file accept=".qmcatalog" hidden></div>')+'</header>'+
  '<div class="qo-il-filters"><label>Поиск<input type="search" data-il-search placeholder="Название, тема или тег"></label><label>Тип<select data-il-kind><option value="">Все иллюстрации</option><option value="graph">Графики</option><option value="diagram">Схемы и чертежи</option></select></label><label class="qo-il-favorite-filter"><input type="checkbox" data-il-favorites> Избранное</label></div>'+
  '<div class="qo-il-selection"><span data-il-count></span><button data-il-action="select-page">Выбрать страницу</button><button data-il-action="clear">Снять выделение</button><span class="qo-il-spacer"></span><button data-il-action="use" class="qw-primary" disabled>'+(picker?'Вставить выбранные':'Создать задание')+'</button>'+(picker?'<button data-il-action="cancel">Отмена</button>':'')+'</div>'+
  '<div data-il-sync-status role="status" class="qo-il-status"></div><div data-il-status role="status" class="qo-il-status"></div><div class="qo-il-grid" data-il-grid></div>'+
  '<footer class="qo-il-pages"><button data-il-action="prev">←</button><span data-il-page></span><button data-il-action="next">→</button></footer>';
 const search=at('[data-il-search]'),kind=at('[data-il-kind]'),favorite=at('[data-il-favorites]'),grid=at('[data-il-grid]'),size=24;
 search.value=view.query;kind.value=view.kind;favorite.checked=view.favorites;
 let shown=[];
 function selection(){
  for(const card of grid.querySelectorAll('[data-il-id]')){
   const checked=s.selected.has(card.dataset.ilId);card.classList.toggle('is-selected',checked);card.querySelector('[data-il-select]').checked=checked;
  }
  at('[data-il-count]').textContent='Выбрано: '+s.selected.size+' из '+s.rows.filter(r=>!r.library.deleted).length;
  at('[data-il-action=use]').disabled=s.busy||!s.ready||!s.selected.size||s.selected.size>limit;
  at('[data-il-action=clear]').disabled=!s.selected.size;
  at('[data-il-action=select-page]').disabled=!shown.length;
  if(!picker){at('[data-il-action=backup]').disabled=s.busy||!s.ready||s.syncing;at('[data-il-action=backup-selected]').disabled=s.busy||!s.ready||!s.selected.size;at('[data-il-action=backup-part]').disabled=s.busy||!s.ready||s.syncing||!s.rows.length;at('[data-il-action=refresh]').disabled=s.syncing;}
  remember();
 }
 function toggle(id,checked){
  if(checked&&!s.selected.has(id)&&s.selected.size>=limit){tell('Можно выбрать не более '+limit+' иллюстраций',true);selection();return;}
  if(checked)s.selected.add(id);else s.selected.delete(id);selection();
 }
 function draw(){
  if(!live())return;
  const epoch=++s.epoch,q=view.query.trim().toLocaleLowerCase('ru');
  const filtered=s.rows.filter(row=>!row.library.deleted&&(!view.kind||row.kind===view.kind)&&(!view.favorites||row.library.favorite)&&
   [row.title,row.topic,...row.tags].join(' ').toLocaleLowerCase('ru').includes(q));
  view.offset=Math.min(Math.max(0,view.offset),Math.max(0,Math.ceil(filtered.length/size)-1));
  shown=filtered.slice(view.offset*size,(view.offset+1)*size);
  grid.innerHTML=shown.map(row=>'<article class="qo-il-card" data-il-id="'+qwEsc(row.id)+'">'+
   '<div class="qo-il-card-top"><label><input type="checkbox" data-il-select aria-label="Выбрать '+qwEsc(row.title)+'"></label>'+
   (picker?'':'<button data-il-card="favorite" aria-label="Избранное" aria-pressed="'+row.library.favorite+'" title="Избранное">'+(row.library.favorite?'★':'☆')+'</button>')+'</div>'+
   '<button class="qo-il-preview" data-il-card="preview" type="button" title="'+(picker?'Выбрать':'Двойное нажатие — редактировать')+'"><span>Загрузка…</span></button>'+
   '<div class="qo-il-card-info"><strong title="'+qwEsc(row.title)+'">'+qwEsc(row.title)+'</strong><span>'+QO_IL_NAMES[row.kind]+' · '+({bank:'Из банка',studio:'Из Studio',manual:'Самостоятельная'}[row.library.source])+'</span>'+
   (row.topic?'<small>'+qwEsc(row.topic)+'</small>':'')+(row.tags.length?'<small>'+qwEsc(row.tags.join(' · '))+'</small>':'')+'</div>'+
   (picker?'':'<div class="qo-il-card-actions"><button data-il-card="edit">Редактировать</button><button data-il-card="meta">Свойства</button><button data-il-card="delete" title="Удалить из библиотеки">Удалить</button></div>')+'</article>').join('')||
   '<div class="qo-il-empty">'+(s.ready?'Иллюстраций не найдено':'Открытие библиотеки…')+'</div>';
  at('[data-il-page]').textContent=filtered.length?(view.offset+1)+' / '+Math.ceil(filtered.length/size)+' · '+filtered.length:'0';
  at('[data-il-action=prev]').disabled=!view.offset;
  at('[data-il-action=next]').disabled=(view.offset+1)*size>=filtered.length;
  selection();
  for(const row of shown)void qoIllustrationRead(row.id,row).then(({doc})=>{
   if(!live()||epoch!==s.epoch)return;
   const cell=grid.querySelector('[data-il-id="'+row.id+'"] [data-il-card=preview]');if(!cell)return;
   const item=qoIllustrationItem(doc),image=document.createElement('img');image.alt=row.title;
   image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(qwGalleryInk(item,true));cell.replaceChildren(image);
  }).catch(e=>{if(live()&&epoch===s.epoch){const cell=grid.querySelector('[data-il-id="'+row.id+'"] [data-il-card=preview]');if(cell)cell.textContent='Не удалось открыть рисунок';tell(e.message,true);}});
 }
 async function reload(){
  const token=++s.load;
  if(!s.ready)tell('Открытие библиотеки…');
  try{
   const rows=await qoIllustrationList();
   if(!live()||token!==s.load)return;
   s.rows=rows.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)||a.id.localeCompare(b.id));
   const active=new Set(rows.filter(r=>!r.library.deleted).map(r=>r.id));
   s.selected=new Set([...s.selected].filter(id=>active.has(id)));
   s.ready=true;root.dataset.ilReady='true';
   if(!picker){const parts=at('[data-il-backup-part]'),prior=parts.value;parts.replaceChildren(...Array.from({length:Math.ceil(rows.length/QO_IL_BACKUP_PART)},(_,i)=>new Option((i+1)+' · '+(i*QO_IL_BACKUP_PART+1)+'–'+Math.min(rows.length,(i+1)*QO_IL_BACKUP_PART),String(i+1))));if([...parts.options].some(o=>o.value===prior))parts.value=prior;}
   draw();tell('');
  }catch(e){if(live()&&token===s.load)tell(e.message,true);}
 }
 async function syncCatalogue(){
  if(!live()||s.syncing)return;
  s.syncing=true;root.dataset.ilSyncing='true';selection();
  const status=at('[data-il-sync-status]');status.textContent='Обновление из банка заданий и Studio… Сохранённые иллюстрации уже доступны.';
  try{const added=await qoIllustrationSync();if(!live())return;await reload();status.textContent=added?'Добавлено иллюстраций: '+added:'Каталог актуален';}
  catch(e){if(live())status.textContent='Не удалось обновить из банка или Studio: '+e.message;}
  finally{s.syncing=false;if(live()){delete root.dataset.ilSyncing;selection();}}
 }
 async function run(fn){
  if(s.busy||!s.ready)return;
  s.busy=true;selection();
  try{await fn();}catch(e){tell(e.message||String(e),true);}
  finally{s.busy=false;if(live())selection();}
 }
 const afterSave=id=>{if(live()){if(s.selected.size<limit)s.selected.add(id);view.offset=0;void reload();}};
 async function edit(row,metadata=false){
  const record=await qoIllustrationRead(row.id,row);if(!live())return;
  if(metadata)qoIllustrationMetadata(structuredClone(record.doc),record.revision,afterSave);
  else qoIllustrationOpenEditor(row.kind,record,root.closest('.qo-education-body'),afterSave);
 }
 function filter(){view.query=search.value;view.kind=kind.value;view.favorites=favorite.checked;view.offset=0;draw();}
 search.oninput=filter;kind.onchange=filter;favorite.onchange=filter;
 grid.onchange=e=>{if(e.target.matches('[data-il-select]'))toggle(e.target.closest('[data-il-id]').dataset.ilId,e.target.checked);};
 grid.onclick=e=>{
  const button=e.target.closest('[data-il-card]'),card=button?.closest('[data-il-id]');if(!card)return;
  const row=s.rows.find(r=>r.id===card.dataset.ilId);if(!row)return;
  const op=button.dataset.ilCard;
  if(op==='preview'){toggle(row.id,!s.selected.has(row.id));return;}
  if(picker)return;
  if(op==='edit'||op==='meta'){void run(()=>edit(row,op==='meta'));return;}
  if(op==='favorite'||op==='delete')void run(async()=>{
   if(op==='delete'&&!confirm('Удалить иллюстрацию из библиотеки? Вставленные рисунки и задания не изменятся.'))return;
   const record=await qoIllustrationRead(row.id,row),doc=structuredClone(record.doc);
   if(op==='favorite')doc.library.favorite=!doc.library.favorite;else{doc.library.deleted=true;s.selected.delete(row.id);}
   doc.updatedAt=new Date().toISOString();await materialStore('put',{id:doc.id,revision:record.revision,doc});
   await reload();
  });
 };
 grid.ondblclick=e=>{
  if(picker)return;
  const card=e.target.closest('[data-il-card=preview]')?.closest('[data-il-id]');if(!card)return;
  const row=s.rows.find(r=>r.id===card.dataset.ilId);if(row)void run(()=>edit(row));
 };
 root.onclick=e=>{
  const button=e.target.closest('[data-il-action]');if(!button)return;
  const action=button.dataset.ilAction;
  if(action==='cancel'){onCancel?.();return;}
  if(action==='refresh'){if(!s.busy)void syncCatalogue();return;}
  if(action==='clear'){s.selected.clear();selection();return;}
  if(action==='select-page'){for(const row of shown){if(s.selected.size>=limit)break;s.selected.add(row.id);}if(shown.some(r=>!s.selected.has(r.id)))tell('Достигнут предел выделения: '+limit,true);selection();return;}
  if(action==='prev'||action==='next'){view.offset+=action==='prev'?-1:1;draw();grid.scrollTop=0;return;}
  if(action==='use'){
   void run(async()=>{
    const docs=await Promise.all([...s.selected].map(async id=>(await qoIllustrationRead(id,s.rows.find(r=>r.id===id))).doc));
    if(!live()||!docs.length||docs.length>limit)return;
    if(picker)onPick(docs);else await qoIllustrationNewTask(docs);
   });return;
  }
  if(picker||s.busy||!s.ready)return;
  if(['graph','diagram','geometry'].includes(action)){
   qoIllustrationOpenEditor(action==='graph'?'graph':'diagram',null,root.closest('.qo-education-body'),afterSave,action==='geometry');return;
  }
  if(action==='restore'){at('[data-il-file]').click();return;}
  if(['backup','backup-selected','backup-part'].includes(action))void run(async()=>{
   let raw,suffix='';
   if(action==='backup'){
    try{raw=await materialMakeArchive(bytes=>confirm('Размер архива '+(bytes/1024/1024).toFixed(1)+' МиБ. Скачать?'),'illustrations');}
    catch(e){throw Error(e.message+' Используйте «Скачать выбранные» или части каталога.');}
   }else if(action==='backup-selected'){raw=await qoIllustrationBackupRows(s.rows.filter(r=>s.selected.has(r.id)&&!r.library.deleted));suffix='-selected';}
   else{const part=Number(at('[data-il-backup-part]').value);raw=await qoIllustrationBackupRows(qoIllustrationBackupPart(s.rows,part));suffix='-part-'+part;}
   if(raw!==null)await download('Quantum-Office-Illustrations'+suffix+'.qmcatalog',raw,'application/json');
  });
 };
 if(!picker)at('[data-il-file]').onchange=e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  void run(async()=>{
   const documents=await qoIllustrationArchive(file);
   if(!confirm('Восстановить '+documents.length+' записей? Существующие редакции не будут заменены.'))return;
   const result=await materialStore('restore',{documents});
   await reload();tell('Добавлено: '+result.added+'. Совпадают: '+result.same+'. Конфликты: '+result.conflicts.length+(result.conflicts.length?' (местные версии сохранены).':'.'));
  });
 };
 draw();void reload().then(()=>{if(s.ready)void syncCatalogue();});
}
function qoIllustrationMount(){const root=document.getElementById('qo-illustration-library');if(root)qoIllustrationCatalog(root);}
function qoIllustrationPick(limit){
 if(limit<1)return Promise.reject(Error('До 32 иллюстраций в задании'));
 return new Promise(resolve=>{
  const d=document.createElement('dialog');d.className='qw-dialog qo-il-picker';d.setAttribute('aria-label','Выбор иллюстраций');
  const root=document.createElement('section');d.append(root);document.body.append(d);
  let result=null,done=false;
  const finish=docs=>{if(done)return;done=true;result=docs;d.close();};
  d.addEventListener('close',()=>{d.remove();resolve(result);},{once:true});
  d.addEventListener('cancel',e=>{e.preventDefault();finish(null);});
  d.showModal();qoIllustrationCatalog(root,{picker:true,limit,onPick:finish,onCancel:()=>finish(null)});
 });
}
