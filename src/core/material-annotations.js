const illustrationTools={
 select:'Выделение',hand:'Перемещение вида',brush:'Карандаш',line:'Линия',arrow:'Стрелка',both:'Двусторонняя стрелка',
 rect:'Прямоугольник',ellipse:'Эллипс',text:'Подпись',marker:'Маркер',number:'Номер',blur:'Размытие',pixel:'Пикселизация',cover:'Закрашивание'
};
const illustrationToolIcons={select:'mouse-pointer',hand:'hand',brush:'brush',line:'line',arrow:'annotation-arrow',both:'dimension-arrow',rect:'square',ellipse:'ellipse',text:'type',marker:'highlighter',number:'annotation-number',blur:'soft-focus',pixel:'pixelate',cover:'opaque-cover'};
const illustrationPhotoTool={arrow:'line',both:'line',marker:'brush',number:'ellipse',blur:'rect',pixel:'rect',cover:'rect'};
function illustrationCheckLayers(layers){
 if(!Array.isArray(layers)||layers.length>256)throw Error('Допускается до 256 слоёв');
 const ids=new Set();let points=0;
 for(const o of layers){
  if(!o||!Object.hasOwn(illustrationTools,o.effect||o.tool)||['select','hand'].includes(o.effect||o.tool)||
   (illustrationPhotoTool[o.effect]||o.effect||o.tool)!==o.tool||!['line','brush','rect','ellipse','text'].includes(o.tool)||
   typeof o.id!=='string'||!/^[\w-]{1,100}$/.test(o.id)||ids.has(o.id)||!Array.isArray(o.points)||!o.points.length||
   (o.tool!=='brush'&&o.points.length!==(o.tool==='text'?1:2))||o.points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(n=>Number.isFinite(n)&&Math.abs(n)<=100000))||
   !Number.isFinite(o.size)||o.size<1||o.size>500||!Number.isFinite(o.opacity)||o.opacity<0||o.opacity>1||
   !/^#[0-9a-f]{6}$/i.test(o.color)||o.fillColor!==undefined&&!/^#[0-9a-f]{6}$/i.test(o.fillColor)||
   o.rotation!==undefined&&(!Number.isFinite(o.rotation)||Math.abs(o.rotation)>360)||
   ['bold','italic','hidden','locked'].some(k=>o[k]!==undefined&&typeof o[k]!=='boolean')||
   o.tool==='text'&&(typeof o.text!=='string'||o.text.length>2000)||
   o.effect==='number'&&(!Number.isInteger(o.number)||o.number<1||o.number>999))throw Error('Повреждён слой иллюстрации');
  ids.add(o.id);points+=o.points.length;
 }
 if(points>60000)throw Error('Слишком много точек в иллюстрации');
}
function illustrationLayerBounds(o){return qoPhotoBounds(o);}
function illustrationRedact(ctx,o){
 const bounds=qoPhotoBounds(o),t=ctx.getTransform(),canvas=ctx.canvas;
 const x=Math.max(0,Math.floor(bounds.x+t.e)),y=Math.max(0,Math.floor(bounds.y+t.f));
 const w=Math.min(canvas.width,Math.ceil(bounds.x+bounds.w+t.e))-x,h=Math.min(canvas.height,Math.ceil(bounds.y+bounds.h+t.f))-y;
 if(w<=0||h<=0)return;
 ctx.save();ctx.resetTransform();ctx.globalAlpha=1;ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
 if(o.effect==='cover'){ctx.fillStyle=o.color;ctx.fillRect(x,y,w,h);}
 else{
  const sample=document.createElement('canvas'),blur=o.effect==='blur';
  const block=Math.max(blur?2:4,o.size);
  sample.width=Math.max(1,Math.ceil(w/block));sample.height=Math.max(1,Math.ceil(h/block));
  const sampleCtx=sample.getContext('2d');sampleCtx.imageSmoothingQuality='high';
  sampleCtx.drawImage(canvas,x,y,w,h,0,0,sample.width,sample.height);
  // Replace rather than composite: soft edges and transparent pixels must not reveal the original.
  ctx.clearRect(x,y,w,h);ctx.imageSmoothingEnabled=blur;
  ctx.drawImage(sample,0,0,sample.width,sample.height,x,y,w,h);
 }
 ctx.restore();
}
function illustrationPrivate(o){return ['blur','pixel','cover'].includes(o?.effect);}
function illustrationLayerPaint(ctx,o){
 if(o.hidden)return;
 if(illustrationPrivate(o)){illustrationRedact(ctx,o);return;}
 const b=illustrationLayerBounds(o);ctx.save();
 if(o.rotation){ctx.translate(b.x+b.w/2,b.y+b.h/2);ctx.rotate(o.rotation*Math.PI/180);ctx.translate(-b.x-b.w/2,-b.y-b.h/2);}
 const stroke={...o,rotation:0};
 if(o.fillColor||o.effect==='number')qoPhotoDrawObject(ctx,{...stroke,color:o.fillColor||o.color,fill:true});
 qoPhotoDrawObject(ctx,stroke);
 if(o.effect==='arrow'||o.effect==='both'){
  const head=(tip,start)=>{
   const dx=tip[0]-start[0],dy=tip[1]-start[1],len=Math.hypot(dx,dy);if(len<1)return;
   const h=Math.min(len*(o.effect==='both'?.42:.8),Math.max(9,3*o.size)),half=h*.42;
   const x=tip[0]-h*dx/len,y=tip[1]-h*dy/len;
   ctx.beginPath();ctx.moveTo(...tip);ctx.lineTo(x-half*dy/len,y+half*dx/len);ctx.lineTo(x+half*dy/len,y-half*dx/len);ctx.closePath();ctx.fill();
  };
  ctx.fillStyle=o.color;ctx.globalAlpha=o.opacity;head(o.points[1],o.points[0]);if(o.effect==='both')head(o.points[0],o.points[1]);
 }else if(o.effect==='number'){
  ctx.font='bold '+Math.max(8,Math.min(b.w,b.h)*.6)+'px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='white';ctx.globalAlpha=o.opacity;ctx.fillText(String(o.number),b.x+b.w/2,b.y+b.h/2);
 }
 ctx.restore();
}
function illustrationAnnotations({dialog,surface,stage,image,model,paint,setMode,isEditing,saveHistory}){
 const toolbar=dialog.querySelector('.ie-tools'),props=dialog.querySelector('.ie-properties');
 const fields=document.createElement('div');fields.className='ie-fields';props.append(fields);
 const selection=document.createElement('div');selection.className='ie-selection';selection.hidden=true;
 selection.innerHTML='<span data-resize title="Изменить размер"></span><span data-endpoint="0" title="Начало линии"></span><span data-endpoint="1" title="Конец линии"></span>';surface.append(selection);
 const layers=document.createElement('details');layers.className='ie-layers';layers.open=true;
 layers.innerHTML='<summary>Слои</summary><div></div>';props.append(layers);
 let tool='select',selected=null,gesture=null;const toolStyles=Object.create(null);
 const current=()=>model.layers.find(o=>o.id===selected);
 function toolGroup(title){
  const section=document.createElement('details');section.className='ie-tool-group';section.open=true;
  const summary=document.createElement('summary');summary.textContent=title;summary.title=title;
  const content=document.createElement('div');content.className='ie-tool-group-items';section.append(summary,content);toolbar.append(section);return content;
 }
 const navigation=toolGroup('Навигация');navigation.append(toolbar.querySelector('[data-ie=crop]'),toolbar.querySelector('[data-ie=preview]'));
 const drawing=toolGroup('Рисование'),shapes=toolGroup('Фигуры'),labels=toolGroup('Подписи'),processing=toolGroup('Обработка');
 const groups={select:navigation,hand:navigation,brush:drawing,marker:drawing,line:drawing,arrow:drawing,both:drawing,
  rect:shapes,ellipse:shapes,text:labels,number:labels,blur:processing,pixel:processing,cover:processing};
 function setTool(k){
  tool=k;setMode('edit');surface.style.cursor=k==='hand'?'grab':k==='select'?'default':'crosshair';
  for(const b of toolbar.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',String(b.dataset.tool===k));
  refresh();
 }
 for(const [k,label] of Object.entries(illustrationTools)){
  const b=document.createElement('button');b.innerHTML=qoWorkIcon(illustrationToolIcons[k]);const caption=document.createElement('span');caption.textContent=label;b.append(caption);b.title=label;b.setAttribute('aria-label',label);b.setAttribute('aria-pressed',String(tool===k));b.dataset.tool=k;b.dataset.qoCommand='tool';b.onclick=()=>setTool(k);groups[k].append(b);
 }
 function frame(){
  const o=current();selection.hidden=!isEditing()||tool!=='select'||gesture?.op==='draw'||!o||o.hidden;
  if(selection.hidden)return;
  const b=illustrationLayerBounds(o),r=illustrationPixels(image,model.crop);
  const line=o.tool==='line';selection.querySelector('[data-resize]').hidden=line||!!o.locked;
  for(const handle of selection.querySelectorAll('[data-endpoint]')){
   handle.hidden=!line||!!o.locked;if(!line)continue;
   const p=o.points[Number(handle.dataset.endpoint)];handle.style.left=(p[0]-b.x)/b.w*100+'%';handle.style.top=(p[1]-b.y)/b.h*100+'%';
  }
  Object.assign(selection.style,{left:(b.x-r.left)/r.width*100+'%',top:(b.y-r.top)/r.height*100+'%',width:b.w/r.width*100+'%',height:b.h/r.height*100+'%',transform:'rotate('+(o.rotation||0)+'deg)'});
 }
 function change(fn){
  const before=JSON.stringify(model.layers);fn();
  if(before!==JSON.stringify(model.layers))saveHistory();paint();refresh();
 }
 function layerList(){
  const list=layers.lastElementChild;list.replaceChildren();
  for(const [i,o] of model.layers.entries()){
   const row=document.createElement('div');row.className='ie-layer';
   const choose=document.createElement('button');choose.textContent=(i+1)+'. '+(o.tool==='text'?o.text||'Подпись':illustrationTools[o.effect||o.tool]);
   choose.title=choose.textContent;choose.dataset.layerId=o.id;choose.dataset.qoCommand='mode';choose.setAttribute('aria-pressed',String(selected===o.id));
   choose.onclick=()=>{selected=o.id;setTool('select');};row.append(choose);
   for(const [key,label] of [['hidden',o.hidden?'Показать':'Скрыть'],['locked',o.locked?'Разблокировать':'Заблокировать']]){
    const b=document.createElement('button');b.dataset.layerToggle=key;b.dataset.qoCommand='tool';b.title=label;b.setAttribute('aria-label',label+' слой '+(i+1));b.innerHTML=qoWorkIcon(key==='hidden'?(o.hidden?'eye-off':'eye'):(o.locked?'lock':'unlock'));
    b.onclick=()=>change(()=>{o[key]=!o[key];});row.append(b);
   }
   list.prepend(row);
  }
  const base=document.createElement('small');base.textContent='Исходное изображение';list.append(base);
 }
 function refresh(){
  frame();layerList();fields.replaceChildren();
  const o=current();if(!isEditing()||!o)return;
  const title=document.createElement('strong');title.textContent=illustrationTools[o.effect||o.tool];fields.append(title);
  function field(k,label,type,value,min,max){
   const row=document.createElement('label');row.textContent=label;
   const input=document.createElement('input');input.type=type;input.dataset.layerProp=k;input.disabled=!!o.locked;
   if(type==='checkbox')input.checked=!!value;else input.value=value;
   if(min!==undefined){input.min=min;input.max=max;if(k==='opacity')input.step='.05';}
   if(type==='text')input.maxLength=2000;
   input.onchange=()=>{if(!input.checkValidity()||type==='number'&&!input.value){refresh();return;}
    change(()=>{o[k]=type==='number'?Number(input.value):type==='checkbox'?input.checked:input.value;});
    if(tool===(o.effect||o.tool)&&['color','size','opacity','fillColor','rotation','bold','italic','text'].includes(k)){
     const style=toolStyles[tool]||(toolStyles[tool]={});if(o[k]===undefined)delete style[k];else style[k]=o[k];
    }
   };
   row.append(input);fields.append(row);
  }
  const commands=document.createElement('div');commands.className='ie-layer-actions';
  for(const [k,label] of [['up','Выше'],['down','Ниже'],['copy','Копировать слой'],['delete','Удалить слой']]){
   const b=document.createElement('button');b.textContent=label;b.dataset.layerAction=k;b.onclick=()=>objectAction(k);
   b.disabled=!!o.locked||k==='up'&&model.layers.at(-1)===o||k==='down'&&model.layers[0]===o;commands.append(b);
  }
  fields.append(commands);
  if(illustrationPrivate(o)){
   if(o.effect==='cover')field('color','Цвет покрытия','color',o.color);
   else{
    field('size',o.effect==='blur'?'Сила размытия, px':'Размер пикселя, px','number',o.size,o.effect==='blur'?2:4,500);
    const note=document.createElement('small');note.textContent='Для скрытия текста и лиц используй «Закрашивание». Публикуй обработанный PNG или JPEG, не QMATERIAL с оригиналом.';fields.append(note);
   }
   return;
  }
  field('color','Цвет','color',o.color);field('size',o.tool==='text'?'Размер текста, px':'Толщина, px','number',o.size,1,500);
  field('opacity','Непрозрачность','number',o.opacity,0,1);
  if(['rect','ellipse'].includes(o.tool)&&o.effect!=='number'){
   field('fillColor','Цвет заливки','color',o.fillColor||'#ffffff');
   if(o.fillColor){const b=document.createElement('button');b.textContent='Убрать заливку';b.disabled=o.locked;b.onclick=()=>{change(()=>delete o.fillColor);if(tool===o.tool&&toolStyles[tool])delete toolStyles[tool].fillColor;};fields.append(b);}
  }
  if(o.tool==='text'){field('text','Текст','text',o.text);field('bold','Полужирный','checkbox',o.bold);field('italic','Курсив','checkbox',o.italic);}
  if(o.effect==='number')field('number','Число','number',o.number,1,999);
  field('rotation','Поворот, °','number',o.rotation||0,-360,360);
 }
 function pos(e){
  const b=surface.getBoundingClientRect(),r=illustrationPixels(image,model.crop);
  return [r.left+(e.clientX-b.left)*r.width/b.width,r.top+(e.clientY-b.top)*r.height/b.height];
 }
 function hit(p){
  return [...model.layers].reverse().find(o=>{
   if(o.hidden)return false;
   const b=illustrationLayerBounds(o),q=rotatePoint(p,[b.x+b.w/2,b.y+b.h/2],-(o.rotation||0));
   return q[0]>=b.x-4&&q[0]<=b.x+b.w+4&&q[1]>=b.y-4&&q[1]<=b.y+b.h+4;
  });
 }
 function create(p){
  const o={id:materialId(),tool:illustrationPhotoTool[tool]||tool,color:'#a73829',size:4,opacity:1,points:[p,[...p]]};
  if(o.tool!==tool)o.effect=tool;
  if(illustrationPrivate(o))Object.assign(o,{color:'#25313b',size:tool==='blur'?Math.min(500,Math.max(36,Math.round(Math.min(image.naturalWidth,image.naturalHeight)*.055))):12});
  if(tool==='marker')Object.assign(o,{color:'#f1b820',size:24,opacity:.4});
  if(tool==='text')Object.assign(o,{points:[p],text:'Подпись',size:26});
  if(tool==='number'){o.number=Math.min(999,1+Math.max(0,...model.layers.map(l=>l.number||0)));o.points[1]=[p[0]+34,p[1]+34];}
  Object.assign(o,toolStyles[tool]||{});
  return o;
 }
 function start(e){
  if(!isEditing()||e.button!==0)return;
  const p=pos(e);let o;
  if(tool==='hand'){gesture={op:'pan',left:stage.scrollLeft,top:stage.scrollTop,x:e.clientX,y:e.clientY};}
  else if(tool==='select'){
   o=e.target.matches('[data-resize],[data-endpoint]')?current():hit(p);selected=o?.id??null;
   if(o&&!o.locked)gesture={op:e.target.hasAttribute('data-endpoint')?'endpoint':e.target.hasAttribute('data-resize')?'resize':'move',endpoint:Number(e.target.dataset.endpoint),start:p,original:structuredClone(o)};
  }else if(model.layers.length<256){const previous=selected;o=create(p);selected=o.id;model.layers.push(o);gesture={op:'draw',start:p,objectId:o.id,previous};}
  e.preventDefault();surface.setPointerCapture(e.pointerId);paint();refresh();
 }
 function move(e){
  if(!gesture)return;
  if(gesture.op==='pan'){stage.scrollLeft=gesture.left+gesture.x-e.clientX;stage.scrollTop=gesture.top+gesture.y-e.clientY;return;}
  const o=current(),p=pos(e);if(!o)return;
  const dx=p[0]-gesture.start[0],dy=p[1]-gesture.start[1];
  if(gesture.op==='draw'){
   if(o.tool==='brush'){if(o.points.length<16000)o.points.push(p);}
   else if(o.tool!=='text')o.points[1]=p;
  }else{
   Object.assign(o,structuredClone(gesture.original));
   if(gesture.op==='endpoint'){
    const b=illustrationLayerBounds(o);o.points=o.points.map(v=>rotatePoint(v,[b.x+b.w/2,b.y+b.h/2],o.rotation||0));
    o.rotation=0;o.points[gesture.endpoint]=p;
   }else if(gesture.op==='move')qoPhotoMove(o,dx,dy);
   else{
    const b=illustrationLayerBounds(o),local=rotatePoint([dx,dy],[0,0],-(o.rotation||0));
    if(o.tool==='text')o.size=Math.max(1,Math.min(500,Math.round(o.size*Math.max(.1,(b.h+local[1])/b.h))));
    else qoPhotoResizeObject(o,b.w+local[0],b.h+local[1]);
   }
  }
  paint();frame();
 }
 function end(){
  if(!gesture)return;
  gesture=null;saveHistory();refresh();
 }
 function cancel(){
  if(!gesture)return false;
  if(gesture.op==='pan'){stage.scrollLeft=gesture.left;stage.scrollTop=gesture.top;}
  else if(gesture.op==='draw'){model.layers=model.layers.filter(o=>o.id!==gesture.objectId);selected=gesture.previous??null;}
  else if(gesture.original)Object.assign(current(),gesture.original);
  gesture=null;paint();refresh();return true;
 }
 surface.addEventListener('pointerdown',start);surface.addEventListener('pointermove',move);
 surface.addEventListener('pointerup',end);surface.addEventListener('pointercancel',cancel);surface.addEventListener('lostpointercapture',cancel);
 const cancelGestureOnBlur=()=>cancel();window.addEventListener('blur',cancelGestureOnBlur);
 dialog.addEventListener('close',()=>window.removeEventListener('blur',cancelGestureOnBlur),{once:true});
 function objectAction(key){
  const o=current();if(!o||o.locked)return;
  change(()=>{const i=model.layers.indexOf(o);
   if(key==='up'&&i<model.layers.length-1){model.layers.splice(i,1);model.layers.splice(i+1,0,o);}
   if(key==='down'&&i>0){model.layers.splice(i,1);model.layers.splice(i-1,0,o);}
   if(key==='delete'){model.layers.splice(i,1);selected=null;}
   if(key==='copy'&&model.layers.length<256){const copy=structuredClone(o);copy.id=materialId();qoPhotoMove(copy,8,8);model.layers.splice(i+1,0,copy);selected=copy.id;}
  });
 }
 return {frame,refresh,cancel,objectAction,clear(){selected=null;refresh();},current,setTool,change,select(id){selected=id;setTool('select');}};
}
