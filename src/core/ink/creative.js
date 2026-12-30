// Dense sheets use a bounded, representative thumbnail only; the editable model is never sampled.
function inkPreviewSample(items,budget){
 if(items.length<=budget)return items;
 return Array.from({length:budget},(_,i)=>items[Math.round(i*(items.length-1)/(budget-1))]);
}
function inkApplyCreativeChrome(tokens,body,workspace){
 const allow={'--qo-panel':['--bar','--panel'],'--qo-text':['--ink-fg','--fg'],'--qo-border':['--edge'],'--qo-accent':['--accent'],'--qo-selection':['--active'],'--qo-hover':['--hover'],'--qo-accent-fill':['--ink-primary'],'--qo-on-accent':['--ink-on-primary'],'--qo-module-ink':['--ink-module']};
 for(const [key,names] of Object.entries(allow)){
  const value=tokens?.[key];for(const elem of [body,workspace])for(const name of names){
   if(typeof value==='string'&&CSS.supports('color',value))elem.style.setProperty(name,value);else elem.style.removeProperty(name);
  }
 }
}
// Only this editor document owns UI controls. #publication is a separate
// document: do not copy appearance there or reinterpret authored stroke colors.
function inkBindOfficeChrome(host,body,workspace){
 const colours=['accent','accent-fill','on-accent','focus','border','border-strong','text','muted','panel','surface','surface-alt','selection','selected','hover','pressed','icon'];
 const sizes=['control','control-compact','command-gap','type-label','type-caption','type-body','icon-sm','icon-md','target-min'];
 body.dataset.inkChrome='office';
 host.updateTheme=mode=>{body.dataset.theme=workspace.dataset.theme=mode==='dark'?'dark':'light';};
 host.updateAppearance=tokens=>{
  inkApplyCreativeChrome(tokens,body,workspace);
  for(const name of [...colours,...sizes]){
   const key='--qo-'+name,v=tokens?.[key],valid=typeof v==='string'&&(colours.includes(name)?CSS.supports('color',v):/^\d{1,2}px$/.test(v));
   if(valid)body.style.setProperty(key,v);else body.style.removeProperty(key);
  }
 };
 host.updateTheme(host.currentTheme?.()||host.theme);
 host.updateAppearance(host.appearance?.());
}
// Studio supplies a paper surface and document actions to the shared Ink workspace.
// Bindings, gestures, selections, tools, keyboard and page navigation live in the host.
function createInkCreative(host,ui){
 const {$,run,getSession,getBindings,activeIndex,redraw,history}=ui;
 const paper=QuantumInkPaper,size=i=>paper.size(getSession().book.model.pages[i],host.paper);
 const editor=createPaperEditor(host,ui);
 const ns='http://www.w3.org/2000/svg';
 let current,selectedVector,top=0,left=0,readyView=false,placeTimer=0;
 function place(){
  const s=getSession();if(!s||!readyView)return;const i=activeIndex(),page=s.book.model.pages[i],viewport=s.doc.scrollingElement,el=s.doc.querySelector('[data-ink-page="'+i+'"]');if(!el||!page||!viewport)return;
  const r=el.getBoundingClientRect();if(!r.height)return;const key=ui.tools().settings().tool,pen=key==='inkPen'?'pen':key;
  const slot=[0,1,2].find(i=>$('ink01-favorite-'+i)?.getAttribute('aria-pressed')==='true');
  host.rememberPlace?.({active:page.id,zoom:$('zoom').value,left:viewport.scrollLeft,relative:r.height?Math.min(1,Math.max(-1,-r.top/r.height)):0,pen:['pen','pencil','brush','nib','marker','flat'].includes(pen)?pen:null,slot:slot??-1});}
 host.capturePlace=place;
 function queuePlace(){if(!readyView)return;clearTimeout(placeTimer);placeTimer=setTimeout(place,160);}

 const guide=p=>paper.sheet(p,host.paper).style.kind;
 const entryOf=r=>({ref:r.ref,data:r.data});
 function entriesFor(models){
  const resources=getSession().resources;
  return [...QuantumInkImages.refs(models,host.paper).keys()].map(key=>entryOf(resources.get(key)));
 }
 function changed(selected){
  const {book,resources}=getSession();
  selectedVector=selected.length===1&&selected[0].resource?.kind==='vector'?selected[0]:null;
  $('edit-model').hidden=!selectedVector;
  if(current===book.model)return;
  const live=entriesFor([book.model]);
  if(resources.size>live.length){
   // An undone insertion may be redone. Discard its bytes only when no
   // surviving revision references it, including after a history fork.
   const retained=new Set(live.map(e=>e.ref.key)),seen=new Set();
   for(const model of [...book.past,...book.future])for(const page of model.pages){
    if(seen.has(page))continue;
    seen.add(page);
    for(const obj of page.strokes)if(obj.tool==='image')retained.add(obj.resource.key);
   }
   for(const key of resources.keys())if(!retained.has(key))resources.delete(key);
  }
  host.change(book.model,live);
  current=book.model;
 }
 function pageControls(i){
  $('paper-guide').value=guide(getSession().book.model.pages[i]);
  editor.update(i);queuePlace();
  $('remove-page').title='Удалить лист '+(i+1);
 }
 async function add(navigate){
  const {book}=getSession(),p=book.model.pages[activeIndex()];
  const next={id:crypto.randomUUID(),grid:p.grid,ruled:!!p.ruled,strokes:[]};
  const desc=book.model.newSheet||p.sheet;
  book.commit({...book.model,pages:[...book.model.pages,desc?paper.apply(next,{...desc,regions:[]}):next]});
  await redraw();navigate(book.model.pages.length-1);
 }
 function sheet(doc,page){
  const el=doc.createElement('section'),d=paper.sheet(page,host.paper),{width,height}=paper.dimensions(d);
  el.className='qw-print-page';el.style.width=width+'mm';el.style.height=height+'mm';
  el.style.page='qi'+d.format+d.orientation;
  return el;
 }
 function overlay(el,page,publish=false){
  const doc=el.ownerDocument,svg=doc.createElementNS(ns,'svg'),d=paper.sheet(page,host.paper),{width,height}=paper.dimensions(d);
  svg.setAttribute('viewBox','0 0 '+width+' '+height);svg.setAttribute('class','ink-layer');
  if(!publish||getSession().book.model.printPaper!==false)svg.innerHTML=paper.markup(d);
  el.append(svg);return svg;
 }
 function renderPage(doc,page){
  const el=sheet(doc,page),svg=overlay(el,page,true),resources=getSession().resources;
  for(const s of page.strokes){
   if(s.tool==='image')svg.append(QuantumInkImageView.create(s,resources.get(s.resource.key),doc,paper.size(page,host.paper)));
   else svg.insertAdjacentHTML('beforeend',QuantumInk.publishStroke(s));
  }
  return el;
 }
 async function print(){
  const target=$('measure'),doc=target.contentDocument;
  const style=doc.createElement('style');
  // Chromium uses the unnamed page to calculate one shrink-to-fit factor
  // for the print job, even when every sheet has a named size. Reserve the
  // widest layout here. Only the named pages determine physical media boxes.
  const formats=new Map();
  let widest=0,fallback='';
  for(const p of getSession().book.model.pages){
   const d=paper.sheet(p,host.paper),{width,height}=paper.dimensions(d);
   const name='qi'+d.format+d.orientation;
   if(width>widest){widest=width;fallback='@page{size:'+width+'mm '+height+'mm;margin:0}'}
   formats.set(name,'@page '+name+'{size:'+width+'mm '+height+'mm;margin:0}');
  }
  style.textContent=fallback+[...formats.values()].join('')+'body{margin:0}section{break-inside:avoid;break-after:page;overflow:hidden;print-color-adjust:exact}section:last-child{break-after:auto}.ink-layer{display:block;width:100%;height:100%}';
  doc.head.replaceChildren(style);doc.title=host.title;
  doc.body.replaceChildren(...getSession().book.model.pages.map(p=>renderPage(doc,p)));
  await Promise.all([...doc.querySelectorAll('image')].map(async el=>{const img=new Image();img.src=el.getAttribute('href');await img.decode();}));
  await doc.fonts.ready;host.printFrame(target);
 }
 async function png(){
  const index=activeIndex(),svg=renderPage(document,getSession().book.model.pages[index]).firstChild;
  const {width,height}=size(index),canvas=document.createElement('canvas');
  canvas.width=Math.round(width*300/25.4);canvas.height=Math.round(height*300/25.4);
  svg.setAttribute('width',canvas.width);svg.setAttribute('height',canvas.height);
  const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'}));
  try{
   const img=new Image();img.src=url;await img.decode();
   const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
   if(!blob)throw Error('Не удалось создать PNG');
   const saved=await host.png(blob,index+1);ui.message(saved===true?'Файл сохранён: лист '+(index+1):saved===false?'Сохранение не подтверждено':'Запрошено скачивание: лист '+(index+1));
  }finally{URL.revokeObjectURL(url);}
 }
 async function science(type,object=null){
  const session=getSession(),{book,resources}=session,index=activeIndex(),pageId=book.model.pages[index]?.id;
  const prior=object?JSON.parse(resources.get(object.resource.key).data):null;
  let accepted=false;const restoreWriting=ui.captureWritingChoice?.();
  async function accept(entries,context){
   if(accepted||!entries?.length)return;
   const at=book.model.pages.findIndex(p=>p.id===pageId);
   if(getSession()!==session||at<0)throw Error('Исходный лист недоступен. Изменения не применены.');
   const rollback={model:book.model,past:[...book.past],future:[...book.future]};
   try{
    if(!object){await ui.insertImages(entries,at,type==='atlas'?ui.atlasPoint(session,at,entries[0]):undefined);if(context?.fromExit)restoreWriting?.();accepted=true;return;}
    const current=book.model.pages[at].strokes.find(s=>s.id===object.id);
    if(!current||JSON.stringify(current)!==JSON.stringify(object))throw Error('Исходный объект изменился. Правки сохранены в редакторе.');
    const entry=entries[0],ref=entry.ref;if(ref.key===object.resource.key){accepted=true;return;}
    const c=object.crop,ratio=ref.width*(c.right-c.left)/(ref.height*(c.bottom-c.top));
    const w=Math.min(object.width,object.height*ratio),h=w/ratio;
    const next=QuantumInkImages.validate({...object,resource:ref,width:w,height:h,x:object.x+(object.width-w)/2,y:object.y+(object.height-h)/2},size(at));
    resources.set(ref.key,QuantumInkImageView.prepare(entry,host.images.renderVector,{portable:true}));
    book.editPage(pageId,p=>({...p,strokes:p.strokes.map(s=>s.id===object.id?next:s)}));
    await redraw();getBindings()[at]?.selection.selectIds([object.id]);history();accepted=true;
   }catch(error){if(book.model!==rollback.model){Object.assign(book,rollback);try{await redraw();history();}catch{}}throw error;}
  }
  const entries=await host.science(prior?.kind||type,prior?.model,accept);
  if(!accepted&&entries?.length)await accept(entries);
 }

 // The compact navigator is view-only and uses normal navigate() for selection, scroll and fit.
 function navigator(){
  const pages=$('page'),trigger=document.createElement('button'),dialog=document.createElement('dialog');
  trigger.id='ink-pages-overview';trigger.type='button';trigger.textContent='Миниатюры';trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-controls','ink-pages-panel');
  pages.closest('label').after(trigger);dialog.id='ink-pages-panel';dialog.setAttribute('aria-label','Миниатюры листов');
  dialog.innerHTML='<header><strong>Листы рукописи</strong><button type="button" data-close>Закрыть</button></header><nav class="ink-page-cards" aria-label="Выбор листа"></nav><footer><button type="button" data-prev>Предыдущие</button><span role="status"></span><button type="button" data-next>Следующие</button></footer>';
  document.body.append(dialog);let first=0;const limit=3;
  function show(){
   const {book,resources}=getSession(),all=book.model.pages,nav=dialog.querySelector('nav');nav.replaceChildren();
   const end=Math.min(first+limit,all.length);
   for(let i=first;i<end;i++){
    const p=all[i],b=document.createElement('button'),svg=document.createElementNS(ns,'svg'),d=paper.sheet(p,host.paper),sz=paper.dimensions(d);
    b.type='button';b.dataset.index=String(i);b.setAttribute('aria-current',i===activeIndex()?'page':'false');b.setAttribute('aria-label','Перейти на лист '+(i+1));
    svg.setAttribute('viewBox','0 0 '+sz.width+' '+sz.height);svg.setAttribute('aria-hidden','true');svg.innerHTML=paper.markup(d);
    for(const s of inkPreviewSample(p.strokes,48)){
     if(s.tool==='image')svg.append(QuantumInkImageView.create(s,resources.get(s.resource.key),document,size(i)));
     else if(s.tool==='shape')svg.insertAdjacentHTML('beforeend',QuantumInk.publishStroke(s));
     else{const line=document.createElementNS(ns,'polyline');line.setAttribute('points',inkPreviewSample(s.points,64).map(q=>q[0]+','+q[1]).join(' '));line.setAttribute('stroke',s.color);line.setAttribute('opacity',s.opacity??1);line.setAttribute('fill','none');line.setAttribute('stroke-width',s.widthMm);line.setAttribute('stroke-linecap','round');svg.append(line);}
    }
    const label=document.createElement('span');label.textContent='Лист '+(i+1);b.append(svg,label);nav.append(b);
   }
   dialog.querySelector('[data-prev]').disabled=first===0;dialog.querySelector('[data-next]').disabled=end>=all.length;dialog.querySelector('[role=status]').textContent=(first+1)+'–'+end+' из '+all.length;
  }
  trigger.onclick=()=>{if(!getSession())return;first=Math.floor(activeIndex()/limit)*limit;show();dialog.showModal();dialog.querySelector('[aria-current=page]')?.focus();};
  dialog.querySelector('[data-close]').onclick=()=>dialog.close();
  dialog.querySelector('[data-prev]').onclick=()=>{first=Math.max(0,first-limit);show();};
  dialog.querySelector('[data-next]').onclick=()=>{first+=limit;show();};
  dialog.querySelector('nav').onclick=e=>{const b=e.target.closest('button[data-index]');if(!b)return;dialog.close();ui.navigate(Number(b.dataset.index));};
  dialog.onclose=()=>{dialog.querySelector('nav').replaceChildren();trigger.focus();};
 }
 function toolbar(){
  document.body.classList.add('studio-ink');
  $('save').hidden=true;
  $('back').textContent='‹ Каталог';
  $('reset-current').hidden=$('print-option').hidden=$('grid').parentElement.hidden=true;
  $('remove-page').setAttribute('aria-label','Удалить лист');
  $('publication').title='Страницы рукописи';
  $('zoom').prepend(new Option('Весь лист','sheet'));
  $('zoom').querySelector('[value=fit]').textContent='По ширине';
  $('zoom').value=host.view?.zoom||'sheet';
  if(!$('zoom').value){$('zoom').add(new Option(Math.round(host.view.zoom*100)+'%',host.view.zoom));$('zoom').value=host.view.zoom;}
  $('back').insertAdjacentHTML('afterend','<button id="ink-title" title="Название, тема и теги"></button>');
  const showTitle=()=>{const title=$('ink-title');title.textContent=host.title;title.title=host.title+' · Название, тема и теги';title.setAttribute('aria-label',title.title);};
  showTitle();
  $('ink-title').onclick=()=>run(async()=>{host.title=await host.info();showTitle();});
  $('full').insertAdjacentHTML('beforebegin','<select id="paper-guide" aria-label="Разметка листа"><option value="blank">Белый лист</option><option value="grid">Клетка</option><option value="ruled">Линейка</option></select>'+
   '<select id="ink-insert" aria-label="Вставить из файла или редактора" title="Открыть файл, редактор формул, графиков или схем"><option value="">Источники</option><option value="equation">Формула</option><option value="file">Изображение</option><option value="graph">График</option><option value="diagram">Схема</option><option value="geometry">Чертёж</option><option value="library">Банк иллюстраций</option></select>'+
   '<select id="ink-export" aria-label="Экспорт"><option value="">Экспорт</option><option value="pdf">Печать / PDF</option><option value="png">Лист в PNG</option><option value="file">Файл Studio</option></select>');
  // Pages / view / insert and export keep a consistent order in both hosts.
  const shelf=$('ink-insert-shelf');shelf.append($('ink-insert'),$('ink-export'));
  editor.init();if(typeof createInkWorkspace!=='function')navigator();
  $('paper-guide').onchange=()=>run(async()=>{
   const book=getSession().book,value=$('paper-guide').value;
   book.editPage(book.model.pages[activeIndex()].id,p=>p.sheet||!['blank','grid','ruled'].includes(value)?
    paper.apply(p,{...paper.sheet(p,host.paper),style:paper.preset(value)}):{...p,grid:value==='grid',ruled:value==='ruled'});await redraw();
  });
  $('image-properties').insertAdjacentHTML('beforebegin','<button hidden id="edit-model">Изменить рисунок</button>');
  $('edit-model').onclick=()=>run(()=>science(null,selectedVector));
  $('ink-insert').onchange=e=>{
   const type=e.target.value;e.target.value='';
   if(type==='equation')$('ink-equation').click();else if(type==='file')$('image-picker').click();else if(type)run(()=>science(type));
  };
  host.print=()=>run(print);
  $('ink-export').onchange=e=>{
   const type=e.target.value;e.target.value='';
   if(type)run({pdf:print,png,file:async()=>{const saved=await host.exportFile();ui.message(saved===true?'Файл сохранён: материал Studio':saved===false?'Сохранение не подтверждено':'Запрошено скачивание: материал Studio');}}[type]);
  };
  $('full').onclick=()=>run(host.fullscreen);
  host.updateFull=on=>{$('save').hidden=!on;$('full').setAttribute('aria-pressed',String(on));$('full').textContent=on?'Выйти':'Полный экран';};
  ui.message('');
 }
 async function open(){
  // about:blank inherits quirks mode. Its documentElement measures the full
  // stack of pages, breaking fit-to-page and active-page tracking on scroll.
  await Promise.all(['publication','measure'].map(id=>new Promise(resolve=>{
   const frame=$(id);
   frame.addEventListener('load',resolve,{once:true});
   frame.srcdoc='<!doctype html><html lang="ru"><head><meta charset="utf-8"></head><body></body></html>';
  })));
  toolbar();
  const book=new QuantumInk.Notebook(host.paper),doc=$('publication').contentDocument;
  current=book.model=QuantumInk.validateModel(host.item.model,host.paper);
  const resources=new Map();
  for(const entry of [...host.item.resources,...(host.view?.extra||[])]){
   resources.set(entry.ref.key,QuantumInkImageView.prepare(entry,host.images.renderVector,{portable:true}));
  }
  if(host.view){book.past=host.view.past;book.future=host.view.future;}
  const style=doc.createElement('style');
  style.textContent='*{box-sizing:border-box}body{margin:0}main{padding:12px 0}.qw-print-page{position:relative;margin:0 auto 16px;overflow:hidden}.qw-print-page:last-child{margin-bottom:0}.ink-layer{display:block;width:100%;height:100%;touch-action:none;user-select:none;cursor:var(--ink-cursor,auto)}';
  doc.head.append(style);doc.body.append(doc.createElement('main'));
  editor.bind(doc);
  doc.addEventListener('scroll',()=>{top=doc.scrollingElement.scrollTop;left=doc.scrollingElement.scrollLeft;queuePlace();},{passive:true});
  window.addEventListener('pagehide',place);document.addEventListener('click',queuePlace);document.addEventListener('change',queuePlace);
  // Ink replaces the selection polygon on pointerup. Native dblclick
  // is lost when that replaces the original event target between taps.
  let start,last;
  doc.addEventListener('pointerdown',e=>{
   start=e.isPrimary&&e.button===0&&!e.shiftKey&&e.target.closest('.ink-layer')&&!e.target.closest('[data-handle]')?e:null;
  },true);
  doc.addEventListener('pointerup',e=>{
   const prior=last;last=null;
   if(editor.editing||!start||e.pointerId!==start.pointerId||!selectedVector||ui.tools().settings().tool!=='select'||
      Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)>4)return;
   if(prior?.id===selectedVector.id&&e.timeStamp-prior.time<430&&Math.hypot(e.clientX-prior.x,e.clientY-prior.y)<6){
    run(()=>science(null,selectedVector));
   }else last={id:selectedVector.id,time:e.timeStamp,x:e.clientX,y:e.clientY};
  });
  return {book,doc,layout:[],resources,saved:current,activePageId:host.view?.active};
 }
 function snapshot(){
  place();clearTimeout(placeTimer);const {book}=getSession(),{past,future}=book;
  const live=new Set(host.item.resources.map(e=>e.ref.key));
  const extra=entriesFor([...past,...future]).filter(e=>!live.has(e.ref.key));
  return {past,future,extra,active:book.model.pages[activeIndex()].id,zoom:$('zoom').value,
   top,left};
 }
 function restore(){
  if(host.view){
   top=host.view.top;left=host.view.left;
   const v=host.view,s=getSession(),i=s.book.model.pages.findIndex(p=>p.id===v.active),el=i>=0&&s.doc.querySelector('[data-ink-page="'+i+'"]');
   if(el&&Number.isFinite(v.relative)){ui.selectPage(i);const r=el.getBoundingClientRect();top=s.doc.scrollingElement.scrollTop+r.top+r.height*v.relative;}
   s.doc.scrollingElement.scrollTo(left,top);if(['pen','pencil','brush','nib','marker','flat'].includes(v.pen))ui.tools().activate(v.pen,[0,1,2].includes(v.slot)?v.slot:-1);
   host.view=null;
  }
  readyView=true;
 }
 return {launchAtlas:()=>run(()=>science('atlas')),get editing(){return editor.editing},get busy(){return editor.busy},open,changed,add,pageControls,sheet,overlay,snapshot,restore,size,intercept:editor.intercept,command:editor.command,checkTransfer:editor.checkTransfer};
}
