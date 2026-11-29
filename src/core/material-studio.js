const materialSession={doc:null,revision:0,rows:[],ready:false,dirty:false,pending:null,error:'',timer:0,
 busy:false,left:true,right:false,query:'',filter:'',active:null,bookmark:null};
const materialRoot=()=>document.getElementById('material-studio');
const materialControl=name=>materialRoot()?.querySelector('[data-ms="'+name+'"]');
const materialButton=(key,label,extra='')=>'<button type="button" data-ms="'+key+'" '+extra+'>'+label+'</button>';
function materialSaveLabel(){
 const s=materialSession;
 return s.error?'Ошибка записи Studio':s.dirty||s.pending?'Запись материала…':s.doc?'Материал сохранён':'Каталог материалов';
}
function materialNotify(){
 if(!materialRoot())return;
 updateSaveIndicator();
 const el=materialControl('status');
 if(el){
  el.textContent=materialSession.error;
  if(materialSession.error&&materialSession.dirty){
   const reload=document.createElement('button');reload.textContent='Открыть сохранённую версию';
   reload.onclick=async()=>{
    if(!confirm('Отбросить незаписанные изменения? Перед этим можно сохранить материал в файл.'))return;
    try{const id=materialSession.doc.id;const stored=await materialStore('get',{id});
     if(stored)materialSelect(materialValidate(stored.doc),stored.revision);else materialSelect(null,0);
     materialSession.rows=await materialStore('list');materialDraw();
    }catch(e){status(String(e.message||e),true);}
   };el.append(' ',reload);
  }
 }
}
function materialChanged(){
 const s=materialSession;
 s.dirty=true;s.doc.updatedAt=new Date().toISOString();
 clearTimeout(s.timer);s.timer=setTimeout(()=>materialFlush().catch(()=>{}),220);
 materialNotify();
}
async function materialFlush(){
 const s=materialSession;
 clearTimeout(s.timer);
 if(s.pending)return s.pending;
 if(!s.dirty)return;
 s.pending=(async()=>{
  while(s.dirty){
   const doc=structuredClone(s.doc);
   s.dirty=false;
   try{
    s.revision=await materialStore('put',{id:doc.id,revision:s.revision,doc});
    s.rows=[materialMeta(doc),...s.rows.filter(r=>r.id!==doc.id)];s.error='';
   }catch(e){s.dirty=true;s.error=String(e.message||e)+'. Доступно сохранение материала в файл.';throw e;}
  }
 })();
 try{await s.pending;}finally{s.pending=null;materialNotify();materialCatalog();}
}
globalThis.qoMaterialNeedsFlush=()=>Boolean(materialSession.pending||materialSession.dirty);
globalThis.qoMaterialFlush=materialFlush;
window.addEventListener('beforeunload',e=>{if(materialSession.dirty||materialSession.pending){e.preventDefault();e.returnValue='';}});
function materialCatalog(){
 const s=materialSession,list=materialControl('list');if(!list)return;
 const rows=s.rows.filter(r=>(!s.filter||r.type===s.filter)&&[r.title,...r.tags].join(' ').toLocaleLowerCase().includes(s.query.toLocaleLowerCase()))
 .sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
 list.innerHTML=rows.map(row=>'<button data-material-id="'+esc(row.id)+'" aria-current="'+(row.id===s.doc?.id)+'"><strong>'+esc(row.title)+'</strong><small>'+MATERIAL_TYPES[row.type]+' · '+esc(new Date(row.updatedAt).toLocaleDateString('ru'))+'</small></button>').join('')||'<p>Материалов не найдено</p>';
}
function materialSelect(doc,revision){
 const s=materialSession;
 s.doc=doc;s.revision=revision;s.active=doc?.blocks[0]?.items[0]?.id;s.bookmark=null;s.error='';s.dirty=false;
}
async function materialOpen(id){
 const record=await materialStore('get',{id});
 if(!record)throw Error('Материал уже удалён');
 materialSelect(await materialCheckImages(materialValidate(record.doc)),record.revision);
}
async function materialAdd(doc){
 doc.updatedAt=new Date().toISOString();
 const revision=await materialStore('put',{id:doc.id,revision:0,doc});
 materialSession.rows.unshift(materialMeta(doc));materialSelect(doc,revision);
}
async function materialExport(){
 const doc=materialSession.doc;
 if(!doc){status('Сначала выберите материал');return;}
 await download(safeFile(doc.title)+'.qmaterial',JSON.stringify(materialValidate(doc),null,2),'application/json');
}
async function materialAction(run){
 const s=materialSession,root=materialRoot();if(s.busy||!root)return;
 s.busy=true;root.inert=true;
 try{await materialFlush();await run();materialDraw();}
 catch(e){s.error=String(e.message||e);materialNotify();}
 finally{s.busy=false;root.inert=false;}
}
async function materialMount(){
 const root=materialRoot(),s=materialSession;
 if(!root)return;
 if(s.ready){materialDraw();return;}
 root.textContent='Открытие каталога…';
 try{
  s.rows=await materialStore('list');
  s.rows.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
  if(s.rows.length)try{await materialOpen(s.rows[0].id);}catch(e){s.error=String(e.message||e);}
  s.ready=true;materialDraw();
 }catch(e){if(root.isConnected){root.textContent='Не удалось открыть каталог. '+String(e.message||e);}}
}
function materialDraw(){
 const root=materialRoot(),s=materialSession,doc=s.doc;if(!root)return;
 const opts=Object.entries(MATERIAL_TYPES).map(([key,name])=>'<option value="'+key+'">'+name+'</option>').join('');
 const button=materialButton;
 root.className='material-studio'+(s.left?' ms-left':'')+(s.right&&doc?' ms-right':'');
 root.innerHTML='<div class="ms-bar">'+button('left','Каталог','aria-expanded="'+s.left+'"')+
 '<div class="ms-create"><select aria-label="Тип нового материала" data-ms="newtype">'+opts+'</select>'+button('new','Создать')+'</div>'+
 button('open','Открыть файл')+(doc?button('export','Сохранить в файл')+button('read','Читать')+button('right','Свойства','aria-expanded="'+s.right+'"'):'')+
 '<input hidden type="file" id="material-file" accept=".qmaterial"></div><div class="ms-layout">'+
 '<aside class="ms-catalog"><h2>Материалы</h2><input data-ms="search" type="search" aria-label="Поиск материалов" placeholder="Поиск по названию или тегу"><select aria-label="Фильтр по типу" data-ms="filter"><option value="">Все типы</option>'+opts+'</select><div data-ms="list"></div><div data-ms="outline"></div></aside>'+
 '<section class="ms-editor">'+(doc?'<div class="ms-head"><span>'+MATERIAL_TYPES[doc.type]+'</span><input data-ms="title" aria-label="Название материала" maxlength="240"></div><div class="ms-tools">'+
 button('bold','<b>Ж</b>','title="Полужирный" aria-label="Полужирный"')+button('italic','<i>К</i>','title="Курсив" aria-label="Курсив"')+
 '<select data-ms="font" aria-label="Гарнитура"><option value="">—</option>'+Object.entries(QW_TEXT_FONTS).map(entry=>{const [id,name]=qwFontChoice(entry);return '<option value="'+id+'">'+esc(name)+'</option>';}).join('')+'</select>'+
 '<label>Кегль <input data-ms="size" aria-label="Кегль в пунктах" inputmode="decimal"></label>'+
 '<input data-ms="color" type="color" aria-label="Цвет текста">'+materialParagraphTools()+qwLibraryMarkup(false).replace('Текущему заданию','Текущему фрагменту')+materialInsertionTools()+'</div><article data-ms="body"></article>':
 '<div class="ms-empty"><h1>Студия</h1><p>Выберите тип материала и нажмите «Создать» или откройте готовый файл.</p></div>')+'</section>'+
 (doc?'<aside class="ms-properties"><h2>Свойства</h2><label>Тематические теги<input data-ms="tags" placeholder="Через запятую"></label>'+button('duplicate','Создать копию')+button('delete','Удалить материал')+'</aside>':'')+'</div><div data-ms="status" role="alert"></div>';
 const control=materialControl;
 control('search').value=s.query;control('filter').value=s.filter;
 control('search').oninput=e=>{s.query=e.target.value;materialCatalog();};
 control('filter').onchange=e=>{s.filter=e.target.value;materialCatalog();};
 control('list').onclick=e=>{const id=e.target.closest('[data-material-id]')?.dataset.materialId;if(id)void materialAction(()=>materialOpen(id));};
 control('new').onclick=()=>materialAction(()=>materialAdd(materialNew(control('newtype').value)));
 control('left').onclick=()=>{s.left=!s.left;root.classList.toggle('ms-left',s.left);control('left').setAttribute('aria-expanded',s.left);};
 const file=root.querySelector('#material-file');
 control('open').onclick=()=>file.click();
 file.onchange=()=>{const selected=file.files[0];file.value='';if(selected)void materialAction(async()=>{
  if(selected.size>MATERIAL_LIMIT)throw Error('Файл больше 64 МБ');
  const imported=await materialCheckImages(materialValidate(JSON.parse(await selected.text())));
  const existing=await materialStore('get',{id:imported.id});
  if(existing && JSON.stringify(existing.doc)===JSON.stringify(imported)){materialSelect(imported,existing.revision);return;}
  await materialAdd(existing?materialCopy(imported):imported);
 });};
 materialCatalog();materialNotify();
 if(!doc)return;
 control('right').onclick=()=>{s.right=!s.right;root.classList.toggle('ms-right',s.right);control('right').setAttribute('aria-expanded',s.right);};
 control('read').onclick=()=>{const loc=materialObjectLocation(s.active);materialReader.index=loc?doc.blocks.indexOf(loc.block):0;materialRead();};
 control('export').onclick=()=>materialExport().catch(e=>{s.error=e.message;materialNotify();});
 control('duplicate').onclick=()=>materialAction(async()=>{const copy=materialCopy(doc);copy.title=copy.title.slice(0,230)+' — копия';await materialAdd(copy);});
 control('delete').onclick=()=>{if(confirm('Удалить «'+doc.title+'» из каталога?'))void materialAction(async()=>{
  await materialStore('delete',{id:doc.id,revision:s.revision});s.rows=s.rows.filter(r=>r.id!==doc.id);
  materialSelect(null,0);if(s.rows.length)await materialOpen(s.rows[0].id);
 });};
 control('title').value=doc.title;
 control('title').oninput=e=>{const title=e.target.value.trim();if(title){doc.title=title;const row=s.rows.find(r=>r.id===doc.id);if(row)row.title=title;materialCatalog();materialChanged();}};
 control('title').onblur=e=>{e.target.value=doc.title;};
 control('tags').value=doc.tags.join(', ');
 control('tags').onchange=e=>{const tags=[...new Set(e.target.value.split(',').map(v=>v.trim()).filter(Boolean))];
  if(tags.length>32||tags.some(t=>t.length>64)){e.target.value=doc.tags.join(', ');status('До 32 тегов по 64 символа',true);return;}doc.tags=tags;materialChanged();};
 materialContent(root,doc);
}
function materialContent(root,doc){
 const s=materialSession,body=materialControl('body');
 materialBindInsertion(body);
 const items=doc.blocks.flatMap(block=>block.items);
 const surface=()=>body.querySelector('[data-ms-text="'+s.active+'"]');
 const item=()=>items.find(v=>v.id===s.active);
 function remember(el){if(!el)return;const mark=qwLiveBookmark(el);if(mark){s.active=el.dataset.msText;s.bookmark=mark;refresh(el);}}
 function refresh(el){
  const {style}=qwSelectionAppearance(el,qwLiveRange(el));
  materialControl('size').value=style.size??'';materialControl('font').value=style.font||'';
  materialControl('color').value=style.color||'#000000';
  materialControl('bold').setAttribute('aria-pressed',style.weight==='bold');
  materialControl('italic').setAttribute('aria-pressed',style.slant==='italic');
  for(const key of ['align','line','before','after','indent'])materialControl(key).value=style[key]??'';
  materialControl('underline').setAttribute('aria-pressed',style.underline===true);
 }
 function save(el){const entry=items.find(v=>v.id===el.dataset.msText);entry.source=qwLiveSource(el);materialChanged();}
 for(const [index,block] of doc.blocks.entries()){
  const section=document.createElement('section');body.append(section);
  materialSectionHeader(section,doc,block,index);
  if(block.collapsed)continue;
  for(const entry of block.items){
   const wrap=document.createElement('div');wrap.dataset.msObject=entry.id;wrap.className='ms-object ms-'+entry.kind+'-object';section.append(wrap);
   wrap.onpointerdown=e=>{if(!e.target.closest('[data-ms-text]')&&s.active!==entry.id){s.active=entry.id;s.bookmark=null;}};
   wrap.append(materialObjectOps(entry));
   if(entry.kind==='image'){materialImageView(entry,wrap);continue;}
   if(['graph','diagram'].includes(entry.kind)){materialScienceView(entry,wrap);continue;}
   if(entry.kind!=='text'){const label=document.createElement('small');label.textContent=entry.kind==='note'?(doc.type==='script'?'Режиссёрская заметка':'Личная заметка'):'Цитата';wrap.append(label);}
   const el=document.createElement('div');el.className='ms-text qw-rich';el.contentEditable='true';el.dataset.msText=entry.id;
   el.setAttribute('role','textbox');el.setAttribute('aria-multiline','true');el.setAttribute('aria-label','Текст материала');wrap.append(el);
   if(entry.style)qwLiveApplyStyle(el,entry.style,true);
   qwLiveMount(el,entry.source);
   el.onclick=e=>{const atom=e.target.closest('[data-qw-live-atom]');if(atom){s.active=entry.id;s.bookmark=qwLiveBookmark(el);materialFormula(el,atom);}};
   el.onkeydown=e=>{const atom=e.target.closest('[data-qw-live-atom]');if(atom&&['Enter',' '].includes(e.key)){e.preventDefault();atom.click();}};
   el.oninput=()=>{save(el);remember(el);};el.onkeyup=el.onmouseup=el.onfocus=()=>remember(el);
   el.onpaste=e=>{if([...e.clipboardData.items].some(i=>i.kind==='file')){s.active=entry.id;s.bookmark=qwLiveBookmark(el);return;}
    e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));};
   el.ondrop=e=>e.preventDefault();
  }
 }
 function format(key,value){
  const el=surface();if(!el)return;
  qwLiveRestore(el,s.bookmark);const range=qwLiveRange(el);
  if(QW_PARAGRAPH_STYLES.has(key)){qwLiveParagraphStyle(el,range,key,value);save(el);}
  else if(!range.collapsed){qwLiveTextSelection(el,range,key,value);save(el);}
  else{const entry=item();entry.style=qwTextStyle({...entry.style,version:1,[key]:value});qwLiveApplyStyle(el,entry.style,true);materialChanged();}
  remember(el);
 }
 for(const [button,key,on,off] of [['bold','weight','bold','normal'],['italic','slant','italic','normal'],['underline','decoration','underline','none']]){
  const element=materialControl(button);element.onmousedown=e=>e.preventDefault();
  element.onclick=()=>format(key,element.getAttribute('aria-pressed')==='true'?off:on);
 }
 for(const key of ['font','size','color','align','line','before','after','indent']){
  materialControl(key).onchange=e=>{try{const value=key==='size'?qwPointValue(e.target.value):['line','before','after','indent'].includes(key)?Number(e.target.value):e.target.value;
   qwTextStyle({version:1,[key]:value});format(key,value);}catch(err){status(err.message,true);}};
 }
 const library=root.querySelector('.qw-author-library');
 qwBindLibrary(library,qwReadAuthorStyles,qwWriteAuthorStyles,()=>{
  const el=surface();if(!el)throw Error('Выберите текстовый фрагмент');qwLiveRestore(el,s.bookmark);
  const {style}=qwSelectionAppearance(el,qwLiveRange(el));
  return qwTextStyle(Object.assign({version:1},Object.fromEntries(Object.entries(style).filter(([k,v])=>Object.hasOwn(QW_TEXT_RULES,k)&&v!==undefined))));
 },value=>{const entry=item(),el=surface();if(!el)throw Error('Выберите текстовый фрагмент');if(value)entry.style=structuredClone(value);else delete entry.style;
  qwLiveApplyStyle(el,value||{version:1},true);materialChanged();refresh(el);});
 materialOutline();
 if(surface())refresh(surface());
}
