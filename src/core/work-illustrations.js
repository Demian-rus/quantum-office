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
 const primaryId=qwId(),list=root.querySelector('[data-picture-list]'),scroll=root.querySelector('.qw-edit-scroll');
 const legacyKeys=['figure','graph','diagram','image','figureWidth','figureWidthMode','position'];
 function primaryItem(){
  const kind=task.figure;if(kind==='none')return null;
  const style=task.publishing?.figure,position=style?.position||task.position;
  const width=style?.width||Math.round(100*task.figureWidth/Math.max(1,root.querySelector('[data-bank-rich=prompt]').clientWidth-48||770));
  return {id:primaryId,kind,part:'prompt',align:style?.align||'center',layout:['left','right'].includes(position)?position:'below',
   width:Math.min(100,Math.max(10,width)),caption:'',numbered:false,...(kind==='image'?{data:task.image}:{model:task[kind]})};
 }
 const current=()=>selected===primaryId?primaryItem():task.illustrations?.find(a=>a.id===selected);
 function snapshot(){
  const legacy=Object.fromEntries(legacyKeys.map(k=>[k,task[k]]));
  return structuredClone({illustrations:task.illustrations||[],legacy,style:task.publishing?.figure,selected});
 }
 function update(change,key=tab()){
  const before=snapshot(),offset=scroll.scrollTop;change();remember(key,before,snapshot());changed();scroll.scrollTop=offset;onError('');
 }
 function restore(state){
  if(state.illustrations.length)task.illustrations=structuredClone(state.illustrations);else delete task.illustrations;
  Object.assign(task,structuredClone(state.legacy));
  if(state.style){task.publishing??={};task.publishing.figure=structuredClone(state.style);}
  else if(task.publishing)delete task.publishing.figure;
  selected=state.selected;changed();
 }
 function removePrimary(){
  if(task.figure==='image')task.image='';
  if(task.figure==='diagram')task.diagram=[];
  if(task.figure==='graph')task.graph=qwGraphDefault();
  task.figure='none';if(task.publishing)delete task.publishing.figure;
 }
 function extend(item){
  if(item.id!==primaryId)return item;
  if((task.illustrations?.length||0)>=32)throw Error('В задании уже 32 иллюстрации');
  removePrimary();item.id=qwId();selected=item.id;task.illustrations??=[];task.illustrations.unshift(item);return item;
 }
 function setField(a,key,value){
  if(a.id===primaryId&&['align','layout','width'].includes(key)&&value!=='row'&&!(key==='width'&&value<15)){
   task.publishing??={};
   const style=task.publishing.figure??={...QW_FIGURE_PUBLISH,width:Math.max(15,a.width),maxMm:190,position:task.position};
   style[key==='layout'?'position':key]=value;return;
  }
  const item=extend(a);
  if(key==='afterBlock'&&value==='end')delete item.afterBlock;
  else item[key]=value;
  if(key==='part'||key==='layout')delete item.afterBlock;
 }
 function render(){
  const items=(task.illustrations||[]).filter(visible);
  const primary=part()==='prompt'?primaryItem():null;
  const choices=primary?[primary,...items]:items;
  if(!choices.some(a=>a.id===selected)||options.mode()!=='visual')selected='';
  const a=current();
  list.hidden=false;list.disabled=!choices.length||options.mode()!=='visual';
  list.innerHTML=qwOptions([['','Рисунки'],...choices.map((o,i)=>[o.id,(i+1)+'. '+(o.caption||names[o.kind])])],selected);
  host.hidden=!a;
  const pane=root.querySelector('[data-bank-rich="'+tab()+'"]'),area=pane.querySelector('[data-edit-gallery]');
  const surface=pane.querySelector('[data-bank-live]');
  surface.querySelectorAll('[data-inline-gallery]').forEach(node=>node.remove());
  const figures=options.mode()==='visual'?items.filter(o=>o.part===part()):[];
  area.replaceChildren();
  qwPlaceIllustrations(surface,figures.filter(o=>o.afterBlock!==undefined),true,figures);
  qwPlaceIllustrations(area,figures.filter(o=>o.afterBlock===undefined),true,figures);
  area.hidden=!area.childElementCount;
  const main=pane.querySelector('[data-bank-live-figure] figure');
  if(main&&primary){
   main.dataset.editFigure=primaryId;main.tabIndex=0;main.setAttribute('role','button');main.setAttribute('aria-label',names[primary.kind]);
   main.classList.remove('is-selected');main.querySelectorAll('[data-resize-figure]').forEach(el=>el.remove());
  }
  if(!a){host.replaceChildren();return;}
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
  const control=(k,title,values)=>'<label>'+title+'<select data-ill-field="'+k+'">'+qwOptions(values,String(a[k]??'end'))+'</select></label>';
  host.innerHTML=button('edit','Редактировать')+
   '<label>Ширина <input type="number" min="10" max="100" data-ill-field="width" value="'+a.width+'"> %</label>'+
   '<button type="button" data-picture-settings>Размещение и подпись ▾</button>'+
   '<div popover="auto" class="qw-picture-settings">'+
    control('layout','Размещение',[['below','Под текстом'],['row','В общей строке'],['left','Слева от текста'],['right','Справа от текста']])+
    control('align','Выравнивание',[['left','Слева'],['center','По центру'],['right','Справа']])+
    control('afterBlock','Место',positions)+control('part','Раздел',parts)+
    '<label>Подпись<input maxlength="300" data-ill-field="caption" value="'+qwEsc(a.caption)+'"></label>'+
    '<label><input type="checkbox" data-ill-field="numbered" '+(a.numbered?'checked':'')+'> Номер рисунка</label>'+
    button('up','Выше')+button('down','Ниже')+'</div>'+
   button('copy','Копия')+(a.kind==='image'?button('replace','Заменить файл'):'')+button('delete','Удалить')+button('close','Готово');
 }
 function newItem(kind,key=tab(),position=anchor()){
  return {id:qwId(),kind,part:qwFigurePart(key),layout:'below',align:'center',width:46,caption:'',numbered:false,...(position==null?{}:{afterBlock:position})};
 }
 function insert(items,key=tab()){
  if((task.illustrations?.length||0)+items.length>32)throw Error('До 32 иллюстраций');
  update(()=>{task.illustrations=[...(task.illustrations||[]),...items];selected=items.at(-1).id;},key);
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
    const a=target.id===primaryId?primaryItem():task.illustrations?.find(o=>o.id===target.id);if(!a)throw Error('Рисунок уже удалён');
    update(()=>{if(a.id===primaryId)task.image=items[0].data;else{a.data=items[0].data;delete a.illustration;}},target.key);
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
   if(op==='close'){selected='';render();return;}
   if(op==='edit'&&a.kind==='image'){
    void materialEditImage(a,next=>{
     if(!host.isConnected||a.id!==primaryId&&!task.illustrations?.includes(a))throw Error('Рисунок уже закрыт');
     const validated=qwIllustrations([next])[0];update(()=>{const item=extend(a);task.illustrations[task.illustrations.indexOf(item)]={...validated,id:item.id};},key);
    }).catch(err=>onError(err.message));return;
   }
   if(op==='graph'||op==='diagram'||op==='edit'){
    const editing=op==='edit',item=editing?a:newItem(op);
    openScience(item.kind,editing?item.model:item.kind==='graph'?qwGraphDefault():[],model=>{
     if(editing)update(()=>{if(item.id===primaryId)task[item.kind]=model;else item.model=model;},key);else insert([{...item,model}],key);
    });return;
   }
   if(op==='copy'){insert([{...structuredClone(a),id:qwId()}]);return;}
   if(op==='delete'){
    if(referenced(a))throw Error('Сначала снимите ссылку в списке соответствий');
    if(a.id===primaryId){update(removePrimary);return;}
    update(()=>{items.splice(items.indexOf(a),1);if(!items.length)delete task.illustrations;});return;
   }
   if(op==='up'||op==='down'){
    const group=items.filter(o=>o.part===a.part);
    if(a.part==='prompt'&&task.figure!=='none')group.unshift(primaryItem());
    const other=group[group.findIndex(o=>o.id===a.id)+(op==='up'?-1:1)];if(!other)return;
    update(()=>{
     const first=extend(a),second=extend(other),all=task.illustrations,i=all.indexOf(first),j=all.indexOf(second);
     [all[i],all[j]]=[second,first];selected=first.id;
     [first.afterBlock,second.afterBlock]=[second.afterBlock,first.afterBlock];
    });
   }
  }catch(err){onError(err.message);}
 }
 list.onchange=()=>{selected=list.value;render();};
 host.onclick=e=>{
  const settings=e.target.closest('[data-picture-settings]');
  if(settings){
   const menu=host.querySelector('[popover]');if(!menu.togglePopover())return;
   const box=settings.getBoundingClientRect();menu.style.left=Math.max(4,Math.min(box.left,innerWidth-menu.offsetWidth-8))+'px';
   menu.style.top=Math.min(box.bottom+3,innerHeight-menu.offsetHeight-6)+'px';return;
  }
  const op=e.target.closest('[data-ill-action]')?.dataset.illAction;if(op)run(op);};
 host.onchange=e=>{
  const el=e.target,a=current();

  const k=el.dataset.illField;if(!k||!a)return;
  if(k==='width'&&(!el.value||!el.checkValidity())){el.reportValidity();render();return;}
  if(k==='part'&&referenced(a)){onError('Сначала снимите ссылку в списке соответствий');render();return;}
  const value=el.type==='checkbox'?el.checked:k==='width'||k==='afterBlock'&&el.value!=='end'?Number(el.value):el.value;
  try{update(()=>setField(a,k,value));}catch(err){onError(err.message);render();}
 };
 function select(event){
  const frame=event.target.closest('[data-edit-figure]');if(!frame||event.target.dataset.resizeFigure)return;
  selected=frame.dataset.editFigure;render();
  root.querySelector('[data-bank-rich]:not([hidden]) [data-edit-figure].is-selected')?.focus({preventScroll:true});
 }
 root.addEventListener('pointerdown',e=>{
  if(selected&&e.target.closest('.qw-edit-scroll')&&!e.target.closest('[data-edit-figure]')){selected='';render();}
 });
 root.addEventListener('keydown',e=>{if(selected&&e.key==='Escape'&&!host.querySelector(':popover-open')){e.preventDefault();e.stopPropagation();selected='';render();}});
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
   if(a.id===primaryId){frame.style.width=width*available/100/(frame.closest(".qw-bank-rich-editor").getBoundingClientRect().width/frame.closest(".qw-bank-rich-editor").offsetWidth)+'px';frame.parentElement.parentElement.style.setProperty('--qw-editor-figure-width',width+'%');}
   else frame.style.setProperty('--fig-width',width+'%');host.querySelector('[data-ill-field=width]').value=width;
  };
  handle.onpointercancel=changed;
  handle.onpointerup=()=>{if(width!==a.width)update(()=>setField(a,'width',width));else changed();};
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
