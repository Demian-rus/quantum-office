/* Supplementary task figures use the same validated models as the primary figure. */
function qwGalleryInk(item,print=false){
 if(item.kind==='graph')return qwGraphSVG(item.model,false,{publishing:true,...(print?{axisFont:21,titleFont:22}:{})});
 if(item.kind==='diagram')return qwDiagramSVG(item.model);
 return '<img alt="Иллюстрация задания" src="'+qwEsc(item.data)+'">';
}
function qwGalleryItem(item,index){
 const label=[item.numbered?'Рис. '+(index+1):'',item.caption].filter(Boolean).join('. ');
 return '<div class="qw-gallery-item" data-layout="'+item.layout+'" data-align="'+item.align+'" style="--fig-width:'+item.width+'%"><div class="qw-gallery-ink">'+qwGalleryInk(item,true)+'</div>'+(label?'<div class="qw-gallery-caption">'+qwEsc(label)+'</div>':'')+'</div>';
}
function qwFigurePart(key){return key==='comment'?'solution':key;}
function qwIllustratedField(task,key,html){
 const items=task.illustrations?.filter(a=>a.part===qwFigurePart(key));
 if(!items?.length)return html;
 const template=document.createElement('template');template.innerHTML=html;
 qwPlaceIllustrations(template.content,items,false);
 return template.innerHTML;
}
function qwPlaceIllustrations(container,items,editing,sequence=items){
 const blocks=[...container.childNodes],groups=new Map();
 items.forEach(a=>{
  const position=a.afterBlock??(['left','right'].includes(a.layout)?0:blocks.length);
  const index=Math.min(position,blocks.length);
  if(!groups.has(index))groups.set(index,[]);
  groups.get(index).push({a,i:sequence.indexOf(a)});
 });
 for(const [index,group] of groups){
  const fragment=document.createDocumentFragment();let row=null;
  for(const {a,i} of group){
   const fig=document.createElement('template');fig.innerHTML=qwGalleryItem(a,i);
   if(editing){const node=fig.content.firstElementChild;node.dataset.editFigure=a.id;node.tabIndex=0;node.setAttribute('role','button');node.setAttribute('aria-label',a.caption||'Рисунок '+(i+1));}
   if(a.layout!=='row')row=null;
   else if(!row){row=document.createElement('div');row.className='qw-gallery-row';fragment.append(row);}
   (row||fragment).append(fig.content);
  }
  if(editing&&container.hasAttribute('data-bank-live')){
   const wrapper=document.createElement('div');wrapper.dataset.inlineGallery=String(index);
   wrapper.contentEditable='false';wrapper.append(fragment);container.insertBefore(wrapper,blocks[index]||null);
  }else container.insertBefore(fragment,blocks[index]||null);
 }
}
function qwBindIllustrations(host,task,options){
 const {tab,changed,openScience,onError,pending,remember,anchor}=options;
 const root=host.closest('.qw-bank-edit-layout'),file=root.querySelector('#qw-bank-edit-image');
 const part=()=>qwFigurePart(tab());
 const visible=a=>a.part===part()||part()==='prompt'&&a.part==='matching'&&task.type==='matching';
 let selected='',fileTarget=null;
 const button=(key,title)=>'<button type="button" data-ill-action="'+key+'">'+title+'</button>';
 const names={graph:'График',diagram:'Схема',image:'Изображение'};
 const sections=[['prompt','Условие'],['answer','Ответ'],['solution','Решение'],['criteria','Критерии']];
 const current=()=>task.illustrations?.find(a=>a.id===selected);
 function snapshot(){return {illustrations:structuredClone(task.illustrations||[]),figure:task.figure,selected};}
 function update(change,key=tab()){
  const before=snapshot();change();remember(key,before,snapshot());changed();onError('');
 }
 function restore(state,restorePrimary){
  if(state.illustrations.length)task.illustrations=structuredClone(state.illustrations);else delete task.illustrations;
  if(restorePrimary)task.figure=state.figure;selected=state.selected;changed();
 }
 function render(){
  const items=(task.illustrations||[]).filter(visible);
  if(!items.some(a=>a.id===selected))selected=items[0]?.id||'';
  const a=current(),primary=part()==='prompt'&&task.figure!=='none';
  const pane=root.querySelector('[data-bank-rich="'+tab()+'"]'),area=pane.querySelector('[data-edit-gallery]');
  const surface=pane.querySelector('[data-bank-live]');
  surface.querySelectorAll('[data-inline-gallery]').forEach(node=>node.remove());
  const figures=options.mode()==='visual'?items.filter(o=>o.part===part()):[];
  area.replaceChildren();
  qwPlaceIllustrations(surface,figures.filter(o=>o.afterBlock!==undefined),true,figures);
  qwPlaceIllustrations(area,figures.filter(o=>o.afterBlock===undefined),true,figures);
  area.hidden=!area.childElementCount;
  const frame=[...pane.querySelectorAll('[data-edit-figure]')].find(n=>n.dataset.editFigure===selected);
  if(frame){
   frame.classList.add('is-selected');
   for(const corner of ['nw','ne','sw','se']){
    const handle=document.createElement('span');handle.dataset.resizeFigure=corner;frame.append(handle);
   }
  }
  const parts=task.type==='matching'?[...sections,['matching','Соответствие']]:sections;
  const positions=[['end','По размещению'],['0','Перед текстом']];
  const blocks=surface.querySelectorAll(':scope > :not([data-inline-gallery])');
  for(let i=0;i<blocks.length;i++)positions.push([String(i+1),'После блока '+(i+1)]);
  host.innerHTML='<summary>Иллюстрации'+(items.length?' · '+items.length:'')+'</summary><div class="qw-ill-tools">'+
   button('graph','+ График')+button('diagram','+ Схема')+button('image','+ Изображение')+(primary?button('primary','Включить основной рисунок в список'):'')+'</div>'+
   (a?'<label>Рисунок<select data-ill-index>'+qwOptions(items.map((o,i)=>[o.id,(i+1)+'. '+(o.caption||names[o.kind])]),a.id)+'</select></label>'+
    '<div class="qw-ill-tools">'+button('edit','Редактировать')+(a.kind==='image'?button('replace','Заменить файл'):'')+button('copy','Копия')+button('up','Выше')+button('down','Ниже')+button('delete','Удалить')+'</div>'+
    '<div class="qw-ill-settings">'+[['part','Часть',parts],['layout','Размещение',[['below','Отдельной строкой'],['row','В общей строке'],['left','Слева от текста'],['right','Справа от текста']]],['align','Выравнивание',[['left','Слева'],['center','По центру'],['right','Справа']]],['afterBlock','Место',positions]].map(([k,t,values])=>'<label>'+t+'<select data-ill-field="'+k+'">'+qwOptions(values,String(a[k]??'end'))+'</select></label>').join('')+
    '<label>Ширина, %<input type="number" min="10" max="100" data-ill-field="width" value="'+a.width+'"></label><label>Подпись<input maxlength="300" data-ill-field="caption" value="'+qwEsc(a.caption)+'"></label><label><input type="checkbox" data-ill-field="numbered" '+(a.numbered?'checked':'')+'> Номер рисунка</label></div>':'');
 }
 function newItem(kind,key=tab(),position=anchor()){
  return {id:qwId(),kind,part:qwFigurePart(key),layout:'below',align:'center',width:46,caption:'',numbered:false,...(position==null?{}:{afterBlock:position})};
 }
 function insert(items,key=tab(),primary=false){
  if((task.illustrations?.length||0)+items.length>32)throw Error('До 32 иллюстраций');
  update(()=>{if(primary)task.figure='none';task.illustrations=[...(task.illustrations||[]),...items];selected=items.at(-1).id;},key);
 }
 async function loadImages(files,target){
  if(!files.length||!pending(true))return;
  try{
   const items=[];
   for(const blob of files){
    if(blob.size>4000000||!['image/png','image/jpeg','image/webp'].includes(blob.type))throw Error('PNG/JPEG/WebP, до 4 МБ на рисунок');
    const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Ошибка чтения изображения'));reader.readAsDataURL(blob);});
    await qwImage(data);items.push({...newItem('image',target.key,target.position),data});
   }
   if(!host.isConnected)return;
   if(target.id){
    const a=task.illustrations?.find(o=>o.id===target.id);if(!a)throw Error('Рисунок уже удалён');
    update(()=>{a.data=items[0].data;delete a.illustration;},target.key);
   }else insert(items,target.key);
  }catch(err){onError(err.message);}finally{pending(false);}
 }
 file.onchange=()=>{const files=[...file.files];file.value='';if(fileTarget)void loadImages(files,fileTarget);};
 function pick(id=null){fileTarget={key:tab(),position:anchor(),id};file.multiple=!id;file.click();}
 function receive(event){
  if(!event.target.closest('[data-bank-rich],[data-bank-tab],[data-edit-figure]')||options.mode()==='publish'||options.mode()==='preview')return;
  const data=event.clipboardData||event.dataTransfer;if(!data)return;
  let files=[...data.files].filter(f=>f.type.startsWith('image/'));
  if(!files.length)files=[...data.items].filter(i=>i.kind==='file'&&i.type.startsWith('image/')).map(i=>i.getAsFile()).filter(Boolean);
  if(!files.length)return;
  event.preventDefault();event.stopPropagation();
  void loadImages(files,{key:tab(),position:anchor(event)});
 }
 root.closest('.qw-bank-edit-dialog,.qw-inline-task-editor').addEventListener('paste',receive,true);
 root.addEventListener('drop',receive,true);
 root.addEventListener('dragover',event=>{if(event.target.closest('[data-bank-rich]')&&event.dataTransfer.types.includes('Files'))event.preventDefault();},true);
 function referenced(a){return task.matching&&[...task.matching.left,...task.matching.right].some(row=>row.figure===a.id);}
 function run(op){
  const a=current(),items=task.illustrations||[],key=tab();
  try{
   if(op==='image'||op==='replace'){pick(op==='replace'?a.id:null);return;}
   if(op==='primary'){
    const kind=task.figure,item=newItem(kind,key,null);
    if(kind==='image'){if(!task.image)throw Error('Сначала выберите файл');item.data=task.image;}else item.model=structuredClone(task[kind]);
    item.layout=['left','right'].includes(task.position)?task.position:'below';item.width=task.publishing?.figure?.width||46;
    insert([item],key,true);return;
   }
   if(op==='edit'&&a.kind==='image'){
    void materialEditImage(a,next=>{
     if(!host.isConnected||!task.illustrations.includes(a))throw Error('Рисунок уже закрыт');
     const validated=qwIllustrations([next])[0];update(()=>{items[items.indexOf(a)]=validated;},key);
    }).catch(err=>onError(err.message));return;
   }
   if(op==='graph'||op==='diagram'||op==='edit'){
    const editing=op==='edit',item=editing?a:newItem(op);
    openScience(item.kind,editing?item.model:item.kind==='graph'?qwGraphDefault():[],model=>{
     if(editing)update(()=>{item.model=model;},key);else insert([{...item,model}],key);
    });return;
   }
   if(op==='copy'){insert([{...structuredClone(a),id:qwId()}]);return;}
   if(op==='delete'){
    if(referenced(a))throw Error('Сначала снимите ссылку в списке соответствий');
    update(()=>{items.splice(items.indexOf(a),1);if(!items.length)delete task.illustrations;});return;
   }
   if(op==='up'||op==='down'){
    const group=items.filter(o=>o.part===a.part),other=group[group.indexOf(a)+(op==='up'?-1:1)];
    if(!other)return;
    update(()=>{const i=items.indexOf(a),j=items.indexOf(other);[items[i],items[j]]=[other,a];
     const pos=a.afterBlock;a.afterBlock=other.afterBlock;other.afterBlock=pos;});
   }
  }catch(err){onError(err.message);}
 }
 host.onclick=e=>{const op=e.target.closest('[data-ill-action]')?.dataset.illAction;if(op)run(op);};
 host.onchange=e=>{
  const el=e.target,a=current();
  if(el.hasAttribute('data-ill-index')){selected=el.value;render();return;}
  const k=el.dataset.illField;if(!k||!a)return;
  if(k==='width'&&(!el.value||!el.checkValidity())){el.reportValidity();render();return;}
  if(k==='part'&&referenced(a)){onError('Сначала снимите ссылку в списке соответствий');render();return;}
  update(()=>{
   if(k==='afterBlock'){if(el.value==='end')delete a.afterBlock;else a.afterBlock=Number(el.value);return;}
   if(k==='part'||k==='layout')delete a.afterBlock;
   a[k]=el.type==='checkbox'?el.checked:k==='width'?Number(el.value):el.value;
  });
 };
 function select(event){
  const frame=event.target.closest('[data-edit-figure]');if(!frame||event.target.dataset.resizeFigure)return;
  selected=frame.dataset.editFigure;host.open=true;render();
  root.querySelector('[data-bank-rich]:not([hidden]) [data-edit-figure].is-selected')?.focus({preventScroll:true});
 }
 root.addEventListener('click',select);
 root.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('[data-edit-figure]'))select(e);});
 root.addEventListener('pointerdown',event=>{
  const handle=event.target.closest('[data-resize-figure]');if(!handle)return;
  if(event.button!==0||!event.isPrimary)return;
  event.preventDefault();const a=current(),frame=handle.parentElement,box=frame.getBoundingClientRect();
  const available=100*box.width/a.width;
  let width=a.width;handle.setPointerCapture(event.pointerId);
  handle.onpointermove=e=>{
   width=illustrationResizePercent(box,available,handle.dataset.resizeFigure,a.align,e.clientX-event.clientX,e.clientY-event.clientY);
   frame.style.setProperty('--fig-width',width+'%');host.querySelector('[data-ill-field=width]').value=width;
  };
  handle.onpointercancel=render;
  handle.onpointerup=()=>{if(width!==a.width)update(()=>{a.width=width;});};
 });
 function syncAnchors(surface){
  const expected=(task.illustrations||[]).filter(a=>a.part===part()&&a.afterBlock!==undefined);
  if(!expected.length)return;
  const blocks=[...surface.childNodes].filter(n=>!n.hasAttribute?.('data-inline-gallery'));
  const nodes=[...surface.querySelectorAll('[data-inline-gallery] [data-edit-figure]')];
  if(nodes.length!==expected.length||nodes.some(node=>{
   const item=expected.find(a=>a.id===node.dataset.editFigure),wrapper=node.closest('[data-inline-gallery]');
   return !item||wrapper.parentNode!==surface||wrapper.nextSibling!==(blocks[item.afterBlock]||null);
  }))render();
 }
 return {render,run,restore,syncAnchors};
}
