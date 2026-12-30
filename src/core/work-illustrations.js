/* Supplementary task figures use the same validated models as the primary figure. */
function qwGalleryInk(item,print=false){
 if(item.kind==='graph')return qwGraphSVG(item.model,false,{publishing:true,...(print?{axisFont:21,titleFont:22}:{})});
 if(item.kind==='diagram')return qwDiagramSVG(item.model);
 return '<img alt="Иллюстрация задания" src="'+qwEsc(item.data)+'">';
}
function qwGalleryItem(item,index){
 const label=[item.numbered?'Рис. '+(index+1):'',item.caption].filter(Boolean).join('. ');
 return '<div class="qw-gallery-item" data-illustration-id="'+qwEsc(item.id)+'" data-layout="'+item.layout+'" data-align="'+item.align+'" style="--fig-width:'+item.width+'%"><div class="qw-gallery-ink">'+qwGalleryInk(item,true)+'</div>'+(label?'<div class="qw-gallery-caption">'+qwEsc(label)+'</div>':'')+'</div>';
}
function qwFigurePart(key){return key==='comment'?'solution':key;}
function qwIllustratedField(task,key,html){
 const items=task.illustrations?.filter(a=>a.part===qwFigurePart(key));
 if(!items?.length)return html;
 const template=document.createElement('template');template.innerHTML=html;
 qwPlaceIllustrations(template.content,items,false);
 return template.innerHTML;
}
function qwPictureTextBlock(n){
 if(n.hasAttribute?.('data-inline-gallery'))return false;
 return !!(n.textContent.trim()||n.matches?.('hr,table')||n.querySelector?.('math,hr,table,[data-qw-live-atom]'));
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
   else if(!row){row=document.createElement('div');row.className='qw-gallery-row';row.style.alignItems=a.rowAlign||'center';row.style.columnGap=(a.rowGap??2)+'%';fragment.append(row);}
   (row||fragment).append(fig.content);
  }
  if(editing&&container.hasAttribute('data-bank-live')){
   for(const child of [...fragment.children]){
    const wrapper=document.createElement('div');wrapper.dataset.inlineGallery=String(index);
    wrapper.contentEditable='false';wrapper.append(child);container.insertBefore(wrapper,blocks[index]||null);
   }
  }else container.insertBefore(fragment,blocks[index]||null);
 }
}
function qwBindIllustrations(host,task,options){
 const {tab,changed,openScience,onError,pending,remember,anchor}=options;
 const root=host.closest('.qw-bank-edit-layout'),file=root.querySelector('#qw-bank-edit-image');
 const part=()=>qwFigurePart(tab());
 const visible=a=>a.part===part()||part()==='prompt'&&a.part==='matching'&&task.type==='matching';
 let selected='',fileTarget=null;
 const placementId='qw-placement-'+qwId();
 const actionIcon={stack:'rows-3',swap:'arrow-right-left',beside:'columns-3',up:'arrow-up',down:'arrow-down'};
 const button=(key,title)=>'<button type="button" data-qo-command="'+(key==='delete'?'danger':'command')+'" data-ill-action="'+key+'">'+(actionIcon[key]?qoWorkIcon(actionIcon[key],16):'')+'<span>'+title+'</span></button>';
 // The native top-layer inspector owns its anchor. CurrentCSSZoom converts
 // viewport rectangles to local CSS px; open panels follow live resize/scroll.
 function place(menu,settings){
  if(!menu.matches(':popover-open')||!settings.isConnected)return;
  const r=settings.getBoundingClientRect(),z=menu.currentCSSZoom||1,edge=8,gap=4;
  if(r.right<=0||r.left>=innerWidth||r.bottom<=0||r.top>=innerHeight){menu.hidePopover();return;}
  const below=innerHeight-r.bottom-gap-edge,above=r.top-gap-edge;
  menu.style.maxWidth=Math.max(1,(innerWidth-edge*2)/z)+'px';
  menu.style.maxHeight=Math.max(1,Math.min(innerHeight-edge*2,Math.max(above,below))/z)+'px';
  const b=menu.getBoundingClientRect();
  menu.style.left=Math.max(edge,Math.min(r.left,innerWidth-b.width-edge))/z+'px';
  menu.style.top=Math.max(edge,below>=b.height-.5||below>=above?r.bottom+gap:r.top-gap-b.height)/z+'px';
 }
 function watchSettings(menu,settings){
  let obs=null,abort=null;
  const stop=()=>{obs?.disconnect();abort?.abort();obs=null;abort=null;};
  menu.addEventListener('beforetoggle',e=>{
   stop();settings.setAttribute('aria-expanded',String(e.newState==='open'));
   if(e.newState!=='open')return;
   const update=()=>{if(!menu.isConnected||!settings.isConnected){stop();return;}place(menu,settings);};abort=new AbortController();
   obs=new ResizeObserver(update);obs.observe(root);obs.observe(settings);obs.observe(menu);
   window.addEventListener('resize',update,{signal:abort.signal});
   root.addEventListener('scroll',update,{capture:true,signal:abort.signal});
  });
  menu.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();menu.hidePopover();settings.focus({preventScroll:true});}});
 }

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
  if(state.textKey)options.text(state.textKey,state.source);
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
  if(key==='part'||key==='layout'&&['left','right'].includes(value))delete item.afterBlock;
  if(['rowGap','rowAlign'].includes(key))for(const peer of rowPeers(item))peer[key]=value;
 }
 function rowPeers(item){
  const group=(task.illustrations||[]).filter(o=>o.part===item.part&&o.afterBlock===item.afterBlock);
  const i=group.indexOf(item);let lo=i,hi=i;
  while(lo>0&&group[lo-1].layout==='row')lo--;
  while(hi+1<group.length&&group[hi+1].layout==='row')hi++;
  return group.slice(lo,hi+1);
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
  for(const slot of surface.querySelectorAll(':scope > [data-picture-slot]')){
   if(qwPictureTextBlock(slot))delete slot.dataset.pictureSlot;else slot.remove();
  }
  if(figures.length){
   if(!options.text(tab()).trim())surface.replaceChildren();
   qwPlaceIllustrations(surface,figures,true,figures);
   // Empty caret targets are editor-only. They never become stored paragraphs.
   const slot=()=>{const p=document.createElement('p');p.dataset.pictureSlot='';p.append(document.createElement('br'));return p;};
   for(const group of surface.querySelectorAll(':scope > [data-inline-gallery]')){
    if(!group.previousSibling||group.previousSibling.hasAttribute?.('data-inline-gallery'))group.before(slot());
    if(!group.nextSibling)group.after(slot());
   }
  }else if(!surface.firstChild)surface.innerHTML='<p><br></p>';
  area.hidden=!area.childElementCount;
  const main=pane.querySelector('[data-bank-live-figure] figure');
  if(main&&primary){
   main.dataset.editFigure=primaryId;main.tabIndex=0;main.setAttribute('role','button');main.setAttribute('aria-label',names[primary.kind]);
   main.classList.remove('is-selected');main.querySelectorAll('[data-resize-figure]').forEach(el=>el.remove());
  }
  if(!a){const old=host.querySelector(':popover-open');if(old)old.hidePopover();host.replaceChildren();delete host.dataset.placementShape;delete host.dataset.placementTarget;return;}
  const frame=[...pane.querySelectorAll('[data-edit-figure]')].find(n=>n.dataset.editFigure===selected);
  if(frame){
   frame.classList.add('is-selected');
   for(const corner of ['nw','ne','sw','se']){
    const handle=document.createElement('span');handle.dataset.resizeFigure=corner;frame.append(handle);
   }
  }
  const parts=task.type==='matching'?[...sections,['matching','Соответствие']]:sections;
  const positions=[['end','По размещению'],['0','Перед текстом']];
  const blocks=[...surface.childNodes].filter(qwPictureTextBlock);
  for(let i=0;i<blocks.length;i++)positions.push([String(i+1),'После блока '+(i+1)]);
  const control=(k,title,values)=>'<label class="qo-field qo-field--compact">'+title+'<select data-ill-field="'+k+'">'+qwOptions(values,String(a[k]??(k==='rowAlign'?'center':'end')))+'</select></label>';
  const showPair=a.part!=='matching'&&choices.filter(o=>o.part===a.part).length>1;
  const shape=JSON.stringify([a.id,a.kind,showPair,showPair&&a.layout==='row',positions.length,parts.length]);
  const syncFields=()=>{
   for(const node of host.querySelectorAll('[data-ill-field]')){
    const k=node.dataset.illField,v=a[k]??({rowGap:2,rowAlign:'center',afterBlock:'end',numbered:false,caption:''})[k];
    if(k==='numbered')node.checked=Boolean(v);else if(v!==undefined&&node.value!==String(v))node.value=String(v);
   }
   const order=choices.filter(o=>o.part===a.part),index=order.findIndex(o=>o.id===a.id);
   host.querySelector('[data-ill-action=up]').disabled=index<=0;
   host.querySelector('[data-ill-action=down]').disabled=index<0||index>=order.length-1;
  };
  if(host.dataset.placementShape===shape){syncFields();return;}
  const old=host.querySelector(':popover-open'),reopen=old&&host.dataset.placementTarget===a.id;
  const el=document.activeElement,focusKey=el?.dataset.illField,focusOp=el?.dataset.illAction;
  if(old)old.hidePopover();
  host.dataset.placementShape=shape;host.dataset.placementTarget=a.id;
  host.innerHTML=button('edit','Редактировать')+
   '<label>Ширина <input type="number" min="10" max="100" data-ill-field="width" value="'+a.width+'"> %</label>'+
   '<button type="button" data-qo-command="command" data-picture-settings aria-haspopup="dialog" popovertarget="'+placementId+'" aria-controls="'+placementId+'" aria-expanded="false">Размещение и подпись '+qoWorkIcon('chevron-down',16)+'</button>'+
   '<div popover="auto" role="dialog" aria-labelledby="'+placementId+'-title" id="'+placementId+'" class="qw-picture-settings qo-teaching-flyout">'+
   '<header class="qo-teaching-panel-head"><h3 data-panel-title id="'+placementId+'-title">Размещение и подпись</h3><button data-panel-close data-qo-command="tool" aria-label="Закрыть настройки рисунка" type="button">'+qoWorkIcon('x',16)+'</button></header>'+
   '<div class="qw-placement-group" role="group" aria-label="Компоновка">'+
    (a.part!=='matching'&&choices.filter(o=>o.part===a.part).length>1?
     (a.layout==='row'?button('stack','Друг под другом')+button('swap','Поменять местами')+
      control('rowAlign','По вертикали',[['center','По центру'],['flex-start','По верху'],['flex-end','По низу']])+
      '<label class="qo-field qo-field--compact">Промежуток, %<input type="number" min="0" max="30" step="1" data-ill-field="rowGap" value="'+(a.rowGap??2)+'"></label>':
      button('beside','Расположить рядом')):'')+
    control('layout','Размещение',[['below','Отдельным блоком'],['row','В общей строке'],['left','Слева от текста'],['right','Справа от текста']])+
    control('align','Выравнивание',[['left','Слева'],['center','По центру'],['right','Справа']])+
    control('afterBlock','Место',positions)+control('part','Раздел',parts)+
    '</div><div class="qw-placement-group" role="group" aria-label="Подпись и нумерация"><label class="qo-field qo-field--compact">Подпись<input maxlength="300" data-ill-field="caption" value="'+qwEsc(a.caption)+'"></label>'+
    '<label class="qo-choice"><input type="checkbox" data-ill-field="numbered" '+(a.numbered?'checked':'')+'><span>Номер рисунка</span></label>'+
    '</div><div class="qw-placement-order" role="group" aria-label="Порядок рисунка">'+button('up','Выше')+button('down','Ниже')+'</div></div>'+
   button('copy','Копия')+(a.kind==='image'?button('replace','Заменить файл'):'')+button('delete','Удалить')+button('close','Снять выделение');
  const menu=host.querySelector('[popover]'),settings=host.querySelector('[data-picture-settings]');
  watchSettings(menu,settings);syncFields();
  if(reopen){menu.showPopover();place(menu,settings);
   const next=focusKey?[...menu.querySelectorAll('[data-ill-field]')].find(x=>x.dataset.illField===focusKey):focusOp?[...menu.querySelectorAll('[data-ill-action]')].find(x=>x.dataset.illAction===focusOp&&!x.disabled):null;
   (next||menu.querySelector('[data-panel-close]')).focus({preventScroll:true});
  }
 }
 function newItem(kind,key=tab(),position=null){
  return {id:qwId(),kind,part:qwFigurePart(key),layout:'below',align:'center',width:46,caption:'',numbered:false,...(position==null?{}:{afterBlock:position.index})};
 }
 function insert(items,key=tab(),position=null){
  if(position?.source!==undefined){
   if(options.text(key)!==position.original)throw Error('Текст изменился. Выберите место вставки ещё раз.');
   if(position.source.length>QW_LIMITS.text)throw Error('Превышена допустимая длина поля');
  }
  if((task.illustrations?.length||0)+items.length>32)throw Error('До 32 иллюстраций');
  const before=snapshot(),offset=scroll.scrollTop;
  task.illustrations??=[];
  if(position?.source!==undefined){
   before.textKey=key;before.source=position.original;options.text(key,position.source);
   for(const a of task.illustrations)if(a.part===qwFigurePart(key)&&a.afterBlock>=position.index)a.afterBlock++;
  }
  const i=task.illustrations.findIndex(a=>a.id===position?.before);
  task.illustrations.splice(i<0?task.illustrations.length:i,0,...items);selected=items.at(-1).id;
  const after=snapshot();if(before.textKey){after.textKey=key;after.source=position.source;}
  remember(key,before,after);changed();scroll.scrollTop=offset;onError('');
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
   }else insert(items,target.key,target.position);
  }catch(err){onError(err.message);}finally{pending(false);}
 }
 file.addEventListener('cancel',e=>{e.stopPropagation();fileTarget=null;});
 file.onchange=()=>{const files=[...file.files],target=fileTarget;fileTarget=null;file.value='';if(target&&files.length)void loadImages(files,target);};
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
   if(op==='library'){
    const position=anchor(),limit=32-items.length;
    if(limit<1)throw Error('До 32 иллюстраций');
    if(!pending(true))return;
    void qoIllustrationPick(limit,{returnLabel:'К заданию без вставки'}).then(docs=>{
     if(docs?.length&&host.isConnected){insert(qoIllustrationCopies(docs,key,position),key,position);status('В задание вставлено копий: '+docs.length+'. Оригиналы в библиотеке не изменены.');}
    }).catch(err=>onError(err.message)).finally(()=>pending(false));
    return;
   }
   if(op==='close'){selected='';render();return;}
   if(op==='edit'&&a.kind==='image'){
    void materialEditImage(a,next=>{
     if(!host.isConnected||a.id!==primaryId&&!task.illustrations?.includes(a))throw Error('Рисунок уже закрыт');
     const validated=qwIllustrations([next])[0];update(()=>{const item=extend(a);task.illustrations[task.illustrations.indexOf(item)]={...validated,id:item.id};},key);
    }).catch(err=>onError(err.message));return;
   }
   if(op==='graph'||op==='diagram'||op==='edit'){
    const editing=op==='edit',position=editing?null:anchor(),item=editing?a:newItem(op,key,position);
    openScience(item.kind,editing?item.model:item.kind==='graph'?qwGraphDefault():[],model=>{
     if(editing)update(()=>{if(item.id===primaryId)task[item.kind]=model;else item.model=model;},key);else insert([{...item,model}],key,position);
    });return;
   }
   if(op==='copy'){insert([{...structuredClone(a),id:qwId()}]);return;}
   if(op==='delete'){
    if(referenced(a))throw Error('Сначала снимите ссылку в списке соответствий');
    if(a.id===primaryId){update(removePrimary);return;}
    update(()=>{items.splice(items.indexOf(a),1);if(!items.length)delete task.illustrations;});return;
   }
   if(op==='beside'){
    const group=items.filter(o=>o.part===a.part);
    if(a.part==='prompt'&&task.figure!=='none')group.unshift(primaryItem());
    const i=group.findIndex(o=>o.id===a.id),peer=group[i+1]||group[i-1];if(!peer)return;
    if((peer.id===primaryId||a.id===primaryId)&&items.length>=32)throw Error('До 32 иллюстраций');
    update(()=>{
     const one=extend(a),two=extend(peer),at=one.afterBlock??two.afterBlock;
     for(const o of [one,two]){o.layout='row';o.afterBlock=at;o.rowAlign='center';o.rowGap=2;}
     if(one.width+two.width>98){one.width=Math.max(10,Math.min(88,Math.round(98*one.width/(one.width+two.width))));two.width=98-one.width;}
     selected=one.id;
    });return;
   }
   if(op==='stack'){update(()=>{for(const o of rowPeers(a))o.layout='below';});return;}
   if(op==='swap'){
    const peers=rowPeers(a),i=peers.indexOf(a),other=peers[i+1]||peers[i-1];if(!other)return;
    update(()=>{const j=items.indexOf(a),k=items.indexOf(other);[items[j],items[k]]=[other,a];});return;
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
  const close=e.target.closest('[data-panel-close]');if(close){const menu=close.closest('[popover]');menu.hidePopover();host.querySelector('[data-picture-settings]').focus({preventScroll:true});return;}
  const settings=e.target.closest('[data-picture-settings]');
  if(settings){e.preventDefault();const menu=host.querySelector('[popover]');if(!menu.togglePopover())return;
   place(menu,settings);menu.querySelector('[data-panel-close]').focus({preventScroll:true});return;
  }
  const op=e.target.closest('[data-ill-action]')?.dataset.illAction;if(op)run(op);};
 host.onchange=e=>{
  const el=e.target,a=current();

  const k=el.dataset.illField;if(!k||!a)return;
  if(['width','rowGap'].includes(k)&&(!el.value||!el.checkValidity())){el.reportValidity();render();return;}
  if(k==='part'&&referenced(a)){onError('Сначала снимите ссылку в списке соответствий');render();return;}
  const value=el.type==='checkbox'?el.checked:['width','rowGap'].includes(k)||k==='afterBlock'&&el.value!=='end'?Number(el.value):el.value;
  try{update(()=>setField(a,k,value));}catch(err){onError(err.message);render();}
 };
 function select(event){
  const frame=event.target.closest('[data-edit-figure]');if(!frame||event.target.dataset.resizeFigure)return;
  if(selected===frame.dataset.editFigure&&frame.classList.contains('is-selected'))return;
  const offset=scroll.scrollTop;selected=frame.dataset.editFigure;render();scroll.scrollTop=offset;
  root.querySelector('[data-bank-rich]:not([hidden]) [data-edit-figure].is-selected')?.focus({preventScroll:true});
 }
 root.addEventListener('pointerdown',e=>{
  if(e.target.closest('[data-edit-figure]')&&!e.target.closest('[data-resize-figure]'))e.preventDefault();
  if(selected&&e.target.closest('.qw-edit-scroll')&&!e.target.closest('[data-edit-figure]')){selected='';host.hidden=true;list.value='';root.querySelectorAll('[data-edit-figure].is-selected').forEach(n=>n.classList.remove('is-selected'));root.querySelectorAll('[data-resize-figure]').forEach(n=>n.remove());}
 });
 root.addEventListener('keydown',e=>{if(selected&&e.key==='Escape'&&!host.querySelector(':popover-open')){e.preventDefault();e.stopPropagation();selected='';render();}});
 root.addEventListener('keydown',e=>{
  if(!selected||e.isComposing||e.defaultPrevented||!['Delete','Backspace'].includes(e.key))return;
  if(e.target.closest('input,textarea,select,[contenteditable=true]')&&!e.target.closest('[data-edit-figure]'))return;
  if(e.target.closest('input,textarea,select')||!e.target.closest('[data-edit-figure],.qw-ill-context,[data-picture-list]'))return;
  e.preventDefault();e.stopPropagation();run('delete');list.focus({preventScroll:true});
  if(list.disabled)root.querySelector('[data-bank-live="'+tab()+'"]').focus({preventScroll:true});
 });
 let lastScienceClick=null;
 root.addEventListener('click',event=>{
  const frame=event.target.closest('[data-edit-figure]');if(!frame||event.target.closest('[data-resize-figure]')){lastScienceClick=null;return;}
  const id=frame.dataset.editFigure,now=performance.now(),previous=lastScienceClick;
  select(event);
  const item=current();
  if(item&&['graph','diagram'].includes(item.kind)&&options.mode()==='visual'){
   if(previous?.id===id&&now-previous.at<=450&&Math.hypot(event.clientX-previous.x,event.clientY-previous.y)<=8){
    lastScienceClick=null;event.preventDefault();run('edit');return;
   }
   lastScienceClick={id,at:now,x:event.clientX,y:event.clientY};
  }else lastScienceClick=null;
 });
 root.addEventListener('dblclick',event=>{
  const frame=event.target.closest('[data-edit-figure]');if(!frame||event.target.closest('[data-resize-figure]')||options.mode()!=='visual'||!lastScienceClick)return;
  selected=frame.dataset.editFigure;const item=current();
  if(item&&['graph','diagram'].includes(item.kind)){lastScienceClick=null;event.preventDefault();run('edit');}
 });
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
 function anchors(){return Object.fromEntries((task.illustrations||[]).filter(a=>a.part===part()).map(a=>[a.id,a.afterBlock]));}
 function restoreAnchors(map){if(map)for(const a of task.illustrations||[])if(Object.hasOwn(map,a.id))a.afterBlock=map[a.id];}
 function syncAnchors(surface){
  const items=(task.illustrations||[]).filter(a=>a.part===part());
  if(!items.length)return;
  let index=0,seen=0;
  for(const node of surface.childNodes){
   if(qwPictureTextBlock(node)){index++;continue;}
   if(!node.hasAttribute?.('data-inline-gallery'))continue;
   for(const frame of node.querySelectorAll('[data-edit-figure]')){
    const item=items.find(a=>a.id===frame.dataset.editFigure);if(!item)continue;
    if(item.afterBlock!==undefined||item.layout==='below'||item.layout==='row')item.afterBlock=index;
    seen++;
   }
  }
  if(seen!==items.length)render();
 }
 return {render,run,restore,syncAnchors,anchors,restoreAnchors};
}
