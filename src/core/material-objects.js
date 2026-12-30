function materialRasterParts(value){
 const prefix=typeof value==='string'&&value.slice(0,30).match(/^data:(image\/(?:png|jpeg|webp));base64,/);
 if(!prefix||value.length<=prefix[0].length)throw Error('Некорректное вложенное изображение');
 return {mime:prefix[1],offset:prefix[0].length};
}
async function materialCheckImages(doc){
 if(doc.type==='handwriting')await materialInkVerify(doc.blocks[0].items[0]);
 for(const block of doc.blocks)for(const item of block.items){
  if(item.kind!=='image')continue;
  for(const source of new Set([item.data,item.illustration?.original].filter(Boolean))){
  const {mime,offset}=materialRasterParts(source);
  const raw=atob(source.slice(offset));
  const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
  await bankAssetValidateRaster({mime,bytes:bytes.buffer});
  }
 }
 return doc;
}
function materialObjectLocation(id){
 const block=materialSession.doc?.blocks.find(b=>b.items.some(i=>i.id===id));
 if(!block)return null;
 const index=block.items.findIndex(i=>i.id===id);
 return {block,index,item:block.items[index]};
}
function materialFocusText(id,start=false){
 const el=materialRoot()?.querySelector('[data-ms-text="'+id+'"]');if(!el)return;
 qwLiveRestore(el,null);
 if(start){const range=document.createRange();range.selectNodeContents(el.firstElementChild||el);range.collapse(true);const sel=getSelection();sel.removeAllRanges();sel.addRange(range);}
 materialSession.active=id;materialSession.bookmark=qwLiveBookmark(el);if(start){const r=qwLiveRange(el)?.getBoundingClientRect(),v=materialRoot()?.querySelector('.ms-scroll');if(r?.height&&v){const box=v.getBoundingClientRect();if(r.top<box.top)v.scrollTop+=r.top-box.top;else if(r.bottom>box.bottom)v.scrollTop+=r.bottom-box.bottom;}}
}
// Reuse the empty continuation created by the previous illustration.
const materialContinuations=new WeakSet();
function materialInsert(items,afterId=null,deferDraw=false){
 const s=materialSession,loc=materialObjectLocation(afterId||s.active);
 if(!loc)return false;
 const {index,item}=loc,block=materialDraftBlock(loc.block),added=[...items];
 const visual=['image','graph','diagram'].includes(items.at(-1).kind);
 const reuse=!afterId&&visual&&materialContinuations.has(item)&&!item.source;
 if(block.collapsed)block.collapsed=false;

 const el=materialRoot().querySelector('[data-ms-text="'+item.id+'"]');
 if(el&&!afterId&&s.bookmark){
  const selection=qwLiveBookmarkRange(el,s.bookmark);
  // Insertion preserves the selected text on the right side of the insertion.
  selection.collapse(true);
  const cut=end=>{const r=document.createRange();r.selectNodeContents(el);
   if(end)r.setEnd(selection.startContainer,selection.startOffset);else r.setStart(selection.startContainer,selection.startOffset);
   const box=document.createElement('div');box.append(r.cloneContents());
   if(!box.textContent.trim()&&!box.querySelector('hr,table,pre,[data-qw-live-atom],[data-qw-callout]'))return '';
   return qwLiveSource(box);};
  const left=cut(true),right=cut(false);
  if(right)added.push({...structuredClone(item),id:materialId(),source:right});
  block.items[index]={...item,source:left};
 }
 let focus=items.at(-1);
 if(!afterId&&visual){
  const next=reuse?item:added[items.length]||block.items[index+1];
  if(next?.kind==='text')focus=next;
  else{focus=materialText();materialContinuations.add(focus);added.splice(items.length,0,focus);}
 }
 let insertAt=reuse?index:index+1;
 if(item.layoutGroup){for(let i=index;i<block.items.length&&block.items[i].layoutGroup?.id===item.layoutGroup.id;i++)insertAt=i+1;}
 block.items.splice(insertAt,0,...added);
 if(!materialCommitBlocks([block]))return false;
 if(items.some(i=>i.kind==='note'))s.hideNotes=false;
 s.active=focus.id;s.bookmark=null;materialChanged();
 const resume=()=>{if(s.active!==focus.id)return;
  const figure=materialRoot()?.querySelector('[data-ms-object="'+focus.id+'"] figure');
  if(figure)figure.focus({preventScroll:true});else materialFocusText(focus.id,true);
 };
 const finish=()=>{materialDraw();if(s.busy)s.idle.then(resume);else resume();};
 if(deferDraw)return finish;finish();
}
const MATERIAL_VISUAL_KINDS=new Set(['image','graph','diagram']);
function materialLayoutRange(block,index){
 const group=block.items[index]?.layoutGroup;
 if(!group)return {start:index,end:index,group:null};
 let start=index,end=index;
 while(start>0&&block.items[start-1].layoutGroup?.id===group.id)start--;
 while(end<block.items.length-1&&block.items[end+1].layoutGroup?.id===group.id)end++;
 return {start,end,group};
}
function materialLayoutGroupKey(block,group){return block.id+':'+group.id;}
function materialLayoutWeight(item,value=item.width){return Number.isFinite(value)?Math.min(100,Math.max(10,value)):58;}
function materialLayoutDefaultWeight(item){
 const loc=materialObjectLocation(item.id);if(!loc||item.layoutGroup?.mode!=='row')return materialLayoutWeight(item);
 const {start,end}=materialLayoutRange(loc.block,loc.index),others=loc.block.items.slice(start,end+1).filter(member=>member.id!==item.id);
 return others.length?Math.round(others.reduce((sum,member)=>sum+materialLayoutWeight(member),0)/others.length):58;
}
function materialFigureWidth(item,value=item.width){
 if(item.layoutGroup?.mode!=='row')return value;
 return 100;
}
function materialApplyFigureSize(item,figure,value=item.width){
 figure.style.width=materialFigureWidth(item,value)+'%';
 const object=figure.closest('.ms-object');
 if(item.layoutGroup?.mode==='row')object?.style.setProperty('--ms-layout-weight',String(materialLayoutWeight(item,value)));
 else object?.style.removeProperty('--ms-layout-weight');
}
// Keep untouched item identities (including empty continuations). Replace edited items.
function materialDraftBlock(block){return {...block,items:block.items.slice()};}
function materialCommitBlocks(changes){
 const doc=materialSession.doc,blocks=doc.blocks.map(b=>changes.find(c=>c.id===b.id)||b);
 try{materialValidate({...doc,blocks});}catch(error){status(error.message,true);return false;}
 doc.blocks=blocks;return true;
}
function materialStructureChanged(block,itemId,position,frame){
 if(!materialCommitBlocks([block]))return false;
 if(frame)materialSession.carousel[frame]=itemId;
 materialSession.active=itemId;materialSession.bookmark=null;materialChanged();materialDraw(position);return true;
}
function materialDetach(item){const copy={...item};delete copy.layoutGroup;return copy;}
function materialRemoveMember(items,index){
 const [item]=items.splice(index,1),id=item.layoutGroup?.id;
 if(id){
  const remaining=items.filter(i=>i.layoutGroup?.id===id);
  if(remaining.length===1)items[items.indexOf(remaining[0])]=materialDetach(remaining[0]);
 }
 return materialDetach(item);
}
function materialLayoutGroupChange(itemId,neighborId,mode){
 const a=materialObjectLocation(itemId),b=materialObjectLocation(neighborId);
 if(!a||!b||a.block!==b.block||!MATERIAL_VISUAL_KINDS.has(a.item.kind)||!MATERIAL_VISUAL_KINDS.has(b.item.kind))return;
 const ra=materialLayoutRange(a.block,a.index),rb=materialLayoutRange(b.block,b.index);
 if(ra.group&&rb.group&&ra.group.id===rb.group.id)return;
 if(!(ra.end+1===rb.start||rb.end+1===ra.start))return;
 const start=Math.min(ra.start,rb.start),end=Math.max(ra.end,rb.end),members=a.block.items.slice(start,end+1);
 if(members.length<2||members.some(i=>!MATERIAL_VISUAL_KINDS.has(i.kind))||mode==='row'&&members.length>4){status(mode==='row'?'Ряд вмещает от 2 до 4 иллюстраций':'Нельзя объединить эти объекты в группу',true);return;}
 const id=ra.group?.id||rb.group?.id||materialId();
 const block=materialDraftBlock(a.block);
 block.items.splice(start,members.length,...members.map(m=>({...m,layoutGroup:{id,mode}})));
 return materialStructureChanged(block,itemId,materialPosition(itemId),mode==='carousel'&&materialLayoutGroupKey(block,{id}));
}
function materialLayoutGroupMode(itemId,mode){
 const loc=materialObjectLocation(itemId);if(!loc?.item.layoutGroup)return;
 const {start,end}=materialLayoutRange(loc.block,loc.index),members=loc.block.items.slice(start,end+1);
 if(mode==='row'&&members.length>4){status('Ряд вмещает от 2 до 4 иллюстраций',true);return;}
 const block=materialDraftBlock(loc.block),id=loc.item.layoutGroup.id;
 block.items.splice(start,members.length,...members.map(m=>({...m,layoutGroup:{id,mode}})));
 return materialStructureChanged(block,itemId,materialPosition(itemId),mode==='carousel'&&materialLayoutGroupKey(block,{id}));
}
function materialLayoutUngroup(itemId){
 const loc=materialObjectLocation(itemId);if(!loc?.item.layoutGroup)return;
 const block=materialDraftBlock(loc.block),{end}=materialLayoutRange(block,loc.index);
 const member=materialRemoveMember(block.items,loc.index);
 block.items.splice(end,0,member);
 return materialStructureChanged(block,itemId,materialPosition(itemId));
}
function materialMoveGroupMember(itemId,direction){
 const loc=materialObjectLocation(itemId);if(!loc?.item.layoutGroup)return false;
 const {start,end}=materialLayoutRange(loc.block,loc.index),target=loc.index+direction;
 if(target<start||target>end)return false;
 const block=materialDraftBlock(loc.block),[member]=block.items.splice(loc.index,1);
 block.items.splice(target,0,member);
 return materialStructureChanged(block,itemId,materialPosition(itemId));
}
function materialMoveAcrossSections(loc,target,start,end,group,itemId,direction,position){
 const s=materialSession,source=loc.block;
 const sourceItems=source.items.slice(),targetItems=target.items.slice();
 const unit=sourceItems.splice(start,end-start+1);
 let movedGroup=group;
 if(group&&targetItems.some(item=>item.layoutGroup?.id===group.id)){
  // Group IDs are section-local. Re-key only the moved group, never its objects.
  const occupied=new Set(targetItems.map(item=>item.layoutGroup?.id));
  let id;do{id=materialId();}while(occupied.has(id));
  movedGroup={...group,id};
 }
 const moved=movedGroup===group?unit:unit.map(item=>({...item,layoutGroup:{...movedGroup}}));
 targetItems.splice(direction<0?targetItems.length:0,0,...moved);
 if(!sourceItems.length)sourceItems.push(materialText());
 if(!materialCommitBlocks([{...source,items:sourceItems},{...target,collapsed:false,items:targetItems}]))return false;
 if(group?.mode==='carousel'){
  const sourceKey=materialLayoutGroupKey(source,group),saved=s.carousel[sourceKey];
  const frame=unit.some(item=>item.id===saved)?saved:itemId;
  // Retain both keys so undo and redo also show the same frame.
  s.carousel[sourceKey]=s.carousel[materialLayoutGroupKey(target,movedGroup)]=frame;
 }
 s.active=itemId;s.bookmark=null;materialChanged();materialDraw(position);return true;
}
function materialMoveItem(itemId,direction){
 const loc=materialObjectLocation(itemId);if(!loc)return false;
 const blocks=materialSession.doc.blocks,sectionIndex=blocks.indexOf(loc.block),block=materialDraftBlock(loc.block),items=block.items;
 const {start,end,group}=materialLayoutRange(loc.block,loc.index);
 const position=materialPosition(itemId);
 if(direction<0&&start===0||direction>=0&&end===items.length-1){
  const target=blocks[sectionIndex+(direction<0?-1:1)];
  return target?materialMoveAcrossSections(loc,target,start,end,group,itemId,direction,position):false;
 }
 const unit=items.slice(start,end+1);
 if(direction<0){
  const previous=materialLayoutRange(loc.block,start-1),neighbor=items.slice(previous.start,start);
  items.splice(previous.start,end-previous.start+1,...unit,...neighbor);
 }else{
  const next=materialLayoutRange(loc.block,end+1),neighbor=items.slice(end+1,next.end+1);
  items.splice(start,next.end-start+1,...neighbor,...unit);
 }
 return materialStructureChanged(block,itemId,position);
}
function materialObjectOps(item){
 const wrap=document.createElement('details');wrap.className='ms-object-menu';
 const summary=document.createElement('summary');summary.innerHTML=qoWorkIcon('ellipsis',16);summary.dataset.qoCommand='tool';summary.title='Действия с объектом';summary.setAttribute('aria-label',summary.title);wrap.append(summary);
 const panel=document.createElement('div');panel.className='qo-teaching-flyout';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Действия с объектом');
 const head=document.createElement('header');head.className='qo-teaching-panel-head';
 head.innerHTML='<h3 data-panel-title>Действия с объектом</h3><button type="button" data-panel-close data-qo-command="tool" title="Закрыть действия с объектом" aria-label="Закрыть действия с объектом">'+qoWorkIcon('x',16)+'</button>';
 head.lastElementChild.onclick=()=>materialCloseMenu(true);panel.append(head);wrap.append(panel);
 summary.setAttribute('aria-haspopup','dialog');
 const loc=materialObjectLocation(item.id);
 const group=item.layoutGroup;
 // Classify actual commands by their target; keep each one directly available.
 const sections=new Map(),add=(key,title,button)=>{
  if(!sections.has(key)){const section=document.createElement('div');section.className='di02-ms-menu-section';section.setAttribute('role','group');section.setAttribute('aria-label',title);
   const name=document.createElement('span');name.className='di02-ms-menu-caption';name.textContent=title;section.append(name);sections.set(key,section);}
  button.dataset.qoCommand=key==='delete'?'danger':'command';
  const icon=button.dataset.msMemberAction==='earlier'?'arrow-left':button.dataset.msMemberAction==='later'?'arrow-right':
   ({up:'arrow-up',down:'arrow-down',copy:'duplicate',remove:'trash'})[button.dataset.msObjectAction]||
   ({mode:group?.mode==='row'?'slides':'columns-3',ungroup:'split',join:'layers'})[button.dataset.msLayoutAction]||(button.dataset.img==='edit'?'pencil':'code');
  const label=document.createElement('span');label.textContent=button.textContent;
  button.replaceChildren(label);button.insertAdjacentHTML('afterbegin',qoWorkIcon(icon==='code'?'type':icon,16));sections.get(key).append(button);
 };
 if(item.kind==='image'){const edit=document.createElement('button');edit.textContent='Редактировать изображение';edit.dataset.img='edit';edit.onclick=()=>materialEditImage(item);add('object','Этот объект',edit);}
 if(['text','quote','note'].includes(item.kind)){
  const source=document.createElement('button');source.textContent='Разметка';source.onclick=()=>materialEditSource(item);add('object','Этот объект',source);
 }
 if(MATERIAL_VISUAL_KINDS.has(item.kind)){
  const {block,index}=loc;
  if(group){
   const groupRange=materialLayoutRange(block,index);
   const toggle=document.createElement('button');toggle.type='button';toggle.textContent=group.mode==='row'?'Показать карусель':'Показать рядом';toggle.dataset.msLayoutAction='mode';toggle.disabled=group.mode==='carousel'&&groupRange.end-groupRange.start+1>4;toggle.title=toggle.disabled?'Ряд вмещает не более четырёх иллюстраций':'';toggle.onclick=()=>{materialCloseMenu();materialLayoutGroupMode(item.id,group.mode==='row'?'carousel':'row');};add('layout','Компоновка',toggle);
   const remove=document.createElement('button');remove.type='button';remove.textContent='Извлечь из группы';remove.dataset.msLayoutAction='ungroup';remove.onclick=()=>{materialCloseMenu();materialLayoutUngroup(item.id);};add('layout','Компоновка',remove);
   for(const [direction,label] of [[-1,'Раньше в группе'],[1,'Позже в группе']]){
    const reorder=document.createElement('button');reorder.type='button';reorder.textContent=label;reorder.dataset.msMemberAction=direction<0?'earlier':'later';
    reorder.disabled=direction<0?index===groupRange.start:index===groupRange.end;
    reorder.setAttribute('aria-label',(group.mode==='carousel'?'Переместить кадр ':'Переместить иллюстрацию ')+label.toLocaleLowerCase('ru'));
    reorder.onclick=()=>{materialCloseMenu();materialMoveGroupMember(item.id,direction);};add('member','Порядок в группе',reorder);
   }
  }
  for(const [offset,label] of [[-1,'с предыдущей'],[1,'со следующей']]){
   const neighbor=block.items[index+offset];if(!neighbor||!MATERIAL_VISUAL_KINDS.has(neighbor.kind)||(group&&neighbor.layoutGroup?.id===group.id))continue;
   for(const [mode,kind] of [['row','Ряд'],['carousel','Карусель']]){
    const join=document.createElement('button');join.type='button';join.textContent=kind+' '+label+' иллюстрацией';join.dataset.msLayoutAction='join';
    join.onclick=()=>{materialCloseMenu();materialLayoutGroupChange(item.id,neighbor.id,mode);};add('layout','Компоновка',join);
   }
  }
 }
 for(const [key,label] of [['up','Выше'],['down','Ниже'],['copy','Дублировать'],['remove','Удалить']]){
  const btn=document.createElement('button');btn.type='button';btn.dataset.msObjectAction=key;btn.textContent=group&&key==='up'?'Переместить группу выше':group&&key==='down'?'Переместить группу ниже':label;
  if(group&&(key==='up'||key==='down'))add('stack','Группа в материале',btn);else add(key==='remove'?'delete':'object',key==='remove'?'Удаление':'Этот объект',btn);
  const blocks=materialSession.doc.blocks,sectionIndex=blocks.indexOf(loc.block);
  const range=materialLayoutRange(loc.block,loc.index);
  btn.disabled=key==='up'&&range.start===0&&sectionIndex===0||key==='down'&&range.end===loc.block.items.length-1&&sectionIndex===blocks.length-1;
  btn.onclick=()=>{
   if(key==='up'||key==='down'){materialMoveItem(item.id,key==='up'?-1:1);return;}
   const current=materialObjectLocation(item.id),block=materialDraftBlock(current.block),index=current.index;
   let active;
   if(key==='copy'){
    const copy=materialDetach(materialCopyItem(item)),range=materialLayoutRange(block,index);
    block.items.splice(range.end+1,0,copy);active=copy.id;
   }else{
    if(!confirm('Удалить объект из материала?'))return;
    materialRemoveMember(block.items,index);
    if(!block.items.length)block.items.push(materialText());
    active=block.items[Math.min(index,block.items.length-1)].id;
   }
   materialStructureChanged(block,active);
  };
 }
 for(const key of ['member','object','layout','stack','delete'])if(sections.has(key))panel.append(sections.get(key));
 return wrap;
}
function materialDefaultWidth(pixels,object){
 const sc=materialRoot().querySelector('.ms-scroll'),zoom=materialSession.editorZoom/100;
 const available=object?.getBoundingClientRect().width/zoom;
 if(!available||!pixels?.width||!pixels.height)return 60;
 const fitted=Math.min(available*0.6,pixels.width,sc.clientHeight*0.65/zoom*pixels.width/pixels.height);
 return Math.max(10,Math.floor(100*fitted/available));
}
async function materialImageFiles(files,afterId=null){
 const s=materialSession;
 if(s.busy||!files.length)return;
 const root=materialRoot(),finish=materialBusy(root);
 try{
  const pics=[];
  let estimate=new TextEncoder().encode(JSON.stringify(s.doc)).length;
  for(const file of files){
   estimate+=Math.ceil(file.size/3)*4+300;
   if(estimate>MATERIAL_LIMIT)throw Error('Изображения превышают размер материала 64 МБ');
   const bytes=await file.arrayBuffer();
   const pixels=await bankAssetValidateRaster({mime:file.type,bytes});
   const object=root.querySelector('[data-ms-object="'+(afterId||s.active)+'"]')||materialControl('body');
   pics.push({id:materialId(),kind:'image',data:'data:'+file.type+';base64,'+bankAssetB64(new Uint8Array(bytes)),caption:'',width:materialDefaultWidth(pixels,object),align:'center'});
  }
  if(root.isConnected)materialInsert(pics,afterId);
 }catch(e){s.error=String(e.message||e);materialNotify();}
 finally{finish();}
}
function materialImageView(entry,wrap){
 const fig=document.createElement('figure'),img=document.createElement('img');
 materialApplyFigureSize(entry,fig);fig.dataset.align=entry.align;
 if(entry.layoutGroup?.mode==='row')wrap.style.setProperty('--ms-layout-weight',String(materialLayoutWeight(entry)));
 img.draggable=false;img.src=entry.data;img.alt=entry.caption||'Иллюстрация';fig.append(img);
 if(entry.caption){const caption=document.createElement('figcaption');caption.textContent=entry.caption;fig.append(caption);}
 fig.ondblclick=()=>materialEditImage(entry);fig.oncontextmenu=e=>{e.preventDefault();materialCloseMenu();wrap.querySelector('.ms-object-menu summary').click();};
 wrap.append(fig);materialSelectFigure(entry,fig);materialResizeHandles(entry,fig,img);
}
function materialImageSettings(entry,fig,host){
 const img=fig.querySelector('img'),settings=document.createElement('div');settings.className='ms-image-settings';
 settings.innerHTML='<section class="ms-property-group"><h3>Размещение</h3><div class="ms-property-field"><label for="ms-image-width" data-img="width-label">Ширина</label><div class="ms-value-control"><input id="ms-image-width" data-img="width" type="number" min="10" max="100" step="1" inputmode="numeric"><span data-img="width-unit">%</span></div></div><div class="ms-property-field ms-property-field-align"><span>Выравнивание</span><div class="ms-segmented" data-qo-command-group="modes" role="group" aria-label="Выравнивание изображения"><button data-qo-command="mode" type="button" data-align="left" aria-label="Слева">Слева</button><button data-qo-command="mode" type="button" data-align="center" aria-label="По центру">По центру</button><button data-qo-command="mode" type="button" data-align="right" aria-label="Справа">Справа</button></div></div><button data-qo-command="command" type="button" data-img="standard">Стандартный размер</button></section><section class="ms-property-group"><h3>Подпись</h3><label class="ms-property-field ms-property-field-stack"><span>Текст подписи</span><textarea data-img="caption" maxlength="500" rows="2"></textarea></label></section><section class="ms-property-group"><h3>Изображение</h3><button data-qo-command="command" type="button" data-img="edit">Редактировать изображение</button></section><section class="ms-property-group"><h3>Экспорт</h3><button data-qo-command="command" type="button" data-img="export">Скачать оригинал</button></section>';
 if(entry.layoutGroup?.mode==='row'){
  settings.querySelector('[data-img="width-label"]').textContent='Размер в ряду';
  settings.querySelector('[data-img="width-unit"]').hidden=true;
  const hint=document.createElement('small');hint.className='ms-property-hint';hint.textContent='Относительно соседних иллюстраций.';
  settings.querySelector('[data-img="width"]').closest('.ms-property-field').after(hint);
 }
 const caption=settings.querySelector('[data-img="caption"]');caption.value=entry.caption||'';
 caption.onchange=()=>{entry.caption=caption.value;const c=fig.querySelector('figcaption')||document.createElement('figcaption');if(entry.caption){c.textContent=entry.caption;fig.append(c);}else c.remove();img.alt=entry.caption||'Иллюстрация';materialChanged();};
 const width=settings.querySelector('[data-img="width"]');width.value=entry.width;
 width.onchange=()=>{if(!width.value||!width.checkValidity()){width.value=entry.width;materialApplyFigureSize(entry,fig);return;}entry.width=Number(width.value);materialApplyFigureSize(entry,fig);materialChanged();};
 width.oninput=()=>{if(width.value&&width.checkValidity())materialApplyFigureSize(entry,fig,Number(width.value));};
 width.onblur=()=>{width.value=entry.width;materialApplyFigureSize(entry,fig);};
 settings.querySelectorAll('[data-align]').forEach(button=>{button.setAttribute('aria-pressed',String(button.dataset.align===(entry.align||'center')));button.onclick=()=>{entry.align=button.dataset.align;fig.dataset.align=entry.align;settings.querySelectorAll('[data-align]').forEach(other=>other.setAttribute('aria-pressed',String(other===button)));materialChanged();};});
 settings.querySelector('[data-img=standard]').onclick=()=>{
  const size=entry.layoutGroup?.mode==='row'?materialLayoutDefaultWeight(entry):materialDefaultWidth({width:img.naturalWidth,height:img.naturalHeight},fig.parentElement);
  if(entry.width!==size){entry.width=size;width.value=size;materialApplyFigureSize(entry,fig);materialChanged();}
 };
 settings.querySelector('[data-img=edit]').onclick=()=>materialEditImage(entry);
 settings.querySelector('[data-img=export]').onclick=async()=>{
  const original=entry.illustration?.original||entry.data;
  const {mime,offset}=materialRasterParts(original);
  const bytes=Uint8Array.from(atob(original.slice(offset)),c=>c.charCodeAt(0));
  await download(safeFile(entry.caption||'Иллюстрация')+'.'+mime.split('/')[1],bytes,mime);
 };
 host.append(settings);
}
const materialKinds=[['text','Текст'],['image','Изображение'],['formula','Формула'],['quote','Цитата'],['table','Таблица'],['graph','График'],['diagram','Физическая схема'],['geometry','Геометрический чертёж'],['note','Заметка'],['callout','Определение'],['section','Раздел']];
function materialGap(entry){
 const gap=document.createElement('details');gap.className='ms-gap';
 gap.innerHTML='<summary data-qo-command="tool" title="Вставить после объекта" aria-label="Вставить после объекта">'+qoWorkIcon('plus')+'</summary><div>'+[['atlas','Научный атлас'],...materialKinds.filter(([k])=>k!=='section')].map(([k,label])=>'<button data-qo-command="command" data-insert-here="'+k+'">'+label+'</button>').join('')+'</div>';
 gap.onclick=e=>{const kind=e.target.closest('[data-insert-here]')?.dataset.insertHere;if(kind){materialCloseMenu();materialChooseInsertion(kind,entry.id);}};
 return gap;
}
function materialInsertionTools(){
 const select='<select data-ms="insert-kind" aria-label="Объект для вставки">'+[...materialKinds,['atlas','Научный атлас']].map(([k,l])=>'<option value="'+k+'">'+l+'</option>').join('')+'</select>';
 return '<div class="ms-insert">'+select+materialButton('insert','Вставить')+materialButton('atlas','Научный атлас','aria-haspopup="dialog" title="Вставить редактируемую модель"')+'<input hidden multiple type="file" data-ms="images" accept="image/png,image/jpeg,image/webp"></div>';
}
function materialChooseInsertion(kind,afterId=null){
 const s=materialSession;
 if(kind==='atlas'){const host=materialRoot(),docId=s.doc.id;void qoScientificLibrary04Open({pick:true,limit:1,session:host,insertLabel:'Вставить в материал'}).then(docs=>{if(!docs?.length||!host?.isConnected||materialSession.doc?.id!==docId)return;const i=qoIllustrationItem(docs[0]);materialInsert([{id:materialId(),kind:i.kind,model:structuredClone(i.model),caption:docs[0].title,width:85,align:'center'}],afterId);}).catch(e=>status(e.message,true));return;}
 if(kind==='section'){materialBlockOperation(materialObjectLocation(s.active)?.block||s.doc.blocks.at(-1),'add');return;}
 if(['graph','diagram','geometry'].includes(kind)){materialOpenScience(kind,null,afterId);return;}
 if(['formula','table','callout'].includes(kind)){materialRichInsert(kind,afterId);return;}
 if(kind==='image'){const field=materialControl('images');field.dataset.after=afterId||'';field.click();return;}
 materialInsert([{...materialText(),kind}],afterId);
}
function materialBindInsertion(body){
 const field=materialControl('images');
 field.onchange=()=>{const files=[...field.files],after=field.dataset.after;field.value='';delete field.dataset.after;void materialImageFiles(files,after);};
 field.oncancel=()=>{delete field.dataset.after;};
 materialControl('insert').onclick=()=>materialChooseInsertion(materialControl('insert-kind').value);
 materialControl('atlas').onclick=()=>materialChooseInsertion('atlas');
 body.ondragover=e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault();};
 body.ondrop=e=>{
  if(!e.dataTransfer.files.length)return;e.preventDefault();
  const target=e.target.closest('[data-ms-object]');if(target){materialSession.active=target.dataset.msObject;materialSession.bookmark=null;}
  if(e.target.closest('[data-ms-text]')&&document.caretRangeFromPoint){
   const el=e.target.closest('[data-ms-text]'),range=document.caretRangeFromPoint(e.clientX,e.clientY);
   if(range&&el.contains(range.startContainer)){const sel=getSelection();sel.removeAllRanges();sel.addRange(range);materialSession.bookmark=qwLiveBookmark(el);}
  }
  void materialImageFiles([...e.dataTransfer.files]);
 };
 body.onpaste=e=>{
  const files=[...e.clipboardData.items].filter(i=>i.kind==='file').map(i=>i.getAsFile()).filter(Boolean);
  if(files.length){e.preventDefault();void materialImageFiles(files);}
 };
}

function illustrationResizeWidth(box,corner,align,dx,dy){
 const ratio=box.height/box.width;
 const horizontal=(corner.endsWith('e')?1:-1)*(align==='center' ? 0.5 : 1);
 const vertical=corner.startsWith('s')?ratio:-ratio;
 const delta=(dx*horizontal+dy*vertical)/(horizontal*horizontal+vertical*vertical);
 return Math.max(0,box.width+delta);
}
function illustrationResizePercent(box,available,corner,align,dx,dy){
 return Math.min(100,Math.max(10,Math.round(100*illustrationResizeWidth(box,corner,align,dx,dy)/available)));
}
function materialLayoutWeightForWidth(item,width,available){
 const loc=materialObjectLocation(item.id);if(!loc||item.layoutGroup?.mode!=='row'||!available)return materialLayoutWeight(item);
 const {start,end}=materialLayoutRange(loc.block,loc.index),others=loc.block.items.slice(start,end+1).filter(member=>member.id!==item.id);
 const siblingWeight=others.reduce((sum,member)=>sum+materialLayoutWeight(member),0);
 if(!siblingWeight)return 58;
 const share=Math.min(.9,Math.max(.05,width/available));
 return Math.min(100,Math.max(10,Math.round(share*siblingWeight/(1-share))));
}
function materialResizeHandles(entry,figure,art){
 const frame=document.createElement('div');frame.className='ms-resize-frame';art.replaceWith(frame);frame.append(art);
 for(const corner of ['nw','ne','sw','se']){
  const handle=document.createElement('span');handle.dataset.corner=corner;handle.setAttribute('aria-hidden','true');frame.append(handle);
  handle.onclick=e=>e.stopPropagation();
  handle.onpointerdown=e=>{
   if(e.button!==0||!e.isPrimary)return;
   e.preventDefault();e.stopPropagation();
    const box=art.getBoundingClientRect(),group=entry.layoutGroup?.mode==='row'?figure.closest('.ms-illustration-group'):null;
   let available=figure.parentElement.getBoundingClientRect().width;
   if(group){const count=group.querySelectorAll(':scope > .ms-object').length,gap=parseFloat(getComputedStyle(group).columnGap)||0;available=Math.max(1,group.getBoundingClientRect().width-gap*Math.max(0,count-1));}
   if(!box.width||!available)return;
   const field=materialControl('object-properties').querySelector('[data-img=width],[data-science=width]');
   const original=figure.style.width,oldValue=field.value,x=e.clientX,y=e.clientY;
   let percent=null;
   const move=event=>{
    percent=group?materialLayoutWeightForWidth(entry,illustrationResizeWidth(box,corner,entry.align||'center',event.clientX-x,event.clientY-y),available):illustrationResizePercent(box,available,corner,entry.align||'center',event.clientX-x,event.clientY-y);
    field.value=percent;materialApplyFigureSize(entry,figure,percent);
   };
   const finish=event=>{
    handle.onpointermove=handle.onpointerup=handle.onpointercancel=handle.onlostpointercapture=null;
    if(handle.hasPointerCapture(e.pointerId))handle.releasePointerCapture(e.pointerId);
    figure.classList.remove('ms-resizing');
    if(event.type==='pointerup'&&percent!==null&&percent!==Number(oldValue)){entry.width=percent;materialApplyFigureSize(entry,figure);materialChanged();}
    else{figure.style.width=original;field.value=oldValue;materialApplyFigureSize(entry,figure);}
   };
   figure.classList.add('ms-resizing');handle.setPointerCapture(e.pointerId);
   handle.onpointermove=move;handle.onpointerup=handle.onpointercancel=handle.onlostpointercapture=finish;
  };
 }
}
// Native title handles mouse dwell. Keyboard users get the same name without
// moving focus or changing a tool's box; the hint is outside the scroll clip.
if(typeof document!=='undefined'){
 let sdHint=null,sdSource=null,sdWatch=null;
 const dismiss=()=>{sdWatch?.disconnect();sdWatch=null;sdHint?.remove();sdHint=sdSource=null;};
 const toggleHint=(event,keyboard)=>{
  const el=event.target?.closest?.('#material-studio :is(button,summary,[role=button],input[type=color])');
  if(!el||!(el.title||el.hasAttribute('aria-label'))||el.matches(':disabled,[aria-disabled=true]'))return;
  if((el.textContent||'').trim().length>1||el.closest('article .ms-text,article figure'))return;
  const name=el.title||el.getAttribute('aria-label');if(!el.title)el.title=name;
  if(!keyboard||!el.matches(':focus-visible')||sdSource===el)return;
  dismiss();
  const hint=document.createElement('span');hint.className='sd-command-hint';hint.popover='manual';hint.setAttribute('aria-hidden','true');hint.textContent=name;
  el.closest('#material-studio').append(hint);sdHint=hint;sdSource=el;hint.showPopover();
  const a=el.getBoundingClientRect(),b=hint.getBoundingClientRect(),z=hint.currentCSSZoom||1,gap=5,edge=6;
  hint.style.left=Math.max(edge,Math.min(innerWidth-b.width-edge,a.left+(a.width-b.width)/2))/z+'px';
  hint.style.top=Math.max(edge,Math.min(innerHeight-b.height-edge,innerHeight-a.bottom>=b.height+edge+gap?a.bottom+gap:a.top-b.height-gap))/z+'px';
  sdWatch=new MutationObserver(()=>{if(!el.isConnected||!hint.isConnected)dismiss();});
  sdWatch.observe(el.closest('#material-studio'),{subtree:true,childList:true});
 };
 document.addEventListener('focusin',e=>toggleHint(e,true));
 document.addEventListener('pointerover',e=>toggleHint(e,false));
 document.addEventListener('focusout',dismiss);
 document.addEventListener('pointerdown',dismiss,true);
 document.addEventListener('scroll',dismiss,true);
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||!sdHint)return;
  // Let an open menu/dialog process its own Escape; a standalone hint closes
  // without accidentally navigating out of the editor underneath it.
  if(!sdSource.closest('details[open],dialog[open],[popover]:popover-open'))e.preventDefault();
  dismiss();
 },true);
 globalThis.addEventListener?.('resize',dismiss);
}
