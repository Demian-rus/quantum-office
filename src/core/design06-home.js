/* DESIGN 06: a read-only index of REAL local documents. No demonstration records,
 * write-on-view metadata, disk scanning or duplicate document storage. The normal
 * editor owns validation, confirmation, saving and recovery after an explicit open. */
const d06Index={mounted:null,lastPage:'',lastTarget:'',base:[],books:new Map()};
const d06Kinds={sheet:['Таблица','sheet','QBOOK XLSX CSV'],writer:['Текст','writer','QDOC DOCX HTML'],slides:['Презентация','slides','QSLIDES'],photo:['Фото','photo','QSTUDIO изображение холст'],work:['Работа','work','QWORK конструктор'],diagnostics:['Диагностика','diagnostics','QDIAG'],diagnosticTemplate:['Шаблон диагностики','diagnostics','QTPL'],studio:['Материал','studio','QMATERIAL Studio лекция сценарий рукопись'],illustrations:['Иллюстрация','illustrations','график схема чертёж']};
const d06Esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const d06Icon=name=>qoHeaderIcon(name);
const d06Date=v=>{const n=typeof v==='number'?v:Date.parse(v);return Number.isFinite(n)&&n>0?n:0;};
const d06Normalize=v=>String(v??'').normalize('NFKC').toLocaleLowerCase('ru').replace(/ё/g,'е').trim();
function d06Row(kind,id,title,date=0,detail='',extra=''){
 if(!Object.hasOwn(d06Kinds,kind)||typeof title!=='string'||!title.trim()||typeof id!=='string'||!id)return null;
 return {kind,id,key:kind+':'+id,title:title.trim(),date:d06Date(date),detail,extra};
}
function d06Storage(){return (typeof qoNativeDesktop!=='undefined'&&qoNativeDesktop)?globalThis.qoDraftStorage:globalThis.localStorage;}
/* Drafts do not constitute a file history. A default, unsaved editor is not a
 * document. Extract bounded headers from the existing draft record; the app already
 * loaded the body. Do not retain serialised HTML/base64/images or copy model trees. */
const d06DraftCache=new Map();
function d06DraftMeta(key,kind,live){
 if(!live)return null;
 const raw=d06Storage()?.getItem(key);if(!raw){d06DraftCache.delete(key);return null;}
 const cached=d06DraftCache.get(key);if(cached&&cached.raw===raw&&cached.live===live)return cached.meta;
 // Only retain modest raw values for exact equality. Never retain a heavy raster,
 // QWORK or presentation as a side effect of visiting the dashboard.
 d06DraftCache.delete(key);
 // Read actual serialized draft, not an auto-generated fallback editor. Validate at
 // the catalog boundary. Studio catalogue uses a metadata-only database query instead.
 let data;try{data=JSON.parse(raw);}catch{return null;}
 if(!data||typeof data!=='object')return null;
 if(kind==='writer'&&(typeof data.html!=='string'||typeof data.name!=='string'))return null;
 if(kind==='slides'&&(!Array.isArray(data.slides)||!data.slides.length||typeof data.name!=='string'))return null;
 if(kind==='photo'&&(data.version!==1||!Array.isArray(data.strokes)||typeof data.name!=='string'||data.name!==live))return null;
 if(kind==='work'&&(data.format!=='quantum-work'||data.version!==1||data.id!==live.id||!Array.isArray(data.tasks)))return null;
 const title=kind==='work'?live.title:kind==='photo'?live:live.name;
 const row=d06Row(kind,'current',title,data.updated||data.updatedAt,'Текущий черновик');
 const diag=kind==='writer'&&typeof data.diagnostic?.title==='string'&&Array.isArray(data.diagnostic.sections)
  ?d06Row('diagnostics','current',data.diagnostic.title,0,'Текущая диагностика'):null;
 const meta={row,diag};if(raw.length<=262144)d06DraftCache.set(key,{raw,live,meta});return meta;
}
function d06Documents(home){
 const rows=[],books=new Map(),registered=new Map(workspace.books.map(b=>[b.id,b]));
 for(const card of home.querySelectorAll('#qo-home-books .file-card')){
  const btn=card.querySelector('.file-open'),id=btn?.dataset.id,b=id&&registered.get(id);
  if(!b)continue;const row=d06Row('sheet',id,b.name,b.updated,b.sheets.length+' л.');if(!row)continue;
  rows.push(row);books.set(id,card.querySelector('.file-card-actions')?.innerHTML||'');
 }
 for(const [key,kind,model] of [[qoWriterKey,'writer',qoWriter],[qoSlidesKey,'slides',qoSlides],[qoPhotoStorageKey,'photo',qoPhotoFile],[QW_KEY,'work',qwCorrupt?null:qwDoc]]){
  try{const item=d06DraftMeta(key,kind,model);if(item?.row)rows.push(item.row);if(item?.diag)rows.push(item.diag);}catch{/* storage unavailable: never invent a persisted file */}
 }
 try{for(const t of qdLibraryRead()){const r=d06Row('diagnosticTemplate',t.id,t.title,0,'Личный шаблон',t.grade);if(r)rows.push(r);}}catch{}
 d06Index.base=rows;d06Index.books=books;return rows;
}
function d06Ordered(rows){return [...rows].sort((a,b)=>b.date-a.date||a.title.localeCompare(b.title,'ru'));}
function d06Action(r){
 if(r.kind==='sheet')return 'data-action="open" data-id="'+d06Esc(r.id)+'"';
 if(['writer','slides','photo','diagnostics'].includes(r.kind))return 'data-action="route" data-target="'+r.kind+'"';
 if(r.kind==='work')return 'data-action="launcher-work" data-target="work"';
 return 'data-d06-open="'+d06Esc(r.key)+'"';
}
function d06Match(r,query){const value=d06Normalize([r.title,r.detail,r.extra,...d06Kinds[r.kind]].join(' '));return d06Normalize(query).split(/\s+/).every(word=>value.includes(word));}
function d06Record(r){
 const [type,icon]=d06Kinds[r.kind],desc=[r.detail,r.date?niceDate(r.date):''].filter(Boolean).join(' · ');
 const menu=r.kind==='sheet'&&d06Index.books.get(r.id);
 return '<article class="d06-doc-row" data-d06-kind="'+r.kind+'"><button type="button" class="d06-doc-open" '+d06Action(r)+' aria-label="'+d06Esc(type+': '+r.title+(desc?', '+desc:''))+'" title="'+d06Esc(type+': '+r.title)+'"><span class="d06-doc-icon" aria-hidden="true">'+d06Icon(icon)+'</span><span class="d06-doc-type">'+d06Esc(type)+'</span><strong class="d06-doc-title">'+d06Esc(r.title)+'</strong><small class="d06-doc-meta">'+d06Esc(desc)+'</small></button>'+(menu?'<details class="d06-doc-actions"><summary aria-label="Действия с книгой '+d06Esc(r.title)+'">⋯</summary><div>'+menu+'</div></details>':'')+'</article>';
}
function d06Resume(rows){
 const latest=d06Ordered(rows).find(r=>r.date),actual=rows.find(r=>r.key===d06Index.lastTarget);
 const candidate=actual||latest||rows.find(r=>r.kind==='sheet'&&r.id===workspace.active)||rows[0];
 if(!candidate)return '<span class="d06-resume-empty">Пока нечего продолжить</span>';
 const scope=actual?'Последняя работа в этом сеансе':latest?'Последний изменённый документ':'Доступный документ';
 return '<button type="button" '+d06Action(candidate)+' aria-label="'+d06Esc(scope+': '+candidate.title)+'" title="'+d06Esc(scope+': '+candidate.title)+'">'+d06Icon(d06Kinds[candidate.kind][1])+'<span><small>'+d06Esc(scope)+'</small><strong>'+d06Esc(candidate.title)+'</strong></span><span aria-hidden="true">↗</span></button>';
}
function d06Initial(root){const n=Number(root.closest('[data-d06-initial-limit]')?.dataset.d06InitialLimit);return n>=1&&n<=20?n:6;}
function d06RowsInto(root,all){
 const list=root.querySelector('.d06-doc-list'),input=root.querySelector('.d06-search input');
 if(!list||!input)return;const q=input.value,found=all.filter(r=>d06Match(r,q));const limit=root._d06Limit||d06Initial(root);
 list.innerHTML=found.length?found.slice(0,limit).map(d06Record).join(''):'<p class="d06-doc-empty">'+(q?'Ничего не найдено. Измените запрос.':'Пока нет сохранённых документов.')+'</p>';
 const more=root.querySelector('[data-d06-more]');more.hidden=found.length<=limit;more.textContent='Показать ещё ('+Math.max(0,found.length-limit)+')';
 root.querySelector('[data-d06-count]').textContent=q?'Найдено: '+found.length:'';
}
function d06Wrap(cls,content){return '<div class="'+cls+'">'+content+'</div>';}
function d06Buttons(controls){return controls.map(([attrs,caption,icon])=>'<button type="button" '+attrs+'>'+d06Icon(icon)+'<span>'+caption+'</span></button>').join('');}
function wfHomeBackupRoutes(){
 // Reuse each owner's exporter. Studio and illustration archives have the same
 // extension, not the same contents. Merely expanding this list performs no I/O.
 const items=[['studio','Каталог Studio · QMCATALOG'],['illustrations','Копии иллюстраций · QMCATALOG'],['work','Текущая работа · QWORK'],['questions','Личные вопросы · QBANK']];
 // The teacher-project controller initializes after the first Home paint.
 items.push(['teacher','Проект преподавателя · QTEACHER']);
 return '<p>Отдельные файлы:</p><div class="wf-backup-routes">'+items.map(([id,text])=>'<button type="button" data-qo-command="command" data-wf-backup="'+id+'">'+text+'</button>').join('')+'</div><p>Один материал: в Studio откройте его и выберите QMATERIAL. Непринятую рукопись выгружайте из списка версий. QTEACHER переносит связанную книгу учеников с журналом, а не весь профиль.</p>';
}
async function wfHomeBackupAction(kind){
 if(kind==='studio'){const raw=await materialMakeArchive(bytes=>confirm('Архив Studio: '+(bytes/1048576).toFixed(1)+' МиБ. Скачать QMCATALOG?'));if(raw!==null)await download('Quantum-Studio.qmcatalog',raw,'application/json');return;}
 if(kind==='work'){if(qwCorrupt)throw Error('Черновик работы не прочитан. Откройте Конструктор для восстановления.');await qwSaveFile();return;}
 if(kind==='questions'){await qdBankExport();return;}
 if(kind==='teacher'){await qoHubExportProject();return;}
 if(kind==='illustrations'){route('illustrations');if(page!=='illustrations')return;const menu=document.querySelector('.qo-il-backup');if(menu){menu.open=true;menu.querySelector('summary')?.focus();}}
}
function d06Context(home){
 const rows=d06Documents(home),part=s=>home.querySelector(s)?.outerHTML||'',parts=s=>Array.from(home.querySelectorAll(s),el=>el.outerHTML).join('');
 const scope=home.querySelector('.launcher-note')?.textContent||'';
 const projects=home.querySelector('.qo-home-project'),projectAction=projects?.querySelector('button')?.outerHTML||'',projectFile=projects?.querySelector('input')?.outerHTML||'';
 return {editors:parts('.qo-home-editors .launcher-editor'),education:parts('.qo-education-launcher .launcher-tile'),reset:part('[data-action="reset-education-view"]'),icon:d06Icon,
 documents:'<section class="d06-documents" aria-label="Документы рабочего места"><label class="d06-search">'+d06Icon('search')+'<input autocomplete="off" type="search" aria-label="Поиск документов по названию или типу" placeholder="Название или тип документа"></label><span data-d06-count role="status"></span><div class="d06-doc-list">'+(rows.length?d06Ordered(rows).slice(0,6).map(d06Record).join(''):'<p class="d06-doc-empty">Пока нет сохранённых документов.</p>')+'</div><button hidden type="button" data-d06-more>Показать ещё</button><small hidden class="d06-catalog-warning"></small></section>',
 resume:d06Wrap('d06-resume',d06Resume(rows)),projects:'<section class="d06-projects"><div data-d06-project-current></div>'+projectAction+projectFile+'</section>',
 templates:d06Wrap('d06-templates',d06Buttons([['data-action="templates" data-kind="sheet"','Таблицы','sheet'],['data-action="templates" data-kind="writer"','Документы','writer'],['data-action="templates" data-kind="slides"','Презентации','slides'],['data-d06-teaching','Учебные материалы','studio']])),
 backup:d06Wrap('d06-backup',part('[data-action="backup"]')+part('[data-action="restore-backup"]')+'<details class="d06-backup-scope"><summary>Что входит</summary><p>'+d06Esc(scope)+'</p>'+wfHomeBackupRoutes()+'</details>'),
 open:d06Wrap('d06-open',d06Buttons([['data-action="import"','Импорт таблицы','sheet'],['data-action="open-disk"','QBOOK с диска','open'],['data-action="launcher-writer-open"','Открыть текст','writer'],['data-action="launcher-photo-open"','Холст или фото','photo']]))};
}
export function design06HomeMarkup(html,direction){
 if(!['creative','professional','editorial'].includes(direction))return html;
 const tpl=document.createElement('template');tpl.innerHTML=html;const home=tpl.content.querySelector('.office-launcher');
 if(!home)return html;const ctx=d06Context(home);
 if(direction==='creative'&&typeof design06CreativeMarkup==='function')return design06CreativeMarkup(ctx);
 if(direction==='professional'&&typeof design06ProfessionalMarkup==='function')return design06ProfessionalMarkup(ctx);
 if(direction==='editorial'&&typeof design06EditorialMarkup==='function')return design06EditorialMarkup(ctx);
 return html;
}
function d06FromCatalog(meta){
 if(!meta||typeof meta.id!=='string'||!meta.id||!meta.title)return null;
 if(meta.type==='illustration'){
  if(!meta.library||meta.library.deleted||!['graph','diagram'].includes(meta.kind))return null;
  const r=d06Row('illustrations',meta.id,meta.title,meta.updatedAt,meta.kind==='graph'?'График':'Схема или чертёж',Array.isArray(meta.tags)?meta.tags.join(' '):'');
  if(r)r.expected={library:{modelHash:meta.library.modelHash},kind:meta.kind};return r;
 }
 if(!Object.hasOwn(MATERIAL_TYPES,meta.type))return null;
 return d06Row('studio',meta.id,meta.title,meta.updatedAt,MATERIAL_TYPES[meta.type],Array.isArray(meta.tags)?meta.tags.join(' '):'');
}
function d06TeacherProject(host){
 if(!host)return;let p;try{p=qoHubSourceSheet();}catch{return;}if(!p)return;
 host.innerHTML='<button type="button" class="d06-active-project" data-action="open" data-id="'+d06Esc(p.book.id)+'" title="Открыть книгу проекта"><strong>'+d06Esc(p.book.name)+'</strong><small>Книга проекта · '+d06Esc(p.sheet.name)+'</small></button>';
}
async function d06OpenRow(r,token){
 if(!r||d06Index.mounted!==token||!token.isConnected)return;
 const target=r.kind==='diagnosticTemplate'?'diagnostics':r.kind;route(target);
 if(page!==target)return;
 const expectedPage=typeof qoRouteRevision==='number'?qoRouteRevision:null;
 const live=()=>page===target&&(expectedPage===null||qoRouteRevision===expectedPage);
 if(target==='studio'){
  if(materialSession.mounting)await materialSession.mounting;if(!live()||!materialRoot())return;
  if(!materialSession.ready)throw Error('Каталог Studio недоступен');
  if(!materialSession.rows.some(row=>row.id===r.id))materialSession.rows=await materialStore('list');
  if(!live())return;if(!materialSession.rows.some(row=>row.id===r.id))throw Error('Материал больше не находится в каталоге');
  materialCatalogCommand(r.id,'open');
 }else if(target==='illustrations'){
  const rec=await qoIllustrationRead(r.id,r.expected);if(!live())return;
  const host=document.querySelector('#qo-illustration-library')?.closest('.qo-education-body');if(!host)return;
  d06Index.lastTarget=r.key;
  qoIllustrationOpenEditor(r.expected.kind,rec,host,()=>{if(host.isConnected)host.querySelector('[data-il-action="refresh"]')?.click();});
 }else if(target==='diagnostics'){
  if(!qdLibraryPreviewPick('custom',r.id))throw Error('Шаблон больше не находится в библиотеке');
  // Preview only: never replace the current diagnosis implicitly.
  qdRibbonAction('writer-diag-library');qdLibraryPreviewRefresh();
  document.querySelector('#qd-library-preview-slot')?.scrollIntoView({block:'nearest'});d06Index.lastTarget=r.key;
 }
}
async function d06Teaching(root){
 if(!root.isConnected||page!=='home')return;
 route('studio');if(page!=='studio')return;
 const revision=qoRouteRevision;if(materialSession.mounting)await materialSession.mounting;
 if(page!=='studio'||qoRouteRevision!==revision||!materialRoot())return;
 if(!materialSession.ready)throw Error('Каталог Studio недоступен');
 await materialAction(async()=>{materialSession.screen='catalog';},()=>{
  const shelf=materialRoot()?.querySelector('details[data-q5-lessons]');if(!shelf)return;
  shelf.open=true;shelf.scrollIntoView({block:'nearest'});shelf.querySelector('summary')?.focus({preventScroll:true});
 });
}
function d06Capture(area){
 if(area==='sheet'){const b=book();if(b)d06Index.lastTarget='sheet:'+b.id;}
 else if(['writer','slides','photo','work'].includes(area))d06Index.lastTarget=area+':current';
 else if(area==='diagnostics'){if(qdMode!=='library'||!d06Index.lastTarget.startsWith('diagnosticTemplate:'))d06Index.lastTarget='diagnostics:current';}
 else if(area==='studio'){if(materialSession.screen==='editor'&&materialSession.doc?.id)d06Index.lastTarget='studio:'+materialSession.doc.id;}
}
export function design06HomeBind(appRoot,currentPage){
 if(currentPage!=='home'){
  d06Index.mounted=null;
  if(Object.hasOwn(d06Kinds,currentPage)&&!['studio','illustrations'].includes(currentPage))d06Capture(currentPage);
  d06Index.lastPage=currentPage;return;
 }
 if(d06Index.lastPage)d06Capture(d06Index.lastPage);
 d06Index.lastPage='home';
 const root=appRoot.querySelector('.d06-documents');if(!root)return;
 d06Index.mounted=root;
 const home=root.closest('main')||appRoot;let all=d06Ordered(d06Index.base);
 const draw=()=>{d06RowsInto(root,all);const resume=home.querySelector('.d06-resume');if(resume)resume.innerHTML=d06Resume(all);};
 draw();
 root.querySelector('.d06-search input')?.addEventListener('input',()=>{root._d06Limit=d06Initial(root);d06RowsInto(root,all);});
 root.querySelector('[data-d06-more]')?.addEventListener('click',()=>{root._d06Limit=(root._d06Limit||d06Initial(root))+18;d06RowsInto(root,all);});
 home.addEventListener('click',event=>{
  const button=event.target.closest('button');if(!button||!home.contains(button))return;
  const error=e=>status(String(e?.message||e),true);
  if(button.dataset.wfBackup){button.disabled=true;void wfHomeBackupAction(button.dataset.wfBackup).catch(error).finally(()=>{if(button.isConnected)button.disabled=false;});return;}
  if(button.hasAttribute('data-d06-teaching'))void d06Teaching(root).catch(error);
  if(button.hasAttribute('data-d06-open'))void d06OpenRow(all.find(r=>r.key===button.dataset.d06Open),root).catch(error);
 });
 // Native and browser implementations of 'list' read catalog metadata only; no
 // draft initialization, Studio screen navigation, document loads or writes here.
 Promise.resolve().then(async()=>{
  if(!root.isConnected)return;
  const teacherButton=home.querySelector('[data-wf-backup="teacher"]');if(teacherButton){try{teacherButton.disabled=!qoHubSourceSheet();}catch{teacherButton.disabled=true;}teacherButton.title=teacherButton.disabled?'Сначала свяжите таблицу учеников в журнале преподавателя':'Сохранить связанную книгу и журнал результатов';}
  d06TeacherProject(home.querySelector('[data-d06-project-current]'));
  const metas=await materialStore('list',{scope:'all'});
  if(!root.isConnected||d06Index.mounted!==root)return;
  all=d06Ordered([...all,...metas.map(d06FromCatalog).filter(Boolean)]);draw();
 }).catch(()=>{
  if(!root.isConnected||d06Index.mounted!==root)return;
  const warning=root.querySelector('.d06-catalog-warning');warning.hidden=false;warning.textContent='Каталоги Studio и иллюстраций временно недоступны.';
 }).finally(()=>{if(root.isConnected&&d06Index.mounted===root)root.dataset.d06Ready='true';});
}
