/* PHOTO STUDIO 02: workbench shell. Document pixels, coordinates and edits stay in their native engines. */
const ps02Esc=v=>String(v??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
let ps02Dock='properties',ps02LayerScroll=0,ps02PropertyScroll=0,ps02LayoutWired=false;
const ps02Eq=(a,b)=>{if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&ps02Eq(a[k],b[k]));};
const ps02OwnChange=(a,b,keys)=>keys.some(k=>!ps02Eq(a?.[k],b?.[k]));
const ps02LayerWord=x=>({text:'Надпись',image:'Фотография',brush:'Штрих',line:'Линия',ellipse:'Эллипс',rect:'Прямоугольник',triangle:'Треугольник'})[x?.tool]||'Объект';
// Classify existing snapshots by reference/field equality. Never stringify or copy raster assets.
export function ps02DescribeDelta(before,after){
 if(!before||!after)return 'Изменён документ';
 if(before.version===2&&after.version===2&&before.id!==after.id)return 'Открыт другой проект';
 const aa=before.pages||[before],bb=after.pages||[after];
 if(aa.length!==bb.length)return aa.length<bb.length?'Добавлена страница':'Удалена страница';
 if(aa.some((p,i)=>p.id!==bb[i].id))return aa.every(p=>bb.some(q=>q.id===p.id))?'Изменён порядок страниц':'Заменена страница';
 if(before.name!==after.name)return 'Переименован проект';
 for(let i=0;i<aa.length;i++){
  const a=aa[i],b=bb[i];if(a===b)continue;
  if(a.name!==b.name)return 'Переименована страница';
  if(a.width!==b.width||a.height!==b.height)return 'Изменён формат страницы';
  if(ps02OwnChange(a,b,['bg','backgroundStyle','transparent','imageSrc','backgroundOpacity']))return 'Изменён фон страницы';
  if(ps02OwnChange(a,b,['adjust']))return 'Изменена коррекция фона';
  if(ps02OwnChange(a,b,['safeMargins']))return 'Изменены безопасные поля';
  const x=a.strokes||[],y=b.strokes||[];
  if(x.length!==y.length){if(y.length<x.length)return 'Удалены объекты';const ids=new Set(x.map(v=>v.id)),added=y.filter(v=>!ids.has(v.id));return added.length===1?'Добавление: '+ps02LayerWord(added[0]):'Добавлена группа объектов';}
  if(x.some((s,j)=>s.id!==y[j].id))return 'Изменён порядок слоёв';
  for(let j=0;j<x.length;j++){const o=x[j],n=y[j];if(o===n)continue;
   if(o.src!==n.src)return 'Заменено фото';
   if(o.font!==n.font||ps02OwnChange(o,n,['runs','textRuns','bold','italic']))return 'Изменён шрифт';
   if(o.text!==n.text)return 'Изменён текст';
   if(o.hidden!==n.hidden)return n.hidden?'Скрыт слой':'Показан слой';
   if(o.locked!==n.locked)return n.locked?'Заблокирован слой':'Разблокирован слой';
   if(o.name!==n.name)return 'Переименован слой';if(o.groupId!==n.groupId)return n.groupId?'Сгруппированы объекты':'Разгруппированы объекты';
   if(ps02OwnChange(o,n,['crop','frame','flipX','flipY']))return 'Изменено кадрирование';
   if(ps02OwnChange(o,n,['localMask','localMasks']))return 'Изменена маска';
   if(ps02OwnChange(o,n,['adjust','photoLook']))return 'Изменена обработка фото';
   if(ps02OwnChange(o,n,['w','h','size','textBox']))return 'Изменён размер объекта';
   if(o.rotation!==n.rotation)return 'Поворот объекта';
   if(!ps02Eq(o.points,n.points))return o.tool==='text'?'Сдвинута подпись':'Перемещение объекта';
   if(o.opacity!==n.opacity)return 'Изменена прозрачность';
   if(ps02OwnChange(o,n,['color','fill','strokeColor']))return 'Изменено оформление';
   if(!ps02Eq(o,n))return 'Изменение: '+ps02LayerWord(n);
  }
 }
 return 'Изменение проекта';
}
export function ps02Timeline(past,live,future){
 const states=[...past,live,...future.slice().reverse()];
 return states.map((s,i)=>({i,active:i===past.length,label:i?ps02DescribeDelta(states[i-1],s):'Исходное состояние'}));
}
const ps02I=(key,size=17)=>qoWorkIcon(key,size);
const ps02Tool=(a,label,k,disabled=false,extra='')=>'<button type="button" class="ps02-icon" data-qo-command="tool" data-action="photo-'+a+'" title="'+ps02Esc(label)+'" aria-label="'+ps02Esc(label)+'" '+(disabled?'disabled ':'')+extra+'>'+ps02I(k)+'</button>';
export function ps02Top(){
 const cmd=(key,label,icon)=>'<button type="button" data-qo-command="command" data-ps-act="'+key+'">'+ps02I(icon)+'<span>'+label+'</span></button>';
 const store=(key,label)=>'<button type="button" data-qo-command="command" data-ps-libcmd="save-'+key+'">'+label+'</button>';
 return '<header class="ps-tools-row ps02-projectbar"><div class="ps-top-name"><button type="button" class="ps02-icon ps02-gallery" data-ps-act="gallery" data-qo-command="tool" title="В мастерскую · вернуться к каталогу" aria-label="В мастерскую"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg></button><div class="ps02-title"><small>Проект</small><strong title="'+ps02Esc(qoPhotoFile)+'">'+ps02Esc(qoPhotoFile)+'</strong></div></div><div class="ps02-undo-pair" role="group" aria-label="Правка">'+ps02Tool('undo','Отменить · Ctrl+Z','undo',!qoPhotoHistory.length,'aria-keyshortcuts="Control+Z"')+ps02Tool('redo','Повторить · Ctrl+Shift+Z / Ctrl+Y','redo',!qoPhotoRedo.length,'aria-keyshortcuts="Control+Shift+Z Control+Y"')+'</div><small class="ps-project-state" data-ps-draft-status role="status">'+ps02Esc(psDraftStatusText())+'</small><div class="ps-project-tools"><details class="ps02-file"><summary data-qo-command="command" aria-label="Меню проекта" title="Файл и команды проекта">'+ps02I('folder-open')+'<span>Файл</span></summary><div class="ps02-file-menu">'+cmd('file','Открыть QSTUDIO','folder-open')+cmd('load','Загрузить фотографию','image')+'<button type="button" data-qo-command="command" data-ps02-name="project">'+ps02I('pencil')+'Переименовать проект</button><span>Сохранить в «Мои»</span>'+store('page','Текущую страницу')+store('project','Весь проект')+store('group','Выделенную группу')+'<button type="button" data-qo-command="command" data-ps-libcmd="mine">Мои шаблоны</button>'+(typeof psLibProjectExtras==='function'?psLibProjectExtras():'')+'</div></details>'+psCmd('save','Сохранить QSTUDIO','save','command','',true)+psCmd('export','Экспорт…','download','primary')+'</div></header>';
}
export function ps02Context(title,info){
 const p=psLivePage(),o=qoPhotoObject(),selected=qoPhotoSelection(),active=selected.length>0;
 return '<div class="qs-contextbar ps02-context" aria-label="Контекст холста" role="group"><div class="ps02-context-page" title="'+ps02Esc(p.name)+'"><span>Страница</span><strong>'+ps02Esc(p.name)+'</strong></div>'+(active?'<div class="qs-context-object" title="'+ps02Esc(info)+'"><span>'+ps02Esc(o?ps02LayerWord(o):'Выделение')+'</span><strong>'+ps02Esc(title)+'</strong></div>':'')+ps03ContextControls(o,selected)+'<div class="ps02-panel-show">'+ps02Tool('toggle-right','Показать или скрыть правую панель','sliders-horizontal',false,'aria-controls="qs-inspector" aria-expanded="'+qoPhotoRightOpen+'"')+'</div></div>';
}
function ps02ResetDock(){ps02Dock='properties';ps02LayerScroll=0;ps02PropertyScroll=0;qoPhotoLayerFilter='';}
const ps02Docks={properties:['Свойства','sliders-horizontal'],layers:['Слои','layers'],history:['История','undo']};
function ps02DockBtn(k,n=''){
 const a=ps02Docks[k],expanded=ps02Dock===k;
 return '<button type="button" data-qo-command="tool" data-ps02-dock="'+k+'" role="tab" aria-selected="'+expanded+'" tabindex="'+(expanded?0:-1)+'" aria-expanded="'+expanded+'" aria-controls="ps02-'+k+'" aria-label="'+a[0]+'" title="'+a[0]+'">'+ps02I(a[1],16)+'<span>'+a[0]+'</span>'+(n!==''?'<small>'+n+'</small>':'')+'</button>';
}
function ps02HistoryHTML(){
 const steps=ps02Timeline(qoPhotoHistory,psSessionDoc?psLiveDocumentView():{...psLivePage(),name:qoPhotoFile},qoPhotoRedo),at=qoPhotoHistory.length;
 return '<p class="ps02-history-note">Только в этом сеансе <span>'+at+' / '+(steps.length-1)+'</span></p><ol class="ps02-steps">'+steps.map(s=>'<li><button type="button" data-qo-command="tool" data-ps02-step="'+s.i+'" aria-current="'+(s.active?'step':'false')+'" data-future="'+(s.i>at)+'"><small>'+String(s.i).padStart(2,'0')+'</small><span>'+ps02Esc(s.label)+'</span></button></li>').join('')+'</ol>';
}
export function ps02LayerRows(){
 const chosen=new Set(qoPhotoSelection().map(o=>o.id));
 return qoPhotoVisibleLayers(qoPhotoStrokes,qoPhotoLayerFilter).map(({o})=>{
 const name=o.name||o.text||ps02LayerWord(o),t=ps02Esc(name),id=ps02Esc(o.id),on=chosen.has(o.id),aux=(kind,k,label)=>'<button type="button" class="qs-layer-control" data-qo-command="tool" aria-label="'+label+': '+t+'" title="'+label+'" data-action="photo-layer-'+kind+'" data-id="'+id+'">'+ps02I(k,15)+'</button>';
 return '<div class="qs-layer-row" data-layer-id="'+id+'" data-selected="'+on+'" data-muted="'+!!o.hidden+'"><button type="button" draggable="'+!o.locked+'" class="qs-layer '+(on?'active':'')+'" data-qo-command="tool" data-action="photo-select-layer" aria-pressed="'+on+'" data-id="'+id+'" aria-label="'+t+'" title="'+t+'"><canvas aria-hidden="true" class="ps02-mini" data-ps02-mini="'+id+'" width="56" height="48"></canvas><span class="qs-layer-title">'+t+'</span>'+(o.groupId?'<small title="В группе">'+ps02I('combine',12)+'</small>':'')+'</button>'+aux('visibility',o.hidden?'eye-off':'eye',o.hidden?'Показать слой':'Скрыть слой')+aux('lock',o.locked?'lock':'unlock',o.locked?'Разблокировать слой':'Заблокировать слой')+'</div>';
 }).join('')||'<p class="ps02-empty">'+(qoPhotoLayerFilter?'Совпадений нет':'На этой странице ещё нет слоёв')+'</p>';
}
function ps02LayersHTML(){
 const sel=qoPhotoSelection(),single=sel.length===1,any=sel.length>0,able=any&&sel.every(o=>!o.locked);
 const indices=sel.map(o=>qoPhotoStrokes.indexOf(o)),top=Math.max(-1,...indices)===qoPhotoStrokes.length-1,bottom=Math.min(Infinity,...indices)===0;
 const cmd=(k,l,icon,dis)=>'<button type="button" class="ps02-icon" data-qo-command="tool" data-ps02-layer="'+k+'" title="'+l+'" aria-label="'+l+'" '+(dis?'disabled':'')+'>'+ps02I(icon,15)+'</button>';
 return '<label class="ps02-layer-find">'+ps02I('search',15)+'<input type="search" id="qs-layer-filter" aria-label="Поиск слоёв" placeholder="Найти слой" value="'+ps02Esc(qoPhotoLayerFilter)+'"></label><div class="ps02-layer-list qs-layer-list">'+ps02LayerRows()+'</div><div class="ps02-layer-tools" role="group" aria-label="Операции со слоями">'+cmd('rename','Переименовать слой','pencil',!single||!able)+ps02Tool('front','Выше','arrow-up-to-line',!able||top)+ps02Tool('back','Ниже','arrow-down-to-line',!able||bottom)+ps02Tool('duplicate','Дублировать','copy',!any)+ps02Tool('group','Сгруппировать','combine',sel.length<2||!able)+ps02Tool('ungroup','Разгруппировать','split',!sel.some(o=>o.groupId)||!able)+'</div>';
}
export function ps02Inspector(core){
 const sel=qoPhotoSelection(),p=psLivePage(),no=!sel.length,brush=no&&qoPhotoTool==='brush',head=sel.length>1?'Выделение':sel[0]?.name||sel[0]?.text||(!no?ps02LayerWord(sel[0]):brush?'Кисть':p.name);
 const temp=document.createElement('template');temp.innerHTML=core;const old=temp.content.querySelector('.qs-inspector-body'),photo=old?.querySelector('.qs-photo-properties');
 if(photo){photo.querySelector(':scope > h4')?.remove();const light=photo.querySelector('details[data-photo-section=basic]');if(light)photo.prepend(light);photo.insertAdjacentHTML('afterbegin','<div class="ps02-replace">'+psCmd('replace','Заменить фотографию','image','command',sel[0]?.locked?'disabled':'')+'</div>');}
 let fields=old?.innerHTML||'';
 if(no&&!brush){
  const mark=fields.indexOf('<h4>Коррекция фонового фото</h4>'),correction=qoPhotoImageSrc&&mark>=0?fields.slice(mark):'';
  fields='<div class="ps02-papermeta"><small>Формат страницы</small><strong>'+p.width+' × '+p.height+' <span>px</span></strong></div><div class="ps02-pageactions">'+psCmd('rename','Название страницы','pencil')+psCmd('variant','Версия в другом формате','layout-template')+psCmd('margins','Безопасные поля','crop')+'</div>'+correction;
 }
 if(sel.filter(x=>!x.locked).length>=3)fields+='<div class="ps-inset">'+psCmd('distribute-x','Равные интервалы по горизонтали','align-horizontal-justify-center')+psCmd('distribute-y','Равные интервалы по вертикали','align-vertical-justify-center')+'</div>';
 const count=qoPhotoStrokes.length,history=qoPhotoHistory.length,d=ps02Dock;
 const props='<section class="ps02-properties" id="ps02-properties" aria-label="Свойства" '+(d==='properties'?'':'hidden')+'><div class="qs-inspector-head ps02-property-heading"><small>'+ps02Esc(no?(brush?'Инструмент':'Страница'):sel.length>1?'Выбрано слоёв: '+sel.length:'Слой · '+ps02LayerWord(sel[0]))+'</small><strong title="'+ps02Esc(head)+'">'+ps02Esc(head)+'</strong></div><div class="qs-inspector-body">'+fields+'</div></section>';
 const rail='<div class="ps02-dock-switch" role="tablist" aria-label="Разделы правой панели">'+ps02DockBtn('properties')+ps02DockBtn('layers',count)+ps02DockBtn('history',history)+'</div>';
 return '<aside class="qs-inspector ps02-inspector" id="qs-inspector" data-dock="'+d+'" data-variant="tabs" aria-label="Свойства, слои и история">'+(rail+props)+'<section class="ps02-dock-content" id="ps02-layers" aria-label="Слои" '+(d==='layers'?'':'hidden')+'>'+(d==='layers'?ps02LayersHTML():'')+'</section><section class="ps02-dock-content" id="ps02-history" aria-label="История" '+(d==='history'?'':'hidden')+'>'+(d==='history'?ps02HistoryHTML():'')+'</section></aside>';
}
function ps02Miniatures(){
 const byId=new Map(qoPhotoStrokes.map(o=>[o.id,o]));
 for(const el of document.querySelectorAll('canvas[data-ps02-mini]')){const o=byId.get(el.dataset.ps02Mini);if(!o||el.dataset.ready==='1')continue;
  const c=el.getContext('2d');if(!c)continue;const b=qoPhotoVisualBounds(o);if(!b)continue;
  const w=Math.max(2,b.w),h=Math.max(2,b.h),s=Math.min(48/w,40/h);
  c.save();try{c.clearRect(0,0,56,48);
   // Legibility at 27 CSS px: use the actual text face, not a minified paragraph.
   if(o.tool==='text'){
    const hex=String(o.color||'#222').replace('#','');const rgb=hex.length>=6?[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)):[40,40,40];
    c.fillStyle=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]>150?'#343531':'#f1f0e9';c.fillRect(0,0,56,48);
    c.fillStyle=o.color||'#222';c.font=studioTextFont({...o,size:30},o.runs?.[0]||{});c.textAlign='center';c.textBaseline='middle';c.fillText(String(o.text||'Aa').trim().match(/[\p{L}\p{N}]{1,2}/u)?.[0]||'Аа',28,25,48);
   }else if(o.tool==='image'){c.translate((56-w*s)/2,(48-h*s)/2);c.scale(s,s);c.translate(-b.x,-b.y);qoPhotoDrawObject(c,{...o,hidden:false,opacity:1},false);}
   else{const hex=String(o.color||'#222').slice(1),bright=hex.length>=6&&[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)).reduce((acc,v,i)=>acc+v*[.21,.72,.07][i],0)>150;c.fillStyle=bright?'#413f3a':'#eeeee8';c.fillRect(0,0,56,48);const sx=Math.max(7,w*s)/w,sy=Math.max(7,h*s)/h;const pts=(o.points||[]).map(([x,y,...v])=>[28+(x-b.x-w/2)*sx,24+(y-b.y-h/2)*sy,...v]);qoPhotoDrawObject(c,{...o,points:pts,hidden:false,opacity:1,size:Math.min(7,Math.max(3,(o.size||1)*s))},false);}
   el.dataset.ready='1';if(o.tool==='image'&&!qoPhotoImages.get(o.src)?.naturalWidth){const img=qoPhotoImages.get(o.src);if(img)img.addEventListener('load',()=>{if(el.isConnected){delete el.dataset.ready;ps02Miniatures();}},{once:true});}}finally{c.restore();}
 }
}
function ps02OpenPhotoProperties(id){
 ps02SetDock('properties',{focus:false});const piece=[...document.querySelectorAll('.ps02-properties details[data-photo-section]')].find(el=>el.dataset.photoSection===id);if(!piece)return false;piece.open=true;qoPhotoOpenSections.add(id);piece.querySelector('summary')?.focus({preventScroll:true});piece.scrollIntoView({block:'nearest'});return true;
}
function ps02RestoreDock(){
 const dock=document.querySelector('.ps02-inspector');if(!dock)return;
 const list=dock.querySelector('.ps02-layer-list'),props=dock.querySelector('.ps02-properties');
 if(list)list.scrollTop=ps02LayerScroll;if(props)props.scrollTop=ps02PropertyScroll;ps02Miniatures();
}
function ps02SetDock(mode,{focus=true,open=true}={}){
 if(!Object.hasOwn(ps02Docks,mode))return;
 ps02Dock=mode;if(open){qoPhotoRightOpen=true;if(innerWidth<=1100)qoPhotoLeftOpen=false;qoPhotoSyncPanels(false,false);}
 const prev=document.querySelector('.ps02-inspector');if(!prev)return;
 prev.outerHTML=qoPhotoInspectorHTML();ps02RestoreDock();if(focus)document.querySelector('[data-ps02-dock="'+mode+'"]')?.focus({preventScroll:true});
}
function ps02SyncHistoryView(){const aside=document.querySelector('.ps02-inspector');if(!aside)return;const count=aside.querySelector('[data-ps02-dock=history] small');if(count)count.textContent=String(qoPhotoHistory.length);if(ps02Dock==='history'){const list=aside.querySelector('#ps02-history');if(list)list.innerHTML=ps02HistoryHTML();}if(ps02Dock==='layers'){const list=aside.querySelector('.ps02-layer-list');if(list){list.innerHTML=ps02LayerRows();ps02RestoreDock();}}}
function ps02Jump(n){
 if(!Number.isInteger(n)||n<0||n>qoPhotoHistory.length+qoPhotoRedo.length||qoPhotoDrag||qoPhotoActiveStroke||qoCropSession)return;
 let changed=false;while(n!==qoPhotoHistory.length){const before=qoPhotoHistory.length;qoPhotoStep(n>before,true);if(before===qoPhotoHistory.length)break;changed=true;}if(changed)qoPhotoRefresh();
 document.querySelector('[data-ps02-step="'+n+'"]')?.focus({preventScroll:true});
}
async function ps02NameProject(){
 const p=psLiveDocumentView(),r=await qoPsModal('Имя проекта','<label>Название проекта<input required maxlength="100" name="name" value="'+ps02Esc(p.name)+'"></label>',[['cancel','Отмена'],['ok','Сохранить']]);
 if(r.id==='ok'&&r.values.name.trim()&&p.id===psLiveDocumentView().id&&r.values.name.trim()!==qoPhotoFile)psChangePages(d=>{d.name=r.values.name.trim().slice(0,100);});
}
export function ps02WireLayout(){
 if(ps02LayoutWired)return;ps02LayoutWired=true;ps03WireContext();
 app.addEventListener('keydown',e=>{const tab=e.target.closest?.('[data-ps02-dock]');if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;const modes=['properties','layers','history'],i=modes.indexOf(tab.dataset.ps02Dock),n=e.key==='Home'?0:e.key==='End'?2:(i+(e.key==='ArrowRight'?1:-1)+3)%3;e.preventDefault();ps02SetDock(modes[n]);});
 app.addEventListener('scroll',e=>{if(e.target.matches?.('.ps02-layer-list'))ps02LayerScroll=e.target.scrollTop;if(e.target.matches?.('.ps02-properties'))ps02PropertyScroll=e.target.scrollTop;},true);
 app.addEventListener('click',e=>{if(page!=='photo')return;const t=e.target.closest('button,summary');if(!t||t.disabled)return;const d=t.dataset.ps02Dock;
 if(d){ps02SetDock(d===ps02Dock?'properties':d);return;}
 if(t.matches('[data-ps02-step]')){ps02Jump(+t.dataset.ps02Step);return;}
 if(t.matches('[data-ps02-layer=rename]')){if(!qoPhotoObject()?.locked)qoPhotoRenameLayer(qoPhotoSelectedId);return;}
 if(t.matches('[data-ps02-name=project]')){ps02NameProject().catch(err=>status(err.message,true));}
 const menu=t.closest('.ps02-file');if(menu&&!t.matches('summary'))menu.open=false;
 if(t.matches('[data-action=photo-reveal][data-panel=layers]')){e.preventDefault();e.stopImmediatePropagation();ps02SetDock('layers');}
 if(t.matches('[data-action=photo-show-properties]')){e.preventDefault();e.stopImmediatePropagation();ps02SetDock('properties',{focus:false});document.querySelector('.ps02-properties :is(input,button,select):not(:disabled)')?.focus({preventScroll:true});}
 },true);
 document.addEventListener('pointerdown',e=>{const file=document.querySelector('.ps02-file[open]');if(file&&!file.contains(e.target))file.open=false;});
 document.addEventListener('keydown',e=>{const file=document.querySelector('.ps02-file[open]');if(file&&e.key==='Escape'){file.open=false;file.querySelector('summary')?.focus();e.preventDefault();}});
 const obs=new MutationObserver(records=>{if(page!=='photo')return;for(const m of records){if(!m.addedNodes.length)continue;if([...m.addedNodes].some(n=>n.nodeType===1&&(n.matches?.('.ps02-inspector,.qs-studio,.qs-layer-row')||n.querySelector?.('.ps02-inspector')))){ps02RestoreDock();break;}}});
 obs.observe(app,{childList:true,subtree:true});
}

