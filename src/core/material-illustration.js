// Coordinates are normalized for the crop and original image pixels for Photo objects.
const illustrationFullCrop=()=>({x:0,y:0,w:1,h:1});
function illustrationValidate(edit){
 if(!edit||edit.version!==1)throw Error('Неизвестная версия редактируемой иллюстрации');
 materialRasterParts(edit.original);
 const c=edit.crop;
 if(!c||!['x','y','w','h'].every(k=>Number.isFinite(c[k]))||c.x<0||c.y<0||c.w<.0499999||c.h<.0499999||c.x+c.w>1.000001||c.y+c.h>1.000001)throw Error('Повреждены границы обрезки');
 if(!Array.isArray(edit.layers)||edit.layers.length)throw Error('Неизвестные слои иллюстрации');
}
function illustrationPixels(image,c){
 const w=image.naturalWidth,h=image.naturalHeight;
 const left=Math.min(w-1,Math.round(c.x*w)),top=Math.min(h-1,Math.round(c.y*h));
 return {left,top,width:Math.max(1,Math.round((c.x+c.w)*w)-left),height:Math.max(1,Math.round((c.y+c.h)*h)-top)};
}
function illustrationCanvas(image,model,crop=model.crop){
 const r=illustrationPixels(image,crop);
 const canvas=document.createElement('canvas');canvas.width=r.width;canvas.height=r.height;
 const ctx=canvas.getContext('2d');ctx.translate(-r.left,-r.top);ctx.drawImage(image,0,0);
 return canvas;
}
async function materialEditImage(entry){
 if(document.querySelector('.ms-illustration'))return;
 materialCloseMenu();
 const initial=entry.illustration||{version:1,original:entry.data,crop:illustrationFullCrop(),layers:[]};
 const model=structuredClone(initial),image=new Image();
 image.src=model.original;
 const dialog=document.createElement('dialog');dialog.className='ms-illustration';dialog.setAttribute('aria-label','Редактор иллюстрации');
 dialog.innerHTML='<header><strong>Редактор иллюстрации</strong><button data-ie="zoom-out" title="Уменьшить">−</button><output data-ie="zoom"></output><button data-ie="zoom-in" title="Увеличить">+</button><button data-ie="cancel">Отмена</button><button data-ie="apply">Применить</button></header>'+
 '<div class="ie-work"><aside class="ie-tools"><button data-ie="crop">Обрезка</button><button data-ie="preview">Предпросмотр</button></aside>'+
 '<div class="ie-stage"><div class="ie-surface"><canvas></canvas><div class="ie-crop"></div></div></div>'+
 '<aside class="ie-properties"><strong>Обрезка</strong><label>Пропорции<select data-ie="ratio"><option value="0">Свободные</option><option value="1">1:1</option><option value="1.3333333333333333">4:3</option><option value="1.7777777777777777">16:9</option><option value="0.5625">9:16</option></select></label><button data-ie="reset">Сбросить обрезку</button><output data-ie="size"></output></aside></div><output class="ie-status" role="status"></output>';
 document.body.append(dialog);dialog.showModal();
 const el=k=>dialog.querySelector('[data-ie="'+k+'"]');
 const stage=dialog.querySelector('.ie-stage'),surface=dialog.querySelector('.ie-surface'),frame=dialog.querySelector('.ie-crop'),statusLine=dialog.querySelector('.ie-status');
 let preview=false,scale=1,ratio=0,drag=null,loaded=false;
 const viewport=materialRoot()?.querySelector('.ms-editor');
 const scroll=viewport?.scrollTop;
 function close(){
  dialog.close();dialog.remove();observer.disconnect();
  if(viewport?.isConnected&&scroll!==undefined)viewport.scrollTop=scroll;
 }
 function geometry(){
  if(!loaded)return;
  const r=illustrationPixels(image,preview?model.crop:illustrationFullCrop());
  const fit=Math.min((stage.clientWidth-36)/r.width,(stage.clientHeight-36)/r.height,1);
  const zoom=Math.max(.01,fit)*scale;
  surface.style.width=Math.max(1,r.width*zoom)+'px';surface.style.height=Math.max(1,r.height*zoom)+'px';
  el('zoom').textContent=Math.round(zoom*100)+'%';
  frame.hidden=preview;
  const c=model.crop;Object.assign(frame.style,{left:c.x*100+'%',top:c.y*100+'%',width:c.w*100+'%',height:c.h*100+'%'});
  const size=illustrationPixels(image,c);el('size').textContent=size.width+' × '+size.height+' px';
 }
 function paint(){
  const canvas=illustrationCanvas(image,model,preview?model.crop:illustrationFullCrop());surface.querySelector('canvas').replaceWith(canvas);
  el('crop').setAttribute('aria-pressed',String(!preview));el('preview').setAttribute('aria-pressed',String(preview));geometry();
 }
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
 surface.onpointerup=()=>{drag=null;};
 surface.onpointercancel=()=>{if(drag){model.crop=drag.crop;drag=null;geometry();}};
 el('ratio').onchange=()=>{
  const next=Number(el('ratio').value)*image.naturalHeight/image.naturalWidth;
  try{model.crop=fitPhotoCrop(model.crop,next);ratio=next;preview=false;paint();}catch(e){el('ratio').value='0';ratio=0;statusLine.textContent=e.message;}
 };
 el('reset').onclick=()=>{model.crop=illustrationFullCrop();ratio=0;el('ratio').value='0';paint();};
 el('preview').onclick=()=>{preview=true;paint();};el('crop').onclick=()=>{preview=false;paint();};
 el('zoom-in').onclick=()=>{scale=Math.min(8,scale*1.25);geometry();};el('zoom-out').onclick=()=>{scale=Math.max(.25,scale/1.25);geometry();};
 el('cancel').onclick=close;dialog.oncancel=e=>{e.preventDefault();close();};
 dialog.onkeydown=e=>e.stopPropagation();
 el('apply').onclick=()=>{
  try{
   if(JSON.stringify(model)===JSON.stringify(initial)){close();return;}
   if(materialObjectLocation(entry.id)?.item!==entry)throw Error('Исходный документ изменился');
   const cropped=JSON.stringify(model.crop)!==JSON.stringify(illustrationFullCrop());
   const next={...entry,data:cropped?illustrationCanvas(image,model).toDataURL('image/png'):model.original};
   if(cropped)next.illustration=structuredClone(model);else delete next.illustration;
   const candidate=materialSnapshot(materialSession.doc);
   for(const b of candidate.blocks)b.items=b.items.map(i=>i.id===next.id?next:i);
   materialValidate(candidate);
   const loc=materialObjectLocation(entry.id);loc.block.items[loc.index]=next;materialChanged();close();materialDraw();const nextViewport=materialRoot()?.querySelector('.ms-editor');if(nextViewport)nextViewport.scrollTop=scroll||0;
  }catch(e){statusLine.textContent=e.message;}
 };
 try{
  await image.decode();if(!dialog.isConnected)return;
  if(image.naturalWidth*image.naturalHeight>32000000||Math.max(image.naturalWidth,image.naturalHeight)>16384)throw Error('Для редактирования поддерживаются изображения до 32 Мп и 16 384 px по стороне');
  loaded=true;paint();
 }catch(e){statusLine.textContent=e.message;for(const button of dialog.querySelectorAll('button,select'))if(button!==el('cancel'))button.disabled=true;}
}
