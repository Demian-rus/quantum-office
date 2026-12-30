/* Built-in scientific atlas: immutable source -> explicit working copy. Opening never populates material storage. */
// Per mounted workspace only. Do not write search or interaction state into user documents.
const qoSci04ReadingPlaces=new WeakMap();
const QO_SCI04_PREF='quantum-office.scientific-atlas.v1';
function qoScientificLibrary04List(){return structuredClone(QO_SCI04_META);}
function qoScientificLibrary04Material(id){if(!Object.hasOwn(QO_SCI04_DOCUMENTS,id))throw Error('Неизвестный образец атласа');return structuredClone(QO_SCI04_DOCUMENTS[id]);}
function qoSci04Item(d){return d.blocks.flatMap(b=>b.items).find(i=>['graph','diagram'].includes(i.kind));}
function qoSci04Ill(d){const i=qoSci04Item(d);return qoIllustrationDocument(i.kind,i.model,{title:d.title,topic:d.topic,tags:d.tags});}
function qoSci04Prefs(){try{const p=JSON.parse(localStorage.getItem(QO_SCI04_PREF)||'{}');return {stars:(Array.isArray(p?.stars)?p.stars:[]).filter(s=>typeof s==='string'),sets:(Array.isArray(p?.sets)?p.sets:[]).filter(s=>typeof s?.name==='string'&&Array.isArray(s.ids)).map(s=>({name:s.name,ids:s.ids.filter(id=>typeof id==='string')}))};}catch{return {stars:[],sets:[]};}}
function qoSci04Update(fn){const p=qoSci04Prefs();fn(p);localStorage.setItem(QO_SCI04_PREF,JSON.stringify(p));return p;}
function qoSci04SVG(d){const i=qoSci04Item(d),t=document.createElement('template');t.innerHTML=materialScienceSVG(i);const svg=t.content.querySelector('svg');if(!svg||!svg.viewBox?.baseVal.width)throw Error('Рендерер не вернул векторную иллюстрацию');const box=svg.viewBox.baseVal;svg.setAttribute('xmlns','http://www.w3.org/2000/svg');svg.setAttribute('width',String(box.width));svg.setAttribute('height',String(box.height));svg.setAttribute('preserveAspectRatio','xMidYMid meet');return {xml:new XMLSerializer().serializeToString(svg),width:box.width,height:box.height};}
async function qoSci04PNG(d,max=1600){const {xml,width,height}=qoSci04SVG(d);const src=URL.createObjectURL(new Blob([xml],{type:'image/svg+xml;charset=utf-8'}));try{const image=new Image();image.src=src;await image.decode();const cn=document.createElement('canvas'),s=max/Math.max(width,height);cn.width=Math.max(1,Math.round(width*s));cn.height=Math.max(1,Math.round(height*s));const ctx=cn.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,cn.width,cn.height);ctx.drawImage(image,0,0,cn.width,cn.height);const png=await new Promise(r=>cn.toBlob(r,'image/png'));if(!png)throw Error('PNG не создан');return {png,width:cn.width,height:cn.height};}finally{URL.revokeObjectURL(src);}}
async function qoSci04Export(d,type){
 const base=safeFile(d.title);if(type==='qmaterial'){const copy=structuredClone(d);copy.id=materialId();copy.createdAt=copy.updatedAt=new Date().toISOString();const native=materialValidate(copy);return download(base+'.qmaterial',JSON.stringify(native,null,2),'application/json');}
 if(type==='svg')return download(base+'.svg',qoSci04SVG(d).xml,'image/svg+xml;charset=utf-8');
 const {png,width,height}=await qoSci04PNG(d,type==='pdf'?2400:1600);if(type==='png')return download(base+'.png',png,'image/png');
 if(type!=='pdf'||!globalThis.PDFLib?.PDFDocument)throw Error('Экспорт PDF недоступен');const pdf=await PDFLib.PDFDocument.create();pdf.setTitle(d.title);const fig=await pdf.embedPng(await png.arrayBuffer()),w=width>=height?841.89:595.28,h=width>=height?595.28:841.89,p=pdf.addPage([w,h]),s=Math.min((w-64)/width,(h-64)/height);p.drawImage(fig,{x:(w-width*s)/2,y:(h-height*s)/2,width:width*s,height:height*s});return download(base+'.pdf',await pdf.save(),'application/pdf');
}
async function qoSci04WorkspaceInsert(which){
 const anchor=document.getElementById(which==='writer'?'qo-writer-image-file':'qo-slide-image-picker');if(!anchor)return;
 const docs=await qoScientificLibrary04Open({pick:true,limit:1,insertLabel:'Вставить изображение',raster:true,session:anchor});if(!docs?.length||!anchor.isConnected)return;
 try{const d=docs[0],{png}=await qoSci04PNG(d,1280);if(!anchor.isConnected)return;if(png.size>1500000)throw Error('PNG превышает допустимый размер 1,5 МБ');const dt=new DataTransfer();dt.items.add(new File([png],safeFile(d.title)+'.png',{type:'image/png'}));anchor.files=dt.files;anchor.dispatchEvent(new Event('change',{bubbles:true}));}catch(e){status(e.message||String(e),true);}
}
function qoScientificLibrary04Open({pick=false,limit=1,initialId='',insertLabel='',raster=false,session=null,editorKind='',onPick}={}){
 const es=editorKind?QO_SCI04_META.filter(e=>e.kind===editorKind):QO_SCI04_META,place=session&&!initialId?qoSci04ReadingPlaces.get(session):null,dialog=document.createElement('dialog');dialog.className='qw-dialog qo-sci04-atlas';dialog.setAttribute('aria-label','Научный атлас');
 const toggle=(a,id)=>a.includes(id)?a.filter(x=>x!==id):[...a,id];
 // Preview cards remain illustrated records, not toolbar buttons. Only explicit commands opt in.
 const role=(a,attrs)=>attrs.includes('qw-primary')?'primary':a==='edit'?'launch':a==='star'?'mode':a==='choose'?'primary':'command';
 const b=(a,caption,attrs='')=>'<button type="button" data-qo-command="'+role(a,attrs)+'" data-qa-action="'+a+'" '+attrs+'>'+caption+'</button>';
 dialog.innerHTML='<header><div><small>QUANTUM OFFICE   /   НАУЧНАЯ БИБЛИОТЕКА</small><h2>Научный атлас</h2><p>Готовые модели для объяснения, исследования и редактирования.</p></div>'+b('close','Закрыть','aria-label="Закрыть научный атлас"')+'</header><div class="qa-controls"><label>Поиск<input type="search" data-qa-search placeholder="Название, тема или тег"></label><label>Предмет<select data-qa-subject><option value="">Все предметы</option><option>Математика</option><option>Физика</option></select></label><label>Раздел<select data-qa-section></select></label><label>Подборка<select data-qa-set></select></label></div><div class="qa-shelf"><section class="qa-browse" aria-label="Образцы"><div class="qa-catalog-ruler"><span>01 · Указатель</span><div class="qa-count" data-qa-count aria-live="polite"></div></div><div class="qa-grid" data-qa-grid></div></section><aside class="qa-detail" data-qa-detail aria-label="Предпросмотр модели"></aside></div><footer><span data-qa-status role="status"></span>'+b('choose',qwEsc(insertLabel||'Вставить модель'),pick?'class="qw-primary"':'hidden')+'</footer>';
 document.body.append(dialog);const $=s=>dialog.querySelector(s),grid=$('[data-qa-grid]'),detail=$('[data-qa-detail]'),set=$('[data-qa-set]'),section=$('[data-qa-section]'),subject=$('[data-qa-subject]'),search=$('[data-qa-search]'),out=$('[data-qa-status]'),count=$('[data-qa-count]');let chosen=es.some(e=>e.id===initialId)?initialId:es[0].id,selected=new Set(initialId?[initialId]:[]),prefs=qoSci04Prefs(),work=new Map(),descriptors=new Map(es.map(e=>[e.id,e])),seen=new Map(),observer=null,busy=false,resolver;
 const result=new Promise(r=>{resolver=r;});let returned=null;
 function savePlace(){if(session)qoSci04ReadingPlaces.set(session,{query:search.value,subject:subject.value,section:section.value,set:set.value,chosen,top:$('.qa-browse').scrollTop});}
 function tell(s){out.textContent=s;}
 function current(id=chosen){return work.get(id)||qoScientificLibrary04Material(id);}
 function thumb(id){
  if(seen.has(id))return seen.get(id);
  const c=qoSci04SVG(current(id)),url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(c.xml);if(seen.size>25)seen.delete(seen.keys().next().value);seen.set(id,url);return url;
 }
 function fill(el){if(!el.isConnected||el.querySelector('img'))return;try{const img=new Image();img.alt='';img.src=thumb(el.dataset.qaThumb);el.replaceChildren(img);}catch{el.textContent='Предпросмотр недоступен';}}
 function settings(){
  const last=set.value;set.replaceChildren(new Option('Все модели',''),new Option('★ Избранное','*'),...prefs.sets.map((s,i)=>new Option(s.name,'s'+i)));if([...set.options].some(o=>o.value===last))set.value=last;
  const cur=section.value;section.replaceChildren(new Option('Все разделы',''),...[...new Set(es.filter(e=>!subject.value||e.subject===subject.value).map(e=>e.section))].sort((a,b)=>a.localeCompare(b,'ru')).map(s=>new Option(s,s)));if([...section.options].some(o=>o.value===cur))section.value=cur;
 }
 function drawDetail(){const e=descriptors.get(chosen);if(!e){detail.innerHTML='<p>Выберите модель</p>';return;}
  const d=current(),star=prefs.stars.includes(chosen);
  detail.innerHTML='<div class="qa-eyebrow"><span class="qa-register-tag">Лист '+String(es.findIndex(entry=>entry.id===e.id)+1).padStart(2,'0')+'</span>'+qwEsc(e.subject+'   /   '+e.section)+'</div><h3>'+qwEsc(d.title)+'</h3><div class="qa-large"></div><p>'+qwEsc(e.guide)+'</p><div class="qa-tags">'+e.tags.slice(0,6).map(t=>'<button type="button" data-qa-tag="'+qwEsc(t)+'">'+qwEsc(t)+'</button>').join('')+'</div><p class="qa-note">'+(raster?'В Writer и Slides вставляется PNG. Редактируемый оригинал остаётся в атласе.':(work.has(chosen)?'Изменённая рабочая копия.':'Редактируемый образец. Оригинал не изменится.'))+'</p><div class="qa-actions" role="group" data-qo-command-group="utilities">'+(editorKind?'':b('edit','Редактировать копию','title="Развернуть редактор рабочей копии; оригинал останется в атласе"'+(pick?'':' class="qw-primary"')))+b('star',star?'★ В избранном':'☆ В избранное','aria-pressed="'+star+'"')+'</div><details><summary>Сохранение и экспорт</summary><div class="qa-actions" role="group" data-qo-command-group="utilities">'+b('save','Сохранить в Studio')+b('save-il','В мои иллюстрации')+b('qmaterial','QMATERIAL')+b('svg','SVG')+b('png','PNG')+b('pdf','PDF','title="PDF с иллюстрацией 2400 px; SVG сохраняет вектор"')+'</div></details><details><summary>Мои подборки</summary><div class="qa-set-editor">'+prefs.sets.map((s,i)=>'<label class="qo-choice"><input type="checkbox" data-qa-membership="'+i+'" '+(s.ids.includes(chosen)?'checked':'')+'><span>'+qwEsc(s.name)+'</span></label>').join('')+'<label>Новая подборка<input data-qa-new maxlength="64" placeholder="Например, к уроку № 5"></label>'+b('new-set','Создать и добавить')+'</div></details>';
  const img=new Image();img.alt=e.title;try{img.src=thumb(chosen);detail.querySelector('.qa-large').append(img);}catch(err){tell(err.message);}
 }
 // The atlas can itself be the multi-picker inside the illustration picker.
 // Preserve intentional cross-filter choices, but name them before the insert.
 const basket=pick&&limit>1?document.createElement('details'):null;
 if(basket){basket.className='qa-basket';basket.hidden=true;basket.innerHTML='<summary aria-label="Проверить отмеченные модели"></summary><div class="qa-basket-content"><strong>Будут вставлены</strong><ul></ul>'+b('clear-marks','Снять все отметки')+'</div>';dialog.querySelector(':scope > footer').insertBefore(basket,$('[data-qa-action=choose]'));}
 function showBasket(matches){
  if(!basket)return;
  const ids=[...selected],shown=new Set(matches.map(e=>e.id)),hidden=ids.filter(id=>!shown.has(id)).length;
  const hiddenKey=ids.filter(id=>!shown.has(id)).join('|');basket.hidden=!ids.length;
  if(hiddenKey!==basket.dataset.hiddenChoices){basket.open=!!hiddenKey;basket.dataset.hiddenChoices=hiddenKey;}else if(!ids.length)basket.open=false;
  basket.querySelector('summary').textContent='Отмечено: '+ids.length+(hidden?' · вне фильтра: '+hidden:'');
  basket.querySelector('ul').replaceChildren(...ids.map(id=>{const li=document.createElement('li');li.textContent=(descriptors.get(id)?.title||'Модель')+(shown.has(id)?'':' · вне фильтра');return li;}));
 }
 function draw(){
  observer?.disconnect();const norm=s=>s.toLocaleLowerCase('ru').replace(/ё/g,'е'),tokens=norm(search.value.trim()).split(/\s+/).filter(Boolean);
  const matches=es.filter(e=>(!subject.value||e.subject===subject.value)&&(!section.value||e.section===section.value)&&(!set.value||(set.value==='*'?prefs.stars.includes(e.id):prefs.sets[Number(set.value.slice(1))]?.ids.includes(e.id)))&&tokens.every(q=>norm([e.title,e.topic,e.section,e.subject,...e.tags].join(' ')).includes(q)));
  if(!matches.some(e=>e.id===chosen))chosen=matches[0]?.id||'';count.textContent='Моделей: '+matches.length+' из '+es.length;
  grid.innerHTML=matches.map(e=>'<article data-qa-card="'+qwEsc(e.id)+'" class="'+(chosen===e.id?'qa-current':'')+'"><button type="button" data-qa-preview="'+qwEsc(e.id)+'" aria-label="'+qwEsc(e.title)+'" aria-pressed="'+(e.id===chosen)+'"><span data-qa-thumb="'+qwEsc(e.id)+'"></span><span class="qa-folio" aria-hidden="true">'+String(es.findIndex(entry=>entry.id===e.id)+1).padStart(2,'0')+'</span><small>'+qwEsc(e.section)+'</small><strong>'+qwEsc(e.title)+'</strong></button>'+(pick&&limit>1?'<label class="qo-choice"><input type="checkbox" data-qa-select="'+qwEsc(e.id)+'" '+(selected.has(e.id)?'checked':'')+'><span>Выбрать</span></label>':'')+'</article>').join('')||'<p class="qa-empty">По этим условиям моделей нет. '+b('reset','Сбросить фильтры')+'</p>';
  const panel=$('.qa-browse');observer=new IntersectionObserver(entries=>{for(const r of entries)if(r.isIntersecting){fill(r.target);observer?.unobserve(r.target);}},{root:panel,rootMargin:'70px'});for(const el of grid.querySelectorAll('[data-qa-thumb]'))observer.observe(el);
  showBasket(matches);drawDetail();$('[data-qa-action=choose]').disabled=busy||!chosen&&!(limit>1&&selected.size);if(pick&&limit>1)$('[data-qa-action=choose]').textContent=(insertLabel||'Вставить')+' ('+(selected.size||Number(!!chosen))+')';
 }
 function finish(docs=null){if(busy)return;savePlace();returned=docs;dialog.close();}
 dialog.addEventListener('close',()=>{observer?.disconnect();dialog.remove();if(returned&&onPick)onPick(returned);resolver(returned);},{once:true});
 search.oninput=draw;subject.onchange=()=>{settings();draw();};section.onchange=set.onchange=draw;
 dialog.onchange=e=>{const el=e.target;if(el.dataset.qaSelect){if(el.checked&&selected.size>=limit){el.checked=false;tell('Предел выбора: '+limit);return;}el.checked?selected.add(el.dataset.qaSelect):selected.delete(el.dataset.qaSelect);draw();}if(el.hasAttribute('data-qa-membership')){try{const name=prefs.sets[Number(el.dataset.qaMembership)].name;prefs=qoSci04Update(p=>{const s=p.sets.find(s=>s.name===name);if(!s)throw Error('Подборка уже недоступна');s.ids=el.checked?[...new Set([...s.ids,chosen])]:s.ids.filter(v=>v!==chosen);});settings();draw();tell('Подборка сохранена');}catch(err){tell(err.message);}}};
 dialog.onclick=async ev=>{
  const el=ev.target.closest('button');if(!el||busy)return;
  if(el.dataset.qaTag){set.value='';search.value=el.dataset.qaTag;draw();return;}
  if(el.dataset.qaPreview){chosen=el.dataset.qaPreview;for(const c of grid.querySelectorAll('[data-qa-card]')){const active=c.dataset.qaCard===chosen;c.classList.toggle('qa-current',active);c.firstElementChild.setAttribute('aria-pressed',String(active));}drawDetail();return;}
  const a=el.dataset.qaAction;if(!a)return;if(a==='clear-marks'){selected.clear();draw();search.focus({preventScroll:true});return;}if(a==='close'){finish();return;}if(a==='reset'){search.value='';subject.value='';set.value='';section.value='';settings();draw();return;}
  const id=chosen;try{
   // A filter changes the live preview, not the user's persistent basket.
   if(a==='choose'){const ids=limit>1&&selected.size?[...selected]:id?[id]:[];if(ids.length)finish(ids.map(v=>qoSci04Ill(current(v))));return;}
   if(!id)return;
   if(a==='star'){prefs=qoSci04Update(p=>{p.stars=toggle(p.stars,id);});draw();return;}
   if(a==='new-set'){const name=detail.querySelector('[data-qa-new]').value.trim();if(!name)throw Error('Введите название подборки');prefs=qoSci04Update(p=>{if(p.sets.some(s=>s.name.toLocaleLowerCase('ru')===name.toLocaleLowerCase('ru')))throw Error('Такое название уже есть');p.sets.push({name,ids:[id]});});settings();draw();tell('Создана подборка «'+name+'»');return;}
   if(a==='edit'){const d=structuredClone(current(id)),i=qoSci04Item(d);qwVisualEditor(i.kind,{[i.kind]:structuredClone(i.model)},(_,next)=>{if(!dialog.isConnected)return false;i.model=qoIllustrationModel(i.kind,next);work.set(id,d);seen.delete(id);return ()=>{draw();tell('Изменения применены к рабочей копии. Для сохранения выберите Studio или QMATERIAL.');};},null,null,dialog);return;}
   busy=true;el.disabled=true;const d=structuredClone(current(id));
   if(a==='save'){const now=new Date().toISOString();d.id=materialId();d.title=('Копия · '+d.title).slice(0,240);d.createdAt=d.updatedAt=now;await materialStore('put',{id:d.id,revision:0,doc:materialValidate(d)});tell('Сохранена отдельная копия в библиотеке Studio: '+d.title);}
   else if(a==='save-il'){const added=await qoIllustrationCaptureDocuments([qoSci04Ill(d)]);tell(added?'Редактируемая копия добавлена в банк иллюстраций.':'Такая модель уже регистрировалась: существующие и удалённые редакции оставлены без изменений.');}
   else if(['qmaterial','svg','png','pdf'].includes(a)){await qoSci04Export(d,a);tell('Экспорт: '+a.toUpperCase());}
  }catch(e){tell(e.message||String(e));}finally{busy=false;el.disabled=false;}
 };
 dialog.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.isComposing&&e.target.closest('dialog')===dialog){e.preventDefault();e.stopPropagation();if(basket?.open){basket.open=false;basket.querySelector('summary').focus({preventScroll:true});return;}if(!busy)finish();}});
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();else savePlace();});dialog.showModal();
 if(place){search.value=place.query;subject.value=place.subject;chosen=place.chosen;}
 settings();if(place){for(const [el,v] of [[section,place.section],[set,place.set]])if([...el.options].some(o=>o.value===v))el.value=v;}
 draw();if(initialId)grid.querySelector('[data-qa-card].qa-current')?.scrollIntoView({block:'nearest'});else{search.focus({preventScroll:true});if(place)$('.qa-browse').scrollTop=place.top;}return result;
}
