// Studio owns paper editing. The same Ink Notebook commits each page operation
// once, including a multi-page update or one complete pointer gesture.
function createPaperEditor(host,ui){
 const {$,getSession,getBindings,activeIndex,run,redraw,history,navigate}=ui,P=QuantumInkPaper;
 const book=()=>getSession().book,page=()=>book().model.pages[activeIndex()];
 const desc=p=>P.sheet(p,host.paper),current=()=>desc(page());
 const selected=()=>current().regions.find(r=>r.id===focus);
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 let editing=false,focus=null,pending=null,gesture=null,dialog,paintPage=null;
 const sample=style=>'<svg aria-hidden="true" viewBox="0 0 42 21">'+P.paint(style,0,0,42,21)+'</svg>';
 function init(){
  const guide=$('paper-guide');
  for(let i=3;i<P.kinds.length;i++)guide.add(new Option(P.names[i],P.kinds[i]));
  guide.insertAdjacentHTML('beforebegin','<button id="sheet-settings">Настройка листа</button><button id="paper-mode" aria-pressed="false" title="Редактировать фоновые области">Фон</button>');
  $('sheet-settings').onclick=()=>open();$('paper-mode').onclick=()=>mode(!editing);
  $('bar').insertAdjacentHTML('afterend','<div id="paper-strip" hidden><b>Фон</b><button id="region-new">＋ Область</button><button id="region-style">Стиль</button><button id="region-copy">Дублировать</button><button id="region-delete">Удалить</button><button id="region-undo" title="Отменить">↶</button><button id="region-redo" title="Повторить">↷</button><span id="region-hint"></span><button id="region-close">Готово</button></div>');
  $('region-new').onclick=()=>open('region');$('region-style').onclick=()=>open('edit');
  $('region-close').onclick=()=>mode(false);
  $('region-copy').onclick=duplicate;$('region-delete').onclick=remove;
  for(const key of ['undo','redo'])$('region-'+key).onclick=()=>$(key).click();
  dialog=document.createElement('dialog');dialog.id='paper-dialog';
  dialog.innerHTML='<form id="paper-form"><header><strong>Настройка листа</strong><button type="button" id="paper-cancel" aria-label="Закрыть">×</button></header>'+
   '<div class="paper-content"><div class="paper-fields">'+
   '<label>Применить к<select id="paper-scope"><option value="current">Текущему листу</option><option value="selected">Выбранным листам</option><option value="all">Всем листам</option><option value="default">Новым листам</option><option value="region">Новой области</option><option value="edit" hidden>Выбранной области</option></select></label>'+
   '<div id="paper-pages"></div><div id="paper-size"><div class="paper-pair"><label>Формат<select id="paper-format"><option>A3</option><option>A4</option><option>A5</option></select></label>'+
   '<label>Ориентация<select id="paper-orientation"><option value="portrait">Книжная</option><option value="landscape">Альбомная</option></select></label></div>'+
   '<label class="qo-choice" id="format-row"><input type="checkbox" id="paper-same"><span>Общий формат и ориентация</span></label></div>'+
   '<div id="paper-swatches"></div><div id="paper-custom">'+
   '<label>Цвет бумаги<input type="color" id="paper-bg"></label>'+
   '<label>Цвет разметки<input type="color" id="paper-ink"></label>'+
   '<label>Шаг, мм<input type="number" id="paper-step" min="1" max="50" step="0.1"></label>'+
   '<label><span id="weight-title">Линия, мм</span><input type="number" id="paper-weight" min="0.05" max="2" step="0.01"></label>'+
   '<label>Прозрачность<input type="range" min="0" max="100" id="paper-alpha"><output id="paper-percent"></output></label></div></div>'+
   '<div id="paper-preview"><div id="paper-preview-image"></div><b id="paper-mm"></b><span id="paper-caption"></span></div></div>'+
   '<footer><label class="qo-choice"><input id="paper-print" type="checkbox"><span>Печатать фон в PDF и PNG</span></label><span id="paper-error" role="alert"></span><div class="paper-actions"><button type="button" id="paper-dismiss">Отмена</button><button id="paper-apply">Применить</button></div></footer></form>';
  document.body.append(dialog);
  $('paper-dismiss').onclick=$('paper-cancel').onclick=()=>dialog.close();
  P.kinds.forEach((kind,i)=>{
   const b=document.createElement('button');b.type='button';b.dataset.paper=kind;
   b.innerHTML=sample(P.preset(kind))+'<span>'+P.names[i]+'</span>';
   b.onclick=()=>{setStyle(P.preset(kind));preview()};$('paper-swatches').append(b);
  });
  $('paper-form').oninput=e=>{
   if(e.target.matches('#paper-format,#paper-orientation'))$('paper-same').checked=true;
   preview();
  };
  $('paper-scope').onchange=()=>{
   if($('paper-scope').value==='default'&&book().model.newSheet)loadSheet(book().model.newSheet);
   preview();
  };
  $('paper-form').onsubmit=e=>{e.preventDefault();try{apply()}catch(error){$('paper-error').textContent=error.message}};
 }
 function setStyle(style){
  dialog.dataset.kind=style.kind;
  $('paper-bg').value=style.background;$('paper-ink').value=style.ink;$('paper-step').value=style.step;
  $('paper-weight').value=style.weight;$('paper-alpha').value=Math.round(100*(1-style.alpha));
  for(const el of dialog.querySelectorAll('[data-paper]'))el.setAttribute('aria-pressed',String(el.dataset.paper===style.kind));
 }
 function readStyle(){
  return {kind:dialog.dataset.kind,background:$('paper-bg').value,ink:$('paper-ink').value,step:$('paper-step').valueAsNumber,
   weight:$('paper-weight').valueAsNumber,alpha:(100-$('paper-alpha').valueAsNumber)/100};
 }
 const format=()=>({format:$('paper-format').value,orientation:$('paper-orientation').value});
 function loadSheet(d){
  $('paper-format').value=d.format;$('paper-orientation').value=d.orientation;setStyle(d.style);
 }
 function open(scope='current'){
  if(gesture)return;
  if(scope==='edit'&&!selected())return;
  const sel=$('paper-scope');sel.disabled=scope==='edit';sel.value=scope;
  $('paper-same').checked=false;
  $('paper-pages').replaceChildren(...book().model.pages.map((p,i)=>{
   const b=document.createElement('label'),check=document.createElement('input');b.className='qo-choice';check.type='checkbox';check.value=i;check.checked=i===activeIndex();
   b.append(check,String(i+1));return b;
  }));
  $('paper-print').checked=book().model.printPaper!==false;
  loadSheet(current());
  if(scope==='region')setStyle(P.preset('grid'));
  if(scope==='edit')setStyle(selected().style);
  preview();dialog.showModal();
 }
 function preview(){
  const scope=$('paper-scope').value,region=['edit','region'].includes(scope),multi=['all','selected'].includes(scope);
  const style=readStyle(),kind=style.kind,plain=['blank','color'].includes(kind);
  $('paper-pages').hidden=scope!=='selected';$('paper-size').hidden=region;$('format-row').hidden=!multi;
  $('paper-error').textContent='';$('paper-apply').textContent=scope==='region'?'Выделить область':'Применить';
  $('weight-title').textContent=kind==='dots'?'Диаметр, мм':'Линия, мм';
  $('paper-percent').textContent=$('paper-alpha').value+'%';
  for(const key of ['bg','ink','weight','step','alpha']){
   const el=$('paper-'+key);
   el.disabled=key==='bg'?kind==='blank':plain||key==='step'&&kind==='millimetre';
   el.parentElement.hidden=el.disabled;
  }
  const {width,height}=P.dimensions(format());
  $('paper-mm').textContent=region?'Образец 60 × 40 мм':multi&&!$('paper-same').checked?'Форматы сохранятся':width+' × '+height+' мм';
  $('paper-caption').textContent=scope==='region'?'После выбора протяни рамку по листу':scope==='default'?'Для следующих листов этого документа':kind==='millimetre'?'Шаг 1 мм, деления 5 и 10 мм':'';
  if(!Number.isFinite(style.step)||!Number.isFinite(style.weight))return;
  const w=region?60:width,h=region?40:height;
  $('paper-preview-image').innerHTML='<svg viewBox="0 0 '+w+' '+h+'">'+P.paint(style,0,0,w,h)+'</svg>';
 }
 // Measure the actual vector shape in a live SVG, including curved arcs,
 // arrowheads and the visible extents of rotated images. Never resize ink.
 function fits(objects,width,height){
  const root=document.createElementNS('http://www.w3.org/2000/svg','svg');
  root.style.cssText='position:fixed;left:-2000px;visibility:hidden';document.body.append(root);
  try{
   for(const s of objects){
    if(s.tool==='image'){
     const b=QuantumInkImageGeometry.imageBounds(s);if(b.u>width||b.v>height)return false;continue;
    }
    if(s.points.some(([x,y])=>x>width||y>height))return false;
    root.innerHTML=QuantumInk.publishStroke(s);
    const el=root.firstElementChild,b=el.getBBox(),padding=Number(el.getAttribute('stroke-width'))/2;
    if(b.x+b.width+padding>width||b.y+b.height+padding>height)return false;
   }
   return true;
  }finally{root.remove()}
 }
 function checkTransfer(objects,index){
  const {width,height}=P.dimensions(desc(book().model.pages[index]));
  if(!fits(objects,width,height))throw Error('Объекты не помещаются на листе '+(index+1)+'. Выберите больший формат или переместите объекты.');
 }
 function apply(){
  const scope=$('paper-scope').value,b=book(),style=readStyle();
  const next={...b.model,printPaper:$('paper-print').checked},spec=P.validate({version:1,...format(),style,regions:[]});
  if(scope==='region'){
   pending={style,printPaper:next.printPaper};focus=null;dialog.close();mode(true);return;
  }
  if(scope==='default')next.newSheet=spec;
  else{
   const chosen=new Set([...$('paper-pages').querySelectorAll('input:checked')].map(e=>Number(e.value)));
   if(scope==='selected'&&!chosen.size)throw Error('Выберите хотя бы один лист');
   next.pages=b.model.pages.map((p,i)=>{
    if(scope==='selected'?!chosen.has(i):scope!=='all'&&i!==activeIndex())return p;
    const d=desc(p);
    if(scope==='edit')return P.apply(p,{...d,regions:d.regions.map(r=>r.id===focus?{...r,style}:r)});
    const change=scope==='current'||$('paper-same').checked;
    const target={...d,...(change?format():{}),style},old=P.dimensions(d),dim=P.dimensions(target);
    if((dim.width<old.width||dim.height<old.height)&&
     (!fits(p.strokes,dim.width<old.width?dim.width:Infinity,dim.height<old.height?dim.height:Infinity)||
      d.regions.some(r=>r.x+r.width>dim.width+1e-6||r.y+r.height>dim.height+1e-6)))
     throw Error('Лист '+(i+1)+' станет слишком мал. Сначала переместите объекты или выберите больший формат. Изменения не применены.');
    return P.apply(p,target);
   });
  }
  b.commit(QuantumInk.validateModel(next,host.paper));dialog.close();pending=null;
  run(async()=>{const index=activeIndex();await redraw();navigate(index)});
 }

 function mode(on){
  editing=on;
  if(!on){focus=null;pending=null;cancel()}
  $('paper-mode').setAttribute('aria-pressed',String(on));
  $('paper-strip').hidden=!on;$('workspace').classList.toggle('editing-paper',on);
  for(const id of ['ink-insert','paper-guide'])$(id).disabled=on;
  for(const binding of getBindings())binding?.clearSelection();
  history();decorate();
 }
 function svgFor(i){return getSession().doc.querySelector('[data-ink-page="'+i+'"] .ink-layer')}
 function update(i){
  if(!$('paper-strip'))return;
  $('region-undo').disabled=!book().past.length;$('region-redo').disabled=!book().future.length;
  const r=selected();
  for(const id of ['region-style','region-copy','region-delete'])$(id).disabled=!r;
  $('region-hint').textContent=pending?'Протяни рамку по листу · Esc для отмены':r?+r.width.toFixed(1)+' × '+ +r.height.toFixed(1)+' мм':'Выбери область или создай новую';
  if(editing&&!gesture&&(paintPage!==svgFor(i)||paintPage&&!paintPage.querySelector('.paper-handles')))decorate();
 }
 function decorate(preview){
  const doc=getSession().doc;
  doc.body.classList.toggle('paper-active',editing);
  for(const n of doc.querySelectorAll('.paper-handles'))n.remove();
  paintPage=svgFor(activeIndex());if(!editing||!paintPage)return;
  const el=paintPage,key=el.getScreenCTM()?.a||3,px=1/key;
  const layer=doc.createElementNS(el.namespaceURI,'g');layer.setAttribute('class','paper-handles');
  el.append(layer);
  const items=current().regions.map(r=>preview?.id===r.id?preview:r);
  if(preview&&pending)items.push(preview);
  for(const r of items){
   const {x,y,width:w,height:h}=r,active=r.id===focus;
   const box=doc.createElementNS(el.namespaceURI,'rect');
   for(const [name,value] of Object.entries({x,y,width:w,height:h,fill:active?'#12806112':'transparent',stroke:active?'#067759':'#658894','stroke-width':px*(active?2:1),'stroke-dasharray':5*px+' '+3*px,'data-region':r.id,cursor:'move'}))box.setAttribute(name,value);
   layer.append(box);
  }
  const r=items.find(r=>r.id===focus);
  if(r)for(const [corner,a,b] of [['nw',0,0],['ne',1,0],['se',1,1],['sw',0,1]]){
   const node=doc.createElementNS(el.namespaceURI,'circle');
   for(const [name,v] of Object.entries({cx:r.x+a*r.width,cy:r.y+b*r.height,r:px*5,fill:'white',stroke:'#067759','stroke-width':px*2,'data-corner':corner,cursor:corner==='nw'||corner==='se'?'nwse-resize':'nesw-resize'}))node.setAttribute(name,v);
   layer.append(node);
  }
 }
 function paint(d){
  const svg=svgFor(activeIndex());if(!svg)return;
  const bg=svg.querySelector('.ink-paper');if(bg)bg.outerHTML=P.markup(d);
 }
 function replace(regions){
  const b=book(),d={...current(),regions},id=page().id;
  const next={...b.model,pages:b.model.pages.map(p=>p.id===id?P.apply(p,d):p)};
  if(pending)next.printPaper=pending.printPaper;
  b.commit(next);pending=null;paint(d);decorate();history();
 }
 function duplicate(){
  const r=selected();if(!r)return;
  const {width,height}=P.dimensions(current());
  focus=crypto.randomUUID();
  replace([...current().regions,{...r,id:focus,x:clamp(r.x+(r.x+r.width+5<=width?5:-5),0,width-r.width),y:clamp(r.y+(r.y+r.height+5<=height?5:-5),0,height-r.height)}]);
 }
 function remove(){
  if(!selected())return;
  const rest=current().regions.filter(r=>r.id!==focus);focus=null;replace(rest);
 }
 function cancel(){
  if(!gesture)return;
  const {svg,id}=gesture;gesture=null;
  if(svg.hasPointerCapture(id))svg.releasePointerCapture(id);
  paint(current());decorate();
 }
 function command(name){
  if(!editing)return false;
  cancel();
  if(name==='delete')remove();
  if(name==='escape')mode(false);
  if(name==='undo'||name==='redo'){pending=null;focus=null;return false}
  return true;
 }
 function intercept(e){
  if(!editing)return false;
  if(e.key==='Escape'||e.key==='Delete'||e.key==='Backspace'){
   e.preventDefault();command(e.key==='Escape'?'escape':'delete');return true;
  }
  if(e.ctrlKey||e.metaKey)return !['KeyS','KeyP','KeyZ','KeyY'].includes(e.code);
  return true;
 }
 function bind(doc){
  const style=doc.createElement('style');
  style.textContent='.paper-active .ink-layer{cursor:crosshair}.paper-active .ink-layer>*:not(.paper-handles){pointer-events:none}.paper-active .ink-layer .ink-selection{display:none}.paper-active .paper-handles{pointer-events:all}';
  doc.head.append(style);
  function point(e,svg){
   const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
   const {width,height}=svg.viewBox.baseVal;
   return {x:clamp(p.x,0,width),y:clamp(p.y,0,height)};
  }
  doc.addEventListener('pointerdown',e=>{
   if(!editing)return;
   const svg=e.target.closest('.ink-layer');if(!svg)return;
   e.stopImmediatePropagation();e.preventDefault();
   if(gesture||!e.isPrimary||e.button!==0)return;
   const index=Number(svg.closest('[data-ink-page]').dataset.inkPage);
   if(index!==activeIndex())ui.selectPage(index);
   svg.setAttribute('tabindex','-1');svg.focus({preventScroll:true});
   const start=point(e,svg),corner=e.target.dataset.corner;
   focus=pending?crypto.randomUUID():corner?focus:e.target.dataset.region||null;
   const r=selected();
   if(pending||r){
    gesture={id:e.pointerId,svg,start,corner,r,original:current(),index};
    svg.setPointerCapture(e.pointerId);
   }
   decorate();update(index);
  },true);
  function move(e){
   const g=gesture;if(!g||e.pointerId!==g.id)return;
   e.stopImmediatePropagation();
   if(activeIndex()!==g.index){cancel();return}
   const {start,r,svg,corner}=g,{x,y}=point(e,svg),{width:w,height:h}=svg.viewBox.baseVal;
   let next;
   if(pending){
    next={id:focus,x:Math.min(start.x,x),y:Math.min(start.y,y),width:Math.abs(start.x-x),height:Math.abs(start.y-y),style:pending.style};
   }else if(corner){
    const l=corner.endsWith('w')?Math.min(x,r.x+r.width-1):r.x,t=corner.startsWith('n')?Math.min(y,r.y+r.height-1):r.y;
    const u=corner.endsWith('e')?Math.max(r.x+1,x):r.x+r.width,v=corner.startsWith('s')?Math.max(r.y+1,y):r.y+r.height;
    next={...r,x:l,y:t,width:u-l,height:v-t};
   }else next={...r,x:clamp(r.x+x-start.x,0,w-r.width),y:clamp(r.y+y-start.y,0,h-r.height)};
   g.next=next;
   const regions=pending?[...g.original.regions,next]:g.original.regions.map(item=>item.id===focus?next:item);
   g.regions=regions;
   paint({...g.original,regions});decorate(next);
  }
  doc.addEventListener('pointermove',move,true);
  doc.addEventListener('pointerup',e=>{
   if(!gesture||gesture.id!==e.pointerId)return;
   move(e);const g=gesture;if(!g)return;
   gesture=null;
   if(!g.next||g.next.width<1||g.next.height<1||
    g.r&&['x','y','width','height'].every(k=>Math.abs(g.r[k]-g.next[k])<.001)){
    paint(current());decorate();return;
   }
   replace(g.regions);
  },true);
  for(const name of ['pointercancel','lostpointercapture'])doc.addEventListener(name,e=>{if(gesture?.id===e.pointerId)cancel()},true);
  doc.defaultView.addEventListener('blur',cancel);
 }
 return {init,bind,update,command,intercept,checkTransfer,get editing(){return editing},get busy(){return !!gesture}};
}
