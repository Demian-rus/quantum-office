// Coordinates are normalized for the crop and original image pixels for Photo objects.
const illustrationFullCrop=()=>({x:0,y:0,w:1,h:1});
function illustrationValidate(edit){
 if(!edit||edit.version!==1)throw Error('Неизвестная версия редактируемой иллюстрации');
 materialRasterParts(edit.original);
 const c=edit.crop;
 if(!c||!['x','y','w','h'].every(k=>Number.isFinite(c[k]))||c.x<0||c.y<0||c.w<.0499999||c.h<.0499999||c.x+c.w>1.000001||c.y+c.h>1.000001)throw Error('Повреждены границы обрезки');
 illustrationCheckLayers(edit.layers);
}
function illustrationPixels(image,c){
 const w=image.naturalWidth,h=image.naturalHeight;
 const left=Math.min(w-1,Math.round(c.x*w)),top=Math.min(h-1,Math.round(c.y*h));
 return {left,top,width:Math.max(1,Math.round((c.x+c.w)*w)-left),height:Math.max(1,Math.round((c.y+c.h)*h)-top)};
}
function illustrationCanvas(image,model,crop=model.crop,canvas=document.createElement('canvas')){
 const r=illustrationPixels(image,crop);
 if(canvas.width!==r.width)canvas.width=r.width;if(canvas.height!==r.height)canvas.height=r.height;
 const ctx=canvas.getContext('2d');ctx.resetTransform();ctx.clearRect(0,0,r.width,r.height);ctx.translate(-r.left,-r.top);ctx.drawImage(image,0,0);
 for(const o of model.layers)illustrationLayerPaint(ctx,o);
 return canvas;
}
async function illustrationExport(kind,image,entry,model){
 const name=safeFile(entry.caption||'Иллюстрация');
 if(kind==='original'){
  const {mime,offset}=materialRasterParts(model.original),bytes=Uint8Array.from(atob(model.original.slice(offset)),s=>s.charCodeAt(0));
  await download(name+'-оригинал.'+mime.split('/')[1],bytes,mime);return;
 }
 const canvas=illustrationCanvas(image,model);
 if(kind==='project'){
  const doc=materialNew('mini');doc.title=(entry.caption||'Иллюстрация').slice(0,240);
  doc.blocks[0].items=[materialCopyItem({...materialDetach(entry),data:canvas.toDataURL('image/png'),illustration:model})];
  materialValidate(doc);await download(name+'.qmaterial',JSON.stringify(doc),'application/json');return;
 }
 if(kind==='jpeg'){const ctx=canvas.getContext('2d');ctx.save();ctx.resetTransform();ctx.globalCompositeOperation='destination-over';ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.restore();}
 const mime=kind==='jpeg'?'image/jpeg':'image/png';
 const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Не удалось создать изображение')),mime,.95));
 if(kind==='clipboard'){await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);return;}
 await download(name+'-обработано.'+(kind==='jpeg'?'jpg':'png'),blob,mime);
}
async function materialEditImage(entry,applyExternal=null){
 if(document.querySelector('.ms-illustration'))return;
 if(!applyExternal)materialCloseMenu();
 const initial=entry.illustration||{version:1,original:entry.data,crop:illustrationFullCrop(),layers:[]};
 const model=structuredClone(initial),image=new Image();
 image.src=model.original;
 const dialog=document.createElement('dialog');dialog.className='ms-illustration';dialog.setAttribute('aria-label','Редактор иллюстрации');
 dialog.innerHTML='<header><strong>Редактор иллюстрации</strong><button data-qo-command="command" data-ie="tools" title="Показать или свернуть инструменты" aria-expanded="true">Инструменты</button><button data-qo-command="command" data-ie="properties" title="Показать или свернуть свойства и слои" aria-expanded="true">Свойства</button><div class="ie-header-group" data-qo-command-group="toolbar" role="group" aria-label="История правок"><button data-qo-command="tool" data-ie="undo" aria-label="Отменить" title="Отменить (Ctrl+Z)">'+qoWorkIcon('undo',16)+'</button><button data-qo-command="tool" data-ie="redo" aria-label="Повторить" title="Повторить (Ctrl+Y)">'+qoWorkIcon('redo',16)+'</button></div><div class="ie-header-group" data-qo-command-group="toolbar" role="group" aria-label="Масштаб"><button data-qo-command="tool" data-ie="zoom-out" aria-label="Уменьшить" title="Уменьшить">'+qoWorkIcon('zoom-out',16)+'</button><output data-ie="zoom"></output><button data-qo-command="tool" data-ie="zoom-in" aria-label="Увеличить" title="Увеличить">'+qoWorkIcon('zoom-in',16)+'</button></div><details class="ie-export"><summary data-qo-command="command">Экспорт</summary><div><small>QMATERIAL содержит оригинал со скрытыми областями. Для публикации скачайте обработанный PNG или JPEG.</small><button data-qo-command="command" data-save="png">Скачать PNG</button><button data-qo-command="command" data-save="jpeg">Скачать JPEG</button><button data-qo-command="command" data-save="clipboard">Копировать PNG</button><button data-qo-command="command" data-save="original">Скачать оригинал</button><button data-qo-command="command" data-save="project">Редактируемый QMATERIAL с оригиналом</button></div></details><button data-qo-command="command" data-ie="cancel">Отмена</button><button data-qo-command="primary" data-ie="apply">Применить</button></header>'+
 '<div class="ie-work"><aside class="ie-tools"><button data-qo-command="mode" data-ie="crop" title="Обрезка" aria-label="Обрезка">'+qoWorkIcon('crop')+'<span>Обрезка</span></button><button data-qo-command="mode" data-ie="preview" title="Предпросмотр" aria-label="Предпросмотр">'+qoWorkIcon('eye')+'<span>Предпросмотр</span></button></aside>'+
 '<div class="ie-stage"><div class="ie-surface"><canvas></canvas><div class="ie-crop"></div></div></div>'+
 '<aside class="ie-properties"><strong>Обрезка</strong><label>Пропорции<select data-ie="ratio"><option value="0">Свободные</option><option value="1">1:1</option><option value="1.3333333333333333">4:3</option><option value="1.7777777777777777">16:9</option><option value="0.5625">9:16</option></select></label><button data-qo-command="command" data-ie="reset">Сбросить обрезку</button><output data-ie="size"></output></aside></div><output class="ie-status" role="status"></output>';
 if(applyExternal){dialog.querySelector('[data-save=project]').remove();dialog.querySelector('.ie-export small').textContent='Файл задания содержит оригинал, включая скрытые области. Для публикации используйте обработанный PNG или JPEG.';}
 document.body.append(dialog);dialog.showModal();
 const el=k=>dialog.querySelector('[data-ie="'+k+'"]');
 const stage=dialog.querySelector('.ie-stage'),surface=dialog.querySelector('.ie-surface'),frame=dialog.querySelector('.ie-crop'),statusLine=dialog.querySelector('.ie-status');
 let mode='crop',annotations,preview=false,scale=1,ratio=0,drag=null,loaded=false;
 const viewport=materialRoot()?.querySelector('.ms-scroll');
 const scroll=viewport?.scrollTop;
 function close(){
  dialog.close();dialog.remove();observer.disconnect();
  if(viewport?.isConnected&&scroll!==undefined)viewport.scrollTop=scroll;
 }
 function geometry(){
  if(!loaded)return;
  const r=illustrationPixels(image,preview?model.crop:illustrationFullCrop());
  const fit=Math.min((stage.clientWidth-20)/r.width,(stage.clientHeight-20)/r.height,1);
  const zoom=Math.max(.01,fit)*scale;
  surface.style.width=Math.max(1,r.width*zoom)+'px';surface.style.height=Math.max(1,r.height*zoom)+'px';
  el('zoom').textContent=Math.round(zoom*100)+'%';
  frame.hidden=preview;annotations?.frame();
  const c=model.crop;Object.assign(frame.style,{left:c.x*100+'%',top:c.y*100+'%',width:c.w*100+'%',height:c.h*100+'%'});
  const size=illustrationPixels(image,c);el('size').textContent=size.width+' × '+size.height+' px';
 }
 function paint(){
  illustrationCanvas(image,model,preview?model.crop:illustrationFullCrop(),surface.querySelector('canvas'));
  el('crop').setAttribute('aria-pressed',String(!preview));el('preview').setAttribute('aria-pressed',String(mode==='preview'));geometry();
 }
 function state(){return JSON.stringify({crop:model.crop,layers:model.layers});}
 const history=[state()];let cursor=0;
 function historyButtons(){el('undo').disabled=cursor===0;el('redo').disabled=cursor===history.length-1;}
 function saveHistory(){const value=state();if(value===history[cursor])return;history.splice(cursor+1);history.push(value);if(history.length>40)history.shift();cursor=history.length-1;historyButtons();}
 function restore(step){if(!history[cursor+step])return;Object.assign(model,JSON.parse(history[cursor+=step]));ratio=0;el('ratio').value='0';historyButtons();paint();annotations.refresh();}
 function setMode(next){mode=next;preview=next!=='crop';surface.style.cursor=next==='crop'?'move':'default';
  dialog.dataset.mode=next;
  for(const b of dialog.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed','false');
  if(loaded)paint();
  annotations?.refresh();
 }
 el('undo').onclick=()=>restore(-1);el('redo').onclick=()=>restore(1);historyButtons();
 annotations=illustrationAnnotations({dialog,surface,stage,image,model,paint,setMode,isEditing:()=>mode==='edit',saveHistory});
 dialog.dataset.mode='crop';
 const observer=new ResizeObserver(geometry);observer.observe(stage);
 for(const side of ['nw','n','ne','e','se','s','sw','w']){
  const h=document.createElement('span');h.dataset.handle=side;frame.append(h);
 }
 function point(e){const r=surface.getBoundingClientRect();return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];}
 surface.onpointerdown=e=>{
  if(preview||!loaded||e.button!==0)return;
  drag={id:e.pointerId,start:point(e),crop:{...model.crop},handle:e.target.dataset.handle};
  surface.setPointerCapture(e.pointerId);e.preventDefault();
 };
 surface.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const p=point(e);model.crop=drag.handle?resizePhotoCrop(drag.crop,drag.handle,p,ratio):movePhotoCrop(drag.crop,p[0]-drag.start[0],p[1]-drag.start[1]);geometry();
 };
 surface.onpointerup=()=>{if(drag){drag=null;saveHistory();}};
 const cancelCrop=()=>{if(drag){model.crop=drag.crop;drag=null;geometry();}};
 surface.onpointercancel=cancelCrop;surface.addEventListener('lostpointercapture',cancelCrop);
 const cancelCropOnBlur=()=>cancelCrop();window.addEventListener('blur',cancelCropOnBlur);
 dialog.addEventListener('close',()=>window.removeEventListener('blur',cancelCropOnBlur),{once:true});
 el('ratio').onchange=()=>{
  const next=Number(el('ratio').value)*image.naturalHeight/image.naturalWidth;
  try{model.crop=fitPhotoCrop(model.crop,next);ratio=next;setMode('crop');saveHistory();}catch(e){el('ratio').value='0';ratio=0;statusLine.textContent=e.message;}
 };
 el('reset').onclick=()=>{model.crop=illustrationFullCrop();ratio=0;el('ratio').value='0';saveHistory();paint();};
 el('preview').onclick=()=>setMode('preview');el('crop').onclick=()=>setMode('crop');
 el('zoom-in').onclick=()=>{scale=Math.min(8,scale*1.25);geometry();};el('zoom-out').onclick=()=>{scale=Math.max(.25,scale/1.25);geometry();};
 for(const key of ['tools','properties']){
  el(key).onclick=()=>{const closed=dialog.classList.toggle('ie-hide-'+key);el(key).setAttribute('aria-expanded',String(!closed));};
 }
 const exportMenu=dialog.querySelector('.ie-export');
 dialog.addEventListener('pointerdown',e=>{if(!exportMenu.contains(e.target))exportMenu.open=false;});
 for(const button of exportMenu.querySelectorAll('[data-save]')){
  button.onclick=async()=>{
   if(!loaded)return;exportMenu.open=false;
   try{await illustrationExport(button.dataset.save,image,entry,model);if(button.dataset.save==='clipboard')statusLine.textContent='PNG скопирован';}
   catch(e){statusLine.textContent=e.message;}
  };
 }
 dialog.qwDirty=()=>JSON.stringify(model)!==JSON.stringify(initial);
 const leave=()=>{if(!dialog.qwDirty()||confirm('Отменить несохранённые изменения изображения?'))close();};
 el('cancel').onclick=leave;dialog.oncancel=e=>{e.preventDefault();leave();};
 dialog.onkeydown=e=>{
  e.stopPropagation();
  if((e.ctrlKey||e.metaKey)&&e.code==='KeyS'){e.preventDefault();e.target.blur();if(loaded)el('apply').click();return;}
  if(e.target.matches('input,textarea,select,[contenteditable]')&&e.key!=='Escape')return;
  const key=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey;
  if(ctrl&&key==='z')restore(e.shiftKey?1:-1);
  else if(ctrl&&key==='y')restore(1);
  else if(ctrl&&key==='d')annotations.objectAction('copy');
  else if(key==='delete')annotations.objectAction('delete');
  else if(key==='escape'){if(exportMenu.open)exportMenu.open=false;else if(annotations.cancel()){e.preventDefault();return;}else if(drag){model.crop=drag.crop;drag=null;geometry();}else if(annotations.current())annotations.clear();else leave();}
  else return;
  e.preventDefault();
 };
 el('apply').onclick=()=>{
  try{
   if(JSON.stringify(model)===JSON.stringify(initial)){close();return;}
   if(!applyExternal&&materialObjectLocation(entry.id)?.item!==entry)throw Error('Исходный документ изменился');
   const cropped=model.layers.length>0||JSON.stringify(model.crop)!==JSON.stringify(illustrationFullCrop());
   const next={...entry,data:cropped?illustrationCanvas(image,model).toDataURL('image/png'):model.original};
   if(cropped)next.illustration=structuredClone(model);else delete next.illustration;
   if(applyExternal){applyExternal(next);close();return;}
   const candidate=materialSnapshot(materialSession.doc);
   for(const b of candidate.blocks)b.items=b.items.map(i=>i.id===next.id?next:i);
   materialValidate(candidate);
   const loc=materialObjectLocation(entry.id);loc.block.items[loc.index]=next;materialChanged();close();materialDraw();
  }catch(e){statusLine.textContent=e.message;}
 };
 try{
  await image.decode();if(!dialog.isConnected)return;
  if(image.naturalWidth*image.naturalHeight>32000000||Math.max(image.naturalWidth,image.naturalHeight)>16384)throw Error('Для редактирования поддерживаются изображения до 32 Мп и 16 384 px по стороне');
  loaded=true;paint();annotations.refresh();
 }catch(e){statusLine.textContent=e.message;for(const button of dialog.querySelectorAll('button,select'))if(button!==el('cancel'))button.disabled=true;}
}
