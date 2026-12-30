/* Compact science tools within a bank manuscript; no alternate drawing model. */
function createBankInkScience(host,ui){
 const {$,run,getSession,getBindings,activeIndex,redraw,history,insertImages,mount}=ui,docs=new WeakSet();
 let selected=null,button=null,editButton=null,saveButton=null,chooser=null,namer=null,snapshot=null;
 const modelOf=(object,session)=>{
  if(object?.resource?.kind!=='vector')return null;
  try{const entry=session.resources.get(object.resource.key),payload=JSON.parse(entry?.data||'null');return ['graph','diagram'].includes(payload?.kind)?payload:null;}catch{return null;}
 };
 let filter='all',pageSelection=[],guide=null,quickBox,paramSelect,input,apply,counts,renamer;
 const rootPrefs=()=>{try{return JSON.parse(localStorage.getItem('qo.ink.science-tools.v1')||'{}')||{};}catch{return {};}};
 const writePrefs=p=>{try{localStorage.setItem('qo.ink.science-tools.v1',JSON.stringify(p));}catch{/* session remains usable if storage is blocked */}};
 const cleanIds=items=>Array.isArray(items)?[...new Set(items.filter(id=>INK_SCIENCE_TOOLS.some(([x])=>x===id)))].slice(0,8):[];
 const uiButton=(caption,attr,value)=>{const b=document.createElement('button');b.type='button';b.textContent=caption;b.dataset[attr]=value;b.dataset.qoCommand=attr==='scienceStar'?'mode':attr==='inkAtlas'||attr==='science'?'launch':'command';return b;};
 const uiOpt=x=>new Option(x.title,x.id);
 function recentObjects(){const s=getSession();if(!s)return [];const out=[],seen=new Set();for(const p of [...s.book.model.pages].reverse())for(const o of [...p.strokes].reverse()){
   if(!o.resource||seen.has(o.resource.key))continue;const data=modelOf(o,s);if(!data)continue;seen.add(o.resource.key);const what=data.kind==='graph'?'График':data.model.find(x=>x.kind==='text'&&x.label?.length>6)?.label||'Схема';
   out.push({object:o,title:what+' · лист '+(1+s.book.model.pages.indexOf(p)),data});if(out.length>=8)return out;
  }return out;}
 function refreshTools(){
  const p=rootPrefs(),favs=cleanIds(p.favorites),rec=cleanIds(p.recent),q=$('ink-science-find').value.trim().toLocaleLowerCase('ru').replace(/ё/g,'е'),list=chooser.querySelector('[data-results]');
  list.replaceChildren();for(const tab of chooser.querySelectorAll('[data-science-filter]')){const on=tab.dataset.scienceFilter===filter;tab.setAttribute('aria-pressed',String(on));tab.tabIndex=on?0:-1;}
  const tools=filter==='recent'?rec.map(id=>INK_SCIENCE_TOOLS.find(t=>t[0]===id)):INK_SCIENCE_TOOLS;
  for(const [id,title,sub,kw] of tools){if(filter==='favorite'&&!favs.includes(id)||!(title+' '+sub+' '+kw).toLocaleLowerCase('ru').replace(/ё/g,'е').includes(q))continue;
   const row=document.createElement('section'),go=uiButton('','science',id),t=document.createElement('b'),s=document.createElement('small');t.textContent=title;s.textContent=sub;go.append(t,s);go.onclick=()=>{chooser.close();run(()=>science(id==='graph'?'graph-quick':id));};
   const star=uiButton(favs.includes(id)?'★':'☆','scienceStar',id);star.title=(favs.includes(id)?'Убрать из избранного: ':'В избранное: ')+title;star.setAttribute('aria-label',star.title);star.setAttribute('aria-pressed',String(favs.includes(id)));star.onclick=()=>{const p=rootPrefs(),ids=cleanIds(p.favorites);p.favorites=ids.includes(id)?ids.filter(k=>k!==id):[...ids,id];writePrefs(p);refreshTools();chooser.querySelector('[data-science-star="'+id+'"]')?.focus();};row.append(go,star);list.append(row);
  }
  if(filter==='recent')for(const [i,obj] of recentObjects().entries()){if(!obj.title.toLowerCase().includes(q))continue;const go=uiButton('Вставить копию: '+obj.title,'recentObject',String(i));go.onclick=()=>{const source=obj.data;chooser.close();run(()=>science('from-recent',null,{copy:source}));};list.append(go);}
  if(!list.children.length){const v=document.createElement('p');v.textContent=q?'Ничего не найдено. Попробуйте «радиус», «график» или «оптика» в атласе.':filter==='favorite'?'Сначала отметьте звёздочкой нужный инструмент во вкладке «Все».':'Использованные инструменты и объекты этой рукописи появятся здесь.';list.append(v);}
 }
 function recent(type){const key=type==='graph-quick'?'graph':type;if(!INK_SCIENCE_TOOLS.some(([x])=>x===key))return;const p=rootPrefs();p.recent=[key,...cleanIds(p.recent).filter(x=>x!==key)].slice(0,8);writePrefs(p);}
 function setControls(){
  const payload=modelOf(selected,getSession()),list=inkScientificControls(payload),last=paramSelect.value;
  quickBox.hidden=!selected||!list.length;if(!quickBox.hidden){paramSelect.replaceChildren(...list.map(uiOpt));if(list.some(v=>v.id===last))paramSelect.value=last;loadParam();}
 }
 function loadParam(){const f=inkScientificControls(modelOf(selected,getSession())).find(v=>v.id===paramSelect.value);if(!f)return;input.min=f.min;input.max=f.max;input.value=Number(f.val.toFixed(5));input.title=f.title;counts.textContent='Диапазон: '+f.min+'…'+f.max+'. Зависимые элементы пересчитываются.';}
 function guidesHTML(){return Object.entries(INK_GUIDES).map(([k,v])=>'<button type="button" data-ink-lesson="'+k+'">'+v[0]+'</button>').join('');}
 function guideView(){
  const box=$('ink-science-coach');if(!box)return;box.hidden=!guide;if(!guide)return;
  const lines=INK_GUIDES[guide.id],n=guide.done?3:guide.step+1,source=guide.done?'Готово':('Шаг '+n+' из '+(guide.id==='geometry'||guide.id==='physics'||guide.id==='stereo'?3:2));
  box.dataset.lesson=guide.id;box.dataset.step=String(guide.done?'done':guide.step);box.querySelector('b').textContent=lines[0]+' · '+source;
  box.querySelector('output').textContent=guide.done?(guide.id==='export'?lines[3]:guide.id==='library'?lines[3]:'Проверено: объект на листе. Результат можно редактировать и сохранить.'):(lines[n]||'Продолжайте на листе.');
  const b=box.querySelector('[data-guide-go]');b.hidden=guide.done;b.textContent=guide.id==='export'?(guide.step?'Открыть экспорт':'Выбрать ручку'):guide.id==='library'?(guide.step?'Изменить копию':'Открыть атлас'):'Открыть построение';
 }
 function guideObject(guide){const s=getSession(),id=guide.object;return id?s?.book.model.pages[activeIndex()]?.strokes.find(v=>v.id===id):null;}
 function geomStage(model){const c=model.filter(x=>x.kind==='circle'&&x.construction?.kind==='circleRadius'&&x.geometryValid!==false);if(!c.length)return 0;
  const byId=new Map(model.map(v=>[v.id,v]));return model.some(o=>o.construction?.kind==='triangle3'&&o.geometryValid!==false&&c.some(circle=>[o.construction.reference,o.construction.other,o.construction.third].every(id=>{const p=byId.get(id);return p?.construction?.kind==='onCircle'&&p.construction.reference===circle.id&&p.geometryValid!==false;})))?2:1;}
 function observeModel(g,m,ev){
  if(g!==guide)return '';if(g.id==='geometry'&&Array.isArray(m))g.step=geomStage(m);
  if(g.id==='stereo'&&Array.isArray(m)){const o=m.find(v=>v.solid?.section);if(o){const p=o.solid,txt=JSON.stringify([p.sectionTilt??54.735610317,p.sectionAzimuth??45,p.sectionOffset??0,p.sectionMode||'',p.sectionPoints||[]]);if(g.plane==null)g.plane=txt;
   const areaOK=!!o.solid.section&&(ev?.sectionArea===undefined?Math.abs(o.solid.sectionOffset||0)<100:ev.sectionArea>1e-8);g.step=txt!==g.plane&&areaOK?2:1;}else{g.step=0;g.plane=null;}}
  if(g.id==='physics'&&ev){if(ev.action==='play'){g.step=1;g.playTime=ev.time;}if(ev.action==='pause'&&g.step===1&&Number.isFinite(ev.time)&&Math.abs(ev.time-g.playTime)>1e-5)g.step=2;}
  guideView();if(g.id==='stereo'&&g.step===0&&ev?.selectedCube)return 'Куб выбран. Включите «Показать плоское сечение» в свойствах.';return INK_GUIDES[g.id][1+g.step];
 }
 function learnAction(){
  const g=guide;if(!g||g.done)return;
  if(g.id==='export'){(g.step?$('ink-science-export'):$('pen'))?.click();return;}
  if(g.id==='library'){if(!g.step)run(()=>science('atlas'));else {const obj=guideObject(g);if(obj)run(()=>science(null,obj));}return;}
  const sess=getSession(),qualifies=m=>Array.isArray(m)&&(g.id==='physics'?m.some(o=>o.physicsRecipe?.v===2&&String(o.physicsRecipe.key).endsWith('04')):g.id==='stereo'&&m.some(o=>o.kind==='solidCube'));
  const ready=['physics','stereo'].includes(g.id)?sess.book.model.pages[activeIndex()]?.strokes.find(o=>qualifies(modelOf(o,sess)?.model)):null;
  const figure=!ready&&['physics','stereo'].includes(g.id)?sess.figures?.find(f=>f.kind==='diagram'&&qualifies(f.value)):null;
  const existing=guideObject(g)||ready;run(()=>science(g.id==='geometry'?'circle':g.id,existing,{teach:g,seed:figure?.value}));
 }
 function beginGuide(id){if(!Object.hasOwn(INK_GUIDES,id)||!getSession())return;
  guide={id,step:0,done:false,object:null,initial:new Set(getSession().book.model.pages.flatMap(p=>p.strokes.map(o=>o.id)))};guideView();learnAction();
 }
 function recordScience(type,object,changed){
  const g=guide;if(!g||g.done||!object)return;
  if(g.id==='library'){if(type==='atlas'&&!g.step){g.object=object.id;g.step=1;}else if(g.step===1&&changed&&g.object===object.id)g.done=true;}
  else if(['geometry','physics','stereo'].includes(g.id)&&g.pending===true){g.object=object.id;if(g.step===2)g.done=true;g.pending=false;}
  guideView();
 }
 async function science(type,object=null,options={}){
  const s=getSession(),i=activeIndex(),pg=s?.book.model.pages[i];if(!pg)return;
  const old=object&&pg.strokes.find(x=>x.id===object.id);if(object&&!old)return;
  const prior=old&&modelOf(old,s);if(old&&!prior)return;
  const g=options.teach;if(g)g.pending=true;
  let accepted=false;const restoreWriting=ui.captureWritingChoice?.();
  async function accept(entries,context){
   if(accepted)return;
   if(!entries?.length)return;
   if(getSession()!==s)throw Error('Исходная рукопись изменилась. Изменения не применены.');
   const index=s.book.model.pages.findIndex(p=>p.id===pg.id);
   if(index<0)throw Error('Исходный лист удалён.');
   if(type==='direct'&&prior?.kind==='diagram'){const next=JSON.parse(entries[0].data).model,invalid=new Set(prior.model.filter(v=>v.geometryValid===false).map(v=>v.id));if(next.some(v=>v.geometryValid===false&&!invalid.has(v.id)))throw Error('При таком значении зависимое построение становится неопределённым. Лист не изменён.');}
   const rollback={model:s.book.model,past:[...s.book.past],future:[...s.book.future]};
   try{
    if(!old){await insertImages(entries,index,(type==='atlas'||type?.startsWith('preset:'))?ui.atlasPoint(s,index,entries[0]):undefined);if(context?.fromExit)restoreWriting?.();recent(type);recordScience(type,selected,false);accepted=true;return;}
    const current=s.book.model.pages[index].strokes.find(x=>x.id===old.id);
    if(!current||JSON.stringify(current)!==JSON.stringify(old))throw Error('Исходный объект изменился. Правки сохранены в редакторе.');
    const entry=entries[0],ref=entry.ref;if(ref.key===old.resource.key){recordScience(type,old,false);accepted=true;return;}
    const crop=old.crop,ratio=ref.width*(crop.right-crop.left)/(ref.height*(crop.bottom-crop.top));
    const width=Math.min(old.width,old.height*ratio),height=width/ratio;
    const next=QuantumInkImages.validate({...old,resource:ref,width,height,x:old.x+(old.width-width)/2,y:old.y+(old.height-height)/2},host.paper||{width:210,height:297});
    if(!s.resources.has(ref.key))s.resources.set(ref.key,QuantumInkImageView.prepare(entry,host.images.renderVector));
    s.book.editPage(pg.id,p=>({...p,strokes:p.strokes.map(x=>x.id===old.id?next:x)}));
    await redraw();mount(index);getBindings()[index]?.selection.selectIds([old.id]);history();recordScience(type,next,true);accepted=true;
   }catch(error){
    if(s.book.model!==rollback.model){Object.assign(s.book,rollback);try{await redraw();history();}catch{}}
    throw error;
   }
  }
  const entries=options.copy?[await host.images.stageVector(options.copy.kind,options.copy.model)]:
   g?await host.science('guided-editor',{tool:type,previous:prior?.model||options.seed||null,observe:(model,event)=>observeModel(g,model,event)},accept):await host.science(prior?.kind||type,prior?.model,accept);
  if(!accepted&&entries?.length)await accept(entries);
  if(!accepted&&g)g.pending=false;
 }
 function shortcut(e){
  if(e.defaultPrevented||e.isComposing||e.repeat||!getSession()||document.body.inert||document.querySelector('dialog[open]')||
   !e.shiftKey||e.ctrlKey||e.metaKey||e.altKey||!['KeyG','KeyD'].includes(e.code)||
   e.target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=textbox]'))return;
  e.preventDefault();e.stopPropagation();run(()=>science(e.code==='KeyG'?'graph-quick':'diagram'));
 }
 function bind(){
  for(const doc of [document,getSession()?.doc])if(doc&&!docs.has(doc)){docs.add(doc);doc.addEventListener('keydown',shortcut,true);}
  if(button)return;
  button=document.createElement('button');button.type='button';button.id='ink-bank-science';button.dataset.qoCommand='tool';button.title='Научные инструменты';button.setAttribute('aria-label',button.title);button.setAttribute('aria-haspopup','dialog');
  button.innerHTML='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 3v17h17M6 17c3-10 5 0 8-7s5-5 7-5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="14" cy="10" r="1.5" fill="currentColor"/></svg>';
  if($('ink-construction-group'))$('ink-construction-group').append(button);else ($('ink-equation')||$('select')).after(button);
  editButton=document.createElement('button');editButton.type='button';editButton.id='ink-bank-edit-science';editButton.dataset.qoCommand='launch';editButton.textContent='Полный редактор…';editButton.hidden=true;
  saveButton=document.createElement('button');saveButton.type='button';saveButton.id='ink-bank-template';saveButton.dataset.qoCommand='command';saveButton.textContent='В банк иллюстраций…';saveButton.hidden=true;
  $('image-properties').prepend(editButton,saveButton);editButton.onclick=()=>run(()=>science(null,selected));
  chooser=document.createElement('dialog');chooser.id='ink-bank-science-choice';chooser.setAttribute('aria-labelledby','ink-science-choose-title');
  chooser.innerHTML='<header><small>QUANTUM INK / НАУЧНЫЕ ИНСТРУМЕНТЫ</small><strong id="ink-science-choose-title">Вставить в решение</strong><p>Выберите готовую модель или начните построение с чистого листа.</p></header><label class="sci-search">Найти инструмент<input type="search" id="ink-science-find" autocomplete="off" placeholder="Например, радиус или график"></label><nav aria-label="Инструменты" data-qo-command-group="modes"><button type="button" data-qo-command="mode" data-science-filter="all">Все</button><button type="button" data-qo-command="mode" data-science-filter="favorite">★ Избранные</button><button type="button" data-qo-command="mode" data-science-filter="recent">Недавние</button></nav><section data-results></section><footer><button type="button" data-science="guide">Как это сделать?</button><button type="button" data-qo-command="command" data-close>Закрыть</button></footer><details id="ink-science-lessons" hidden><summary>Практика на листе</summary>'+guidesHTML()+'</details>';
  document.body.append(chooser);button.onclick=()=>{filter='all';$('ink-science-find').value='';refreshTools();chooser.showModal();$('ink-science-find').focus();};
  button.dataset.inkScienceLaunch='';
  chooser.querySelector('[data-close]').onclick=()=>chooser.close();$('ink-science-find').oninput=refreshTools;
  // One selected filter, one Tab stop; support arrows and both ends. The native
  // button still handles Space/Enter, and text input keeps its native arrow keys.
  const filters=chooser.querySelector('nav[data-qo-command-group=modes]');
  filters.onkeydown=e=>{const tabs=[...filters.querySelectorAll('[data-science-filter]')],i=tabs.indexOf(e.target);if(i<0||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();
   const j=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;tabs[j].click();tabs[j].focus();};
  for(const tab of chooser.querySelectorAll('[data-science-filter]'))tab.onclick=()=>{filter=tab.dataset.scienceFilter;refreshTools();};
  chooser.querySelector('[data-science=guide]').onclick=()=>{const l=$('ink-science-lessons');l.hidden=false;l.open=!l.open;if(l.open)l.querySelector('button').focus();};
  for(const b of chooser.querySelectorAll('[data-ink-lesson]'))b.onclick=()=>{chooser.close();beginGuide(b.dataset.inkLesson);};
  const cb=document.createElement('section');cb.id='ink-science-coach';cb.hidden=true;cb.innerHTML='<b></b><output role="status" aria-live="polite"></output><button type="button" data-guide-go>К действию</button><button type="button" data-guide-close aria-label="Закрыть подсказку">×</button>';$('workspace').before(cb);cb.querySelector('[data-guide-go]').onclick=learnAction;cb.querySelector('[data-guide-close]').onclick=()=>{guide=null;guideView();};
  window.addEventListener('qo-ink-guide-start',e=>beginGuide(e.detail?.scenario));
  window.addEventListener('qo-ink-exported',()=>{if(guide?.id==='export'&&guide.step===1){guide.done=true;guideView();}});
  quickBox=document.createElement('section');quickBox.id='ink-science-quick';quickBox.hidden=true;quickBox.innerHTML='<b>Быстрая правка на листе</b><label>Что изменить<select id="ink-science-param"></select></label><div><input id="ink-science-value" type="number" step="any" aria-label="Значение параметра"><button type="button" id="ink-science-apply" data-qo-command="primary">Применить</button></div><small role="status"></small>';$('image-properties').prepend(quickBox);paramSelect=$('ink-science-param');input=$('ink-science-value');apply=$('ink-science-apply');counts=quickBox.querySelector('small');paramSelect.onchange=loadParam;
  apply.onclick=()=>{if(!selected||!input.reportValidity()||input.value.trim()==='')return;const payload=modelOf(selected,getSession());if(!payload)return;const m=inkScientificUpdate(payload,paramSelect.value,input.valueAsNumber);run(()=>science('direct',selected,{copy:{kind:payload.kind,model:m}}));};
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();apply.click();}};
  const stack=$('ink-stack');if(stack){renamer=document.createElement('form');renamer.id='ink-stack-name';renamer.innerHTML='<label>Название слоя или группы<input name="label" maxlength="60" autocomplete="off" placeholder="Например, Векторы сил"></label><button type="submit">Назвать</button><small role="status"></small>';stack.append(renamer);
   renamer.onsubmit=e=>{e.preventDefault();const s=getSession(),i=activeIndex(),pg=s?.book.model.pages[i],ids=pageSelection;const h=ids[0],isGroup=h?.groupId&&ids.every(v=>v.groupId===h.groupId);if(!pg||!ids.length||ids.length>1&&!isGroup)return;
    const prefix=isGroup?'g:':'o:',key=prefix+(isGroup?h.groupId:h.id),label=renamer.elements.label.value.trim().slice(0,60);if(!label||/[\u0000-\u001f]/.test(label))return;
    if(pg.inkStackNames?.[key]===label)return;
    const names=Object.fromEntries(Object.entries(pg.inkStackNames||{}).filter(([k])=>pg.strokes.some(v=>k==='o:'+v.id||v.groupId&&k==='g:'+v.groupId)));if(Object.keys(names).length>=256&&!Object.hasOwn(names,key)){renamer.querySelector('small').textContent='Лимит: 256 названий на лист.';return;}
    names[key]=label;s.book.editPage(pg.id,p=>({...p,inkStackNames:names}),3);history();renamer.querySelector('small').textContent='Название сохранено в рукописи.';
   };}
  namer=document.createElement('dialog');namer.id='ink-template-name';namer.setAttribute('aria-labelledby','ink-template-title');
  namer.innerHTML='<form><strong id="ink-template-title">Сохранить шаблон</strong><p>В банк иллюстраций попадёт независимая редактируемая копия.</p><label>Название<input name="title" maxlength="160" required autocomplete="off"></label><p data-note role="status" aria-live="polite"></p><footer><button type="button" data-cancel>Отмена</button><button type="submit">Сохранить</button></footer></form>';
  document.body.append(namer);const form=namer.querySelector('form'),nameInput=form.elements.title,note=form.querySelector('[data-note]'),ok=form.querySelector('[type=submit]'),cancel=form.querySelector('[data-cancel]');let pending=false;
  saveButton.onclick=()=>{const sess=getSession(),model=modelOf(selected,sess);if(!model)return;snapshot={session:sess,key:selected.resource.key,model};nameInput.value=model.kind==='graph'?'График функции':'Научная схема';note.textContent='';namer.showModal();nameInput.select();};
  cancel.onclick=()=>{if(!pending)namer.close();};namer.oncancel=e=>{if(pending)e.preventDefault();};namer.onclose=()=>{snapshot=null;};
  form.onsubmit=async e=>{e.preventDefault();if(!snapshot||pending||snapshot.session!==getSession()||snapshot.key!==selected?.resource.key)return;
   if(!nameInput.value.trim()){note.textContent='Введите название шаблона.';return;}pending=true;ok.disabled=cancel.disabled=nameInput.disabled=true;
   try{const result=await host.science('save-template',{...snapshot.model,title:nameInput.value.trim()});if(!namer.isConnected)return;
    if(result?.added){namer.close();const msg=$('message');if(msg)msg.textContent='Шаблон сохранён в банк иллюстраций.';}
    else note.textContent='Такая модель уже есть в банке или была удалена. Существующая запись не изменена.';
   }catch(err){note.textContent=err.message||'Не удалось сохранить шаблон';}finally{pending=false;ok.disabled=cancel.disabled=nameInput.disabled=false;}
  };button.dataset.ready='true';
 }
 function sync(items){if(!editButton)return;selected=items.length===1&&modelOf(items[0],getSession())?items[0]:null;editButton.hidden=saveButton.hidden=!selected;pageSelection=items;if(quickBox)setControls();if(renamer){const group=items[0]?.groupId&&items.every(v=>v.groupId===items[0].groupId),key=group?'g:'+items[0].groupId:items.length===1?'o:'+items[0].id:'';renamer.hidden=!key;if(key&&document.activeElement!==renamer.elements.label){renamer.elements.label.value=getSession()?.book.model.pages[activeIndex()]?.inkStackNames?.[key]||'';}}if(guide?.id==='export'&&!guide.done){guide.step=Number(getSession().book.model.pages.some(p=>p.strokes.some(o=>o.tool!=='image'&&!guide.initial.has(o.id))));guideView();}}
 return {bind,sync,launch:key=>run(()=>science(key==='graph'?'graph-quick':key))};
}
// Small native parameter inspector. Keys refer to stable construction IDs, never
// an index. Do not offer arbitrary drag of a cropped/rotated SVG or detach a
// computed node from its dependencies. The parent stages a new validated resource.
function inkScientificControls(payload){
 if(!payload)return [];
 const arr=[],add=(id,title,val,min,max)=>{if(Number.isFinite(val)&&Number.isFinite(min)&&Number.isFinite(max))arr.push({id,title,val,min,max});};
 if(payload.kind==='graph'){
  const g=payload.model,pro=g.study?.pro;if(pro){
   add('a','Параметр a',pro.a,pro.min,pro.max);
   for(const k of ['b','c','d']){const f=pro.lab?.params?.[k];if(f)add(k,'Параметр '+k,f.value,f.min,f.max);}
  }else if(g.curveFamily==='quadratic'){for(const k of ['a','b','c'])add('curve:'+k,'Коэффициент '+k,g.curve[k],-1000,1000);}
  return arr;
 }
 const model=payload.model;if(!Array.isArray(model)||model.some(v=>v.physicsRecipe))return [];
 for(const o of model){if(!o.id||o.fixed||o.geometryValid===false)continue;
  const name=o.label||String(1+model.indexOf(o));
  if(o.construction?.kind==='circleRadius')add('r:'+o.id,'Окружность '+name+' · радиус',o.construction.radius,1,2000);
  if(o.kind==='point'&&!o.construction){add('x:'+o.id,'Точка '+name+' · X',o.x,0,520);add('y:'+o.id,'Точка '+name+' · Y',o.y,0,320);}
  if(o.kind==='point'&&o.construction?.kind==='onCircle')add('t:'+o.id,'Точка '+name+' · угол на окружности, °',o.construction.t*180/Math.PI,-36000,36000);
 }
 return arr.sort((a,b)=>Number(b.id.startsWith('r:'))-Number(a.id.startsWith('r:')));
}
function inkScientificUpdate(payload,id,n){
 const f=inkScientificControls(payload).find(v=>v.id===id);
 if(!f||!Number.isFinite(n)||n<f.min||n>f.max)throw Error('Проверьте допустимый диапазон параметра.');
 const m=structuredClone(payload.model),sep=id.indexOf(':'),k=sep<0?id:id.slice(0,sep),arg=sep<0?'':id.slice(sep+1);
 if(payload.kind==='graph'){if(k==='curve')m.curve[arg]=n;else if(k==='a')m.study.pro.a=n;else m.study.pro.lab.params[k].value=n;}
 else{const o=m.find(v=>v.id===arg);if(k==='r')o.construction.radius=n;else if(k==='t')o.construction.t=n*Math.PI/180;else{o[k]=n;o[k+'2']=n;}}
 return m;
}
const INK_SCIENCE_TOOLS=[
 ['circle','Окружность','Центр и радиус · связанные точки','радиус круг планиметрия'],
 ['triangle','Треугольник','По трём вершинам · привязка к окружности','планиметрия фигура'],
 ['graph','График функции','Выражение, параметры и таблица','функция парабола формула shift g'],
 ['physics','Физическая модель','Бросок тела · время, скорость и энергия','симуляция время движение лаборатория'],
 ['stereo','Сечение куба','Пространственное тело и секущая плоскость','стереометрия 3d диагональ куб'],
 ['atlas','Научный атлас','Готовые редактируемые модели по темам','иллюстрации физика математика каталог'],
 ['library','Мой банк иллюстраций','Сохранённые шаблоны и собственные копии','мои шаблоны каталог'],
 ['diagram','Профессиональный редактор','Полный набор геометрии и физики','схема чертёж shift d']
];
const INK_GUIDES={
 geometry:['Вписанный треугольник','Укажите центр, затем точку на расстоянии радиуса.','Выберите «Три вершины» в связанных построениях и отметьте три разных места на окружности. Вершины привяжутся к ободу.','Треугольник действительно вписан. Нажмите «Применить», чтобы вставить его на лист.'],
 library:['Своя версия иллюстрации','Выберите иллюстрацию в научном атласе и вставьте её в решение.','На листе измените доступный параметр в «Быстрой правке» или нажмите «Полный редактор» и измените подпись, форму или цвет.','Копия изменена. Исходная иллюстрация в атласе не менялась.'],
 physics:['Остановить движение','Нажмите «Воспроизвести». На графике и схеме изменится время.','Дождитесь движения, затем нажмите «Пауза».','Модель остановлена в выбранный момент. Нажмите «Применить», чтобы перенести кадр на лист.'],
 stereo:['Сечение куба','Выделите куб на холсте. В свойствах включите «Показать плоское сечение».','Измените наклон, азимут или смещение плоскости так, чтобы сечение оставалось непустым.','Сечение изменилось. Нажмите «Применить», чтобы вставить его на лист.'],
 export:['Свой лист решения','Выберите цвет или инструмент и нарисуйте на листе собственную линию.','Откройте «Экспорт», проверьте предпросмотр и сохраните один лист как PDF или PNG.','Экспорт готов. Рукопись остаётся редактируемой.']
};
