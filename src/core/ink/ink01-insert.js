/* Searchable Ink insert palette. UI preferences are not document mutations. */
(() => {
 'use strict';
 let ui={},app={},dialog,body,input,back,title,pinBox,crumb,focusBefore,hint,armed=null,hit=null;
 let state={group:'frequent',section:'',q:'',scroll:0},stack=[];
 const named={frequent:'Частые',recent:'Недавние',favorite:'Избранное','2d':'2D','3d':'3D',construction:'Построения',formula:'Формулы',graph:'Графики',physics:'Физика',images:'Изображения'};
 const prefs=()=>{try{return JSON.parse(localStorage.getItem('qo.ink.insert.v1')||'{}')||{};}catch{return {};}};
 const save=p=>{try{localStorage.setItem('qo.ink.insert.v1',JSON.stringify(p));}catch{}};
 const ids=k=>Array.from(new Set(Array.isArray(prefs()[k])?prefs()[k]:[])).filter(x=>typeof x==='string').slice(0,100);
 const pinned=()=>prefs().series===true;
 const snapState={objects:prefs().snapObjects!==false,grid:prefs().snapGrid===true};
 const sizing={length:Math.max(0,Math.min(200,Number(prefs().guideLength)||0)),step:[5,15,30,45].includes(prefs().guideStep)?prefs().guideStep:15};
 const key=e=>e.group+':'+e.id;
 const text=(tag,s,cls)=>Object.assign(document.createElement(tag),{textContent:s,className:cls||''});
 const button=(s,fn,cls)=>{const b=text('button',s,cls);b.type='button';b.onclick=fn;return b;};
 const extra=[
 ['formula','equation','Формула','ƒx','уравнение формула дробь корень'],
 ['graph','graph','График функции','∿','графики координаты парабола'],
 ['images','file','Изображение из файла','▧','фото картинка вставить'],
 ['images','library','Мои иллюстрации','▤','банк личные иллюстрации'],
 ['images','atlas','Научный атлас','◎','наука модели атлас']
 ].map(([group,id,name,sign,keywords])=>({group,id,name,sign,keywords,action:true,section:named[group]}));
 const presets=[
  ['graph','unit-circle','Единичная окружность с проекциями','тригонометрия координаты синус косинус'],
  ['graph','vector-components','Вектор с компонентами','векторы координаты проекции'],
  ['graph','parabola-vertex','Парабола с отмеченной вершиной','график квадратичная функция экстремум вершина'],
  ['physics','slope','Наклонная плоскость с силами','динамика трение механика'],
  ['physics','block','Блок с нитью и грузами','машина атвуда динамика механика'],
  ['physics','spring','Пружина с грузом','закон гука равновесие упругость'],
  ['physics','lens','Собирающая линза с главными лучами','оптика фокусы линза изображение']
 ].map(([group,id,name,keywords])=>({group,id,name,keywords,section:group==='physics'?'Готовые научные модели':'Координаты и функции',preset:true,action:true}));
 const thumbnails=new Map();
 function entries(){const shapes=globalThis.QuantumInkGeometry2D?.entries()||[];const guides=[['ruler','Линейка','line'],['protractor','Транспортир','line'],['compass','Циркуль','circle']].map(([id,name,shape])=>({...shapes.find(s=>s.id===shape),id,name,group:'construction',section:'Измерительные инструменты',guide:id,keywords:'длина радиус шаг угол направляющая',frequent:false}));return [...shapes,...guides,...(globalThis.QuantumInkSolids?.entries()||[]),...presets,...extra];}
 function note(msg){if(!hint){hint=text('div','','ink01-insert-hint');hint.setAttribute('role','status');document.body.append(hint);}hint.textContent=msg||'';hint.hidden=!msg;}
 function cancel(){armed=null;hit=null;note('');}
 function complete(entry){hit=null;const p=prefs(),id=key(entry);save({...p,recent:[id,...ids('recent').filter(t=>t!==id)].slice(0,18)});if(!pinned()||entry.action){cancel();ui.restorePen?.();}else{armed=entry;showStep(0);}}
 function showStep(index=0){if(!armed)return;note(armed.name+' · '+((armed.steps>=3&&armed.instructions?.[index])||(armed.guide==='compass'?'Укажите центр и протяните радиус':armed.guide?'Укажите начало и протяните направление':'Коснитесь листа или протяните рамку'))+(pinned()?' · серия':'')+' · Esc: отмена');}
 function external(e){const release=()=>{const p=prefs();save({...p,recent:[key(e),...ids('recent').filter(k=>k!==key(e))].slice(0,18)});};const select=document.getElementById('ink-insert');
  if(e.preset){if(app.science?.('preset:'+e.id)){release();return true;}note('Научная модель недоступна в этой рабочей области.');return false;}
  if(e.id==='equation'||e.id==='file'){const t=document.getElementById(e.id==='file'?'image-picker':'ink-equation');if(t){t.click();release();return true;}}
  else if(select&&[...select.options].some(o=>o.value===e.id)){select.value=e.id;select.dispatchEvent(new Event('change',{bubbles:true}));release();return true;}
  else if(app.science?.(e.id)){release();return true;}
  note('Этот источник недоступен в текущем рабочем пространстве.');return false;
 }
 function select(e,auto=false){dialog?.close();armed=e;hit=null;if(e.action){cancel();external(e);return;}
  if(e.attachTriangle&&app.attach?.(e)){complete(e);return;}
  ui.activate?.();if(auto){if(app.auto?.(e)){complete(e);return;}note(e.name+' · Свободного места не найдено. Укажите место вручную или добавьте лист.');return;}showStep();
 }
 function navigate(next){state.scroll=body.scrollTop;stack.push({...state});state={group:next.group||state.group,section:next.section||'',q:'',scroll:0};render();}
 function row(e){const card=text('div','','ink01-insert-card'),main=button('',()=>select(e),'ink01-insert-pick'),icon=text('span','','ink01-insert-icon'),id=key(e);main.dataset.ink01Entry=id;const thumb=e.thumbnail||e.svg;if(e.guide){const paths={ruler:'M7 33L48 7L55 18L14 44ZM17 28l4 5m3-10l4 5m4-10l4 5m4-9l4 5',protractor:'M6 38A26 26 0 0 1 58 38ZM14 38a18 18 0 0 1 36 0M32 13v6M17 20l4 5m26-5l-4 5',compass:'M18 42l13-31h4l13 31M26 26l15 3M30 7a3 3 0 1 0 6 0a3 3 0 1 0 -6 0'};icon.innerHTML='<svg viewBox="0 0 64 48" aria-hidden="true"><path d="'+paths[e.guide]+'" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/></svg>';}else if(e.preset){let src=thumbnails.get(e.id);if(!src){try{const xml=app.preview?.(e.id);if(xml){src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);thumbnails.set(e.id,src);}}catch{/* keep accessible label even if a source preview is unavailable */}}
   if(src){const img=document.createElement('img');img.src=src;img.alt='';icon.append(img);}else icon.textContent='◇';
  }else if(thumb)icon.innerHTML=thumb();else icon.textContent=e.sign;
  main.append(icon,text('span',e.name,'ink01-card-name'),text('small',e.action?'Вставить':e.guide?'Построить':'Указать место','ink01-card-mode'));main.title=e.name+(e.action?' · Вставить модель':e.guide?' · Точное построение':' · Указать место на листе');const star=button(ids('favorite').includes(id)?'★':'☆',()=>{const old=ids('favorite'),p=prefs(),was=old.includes(id);save({...p,favorite:was?old.filter(v=>v!==id):[...old,id]});state.scroll=body.scrollTop;render();[...body.querySelectorAll('[data-ink01-star]')].find(x=>x.dataset.ink01Star===id)?.focus({preventScroll:true});},'ink01-star');star.dataset.ink01Star=id;star.setAttribute('aria-label',(ids('favorite').includes(id)?'Убрать из избранного: ':'В избранное: ')+e.name);star.setAttribute('aria-pressed',String(ids('favorite').includes(id)));const commands=text('div','','ink01-card-actions');commands.append(star);card.append(main,commands);if(!e.action&&!e.guide){const place=button('Свободное место',()=>select(e,true),'ink01-auto');place.title='На свободное место: '+e.name;place.setAttribute('aria-label',place.title);place.dataset.ink01Auto=id;commands.append(place);}return card;
 }
 const normalized=s=>String(s||'').toLowerCase().replace(/ё/g,'е');
 function render(){if(!dialog)return;const all=entries(),q=normalized(state.q.trim()),g=state.group,section=state.section;
  if(input.value!==state.q)input.value=state.q;back.hidden=!stack.length;title.textContent=section||named[g];crumb.textContent=q?'Поиск по всей библиотеке':section?named[g]:'Каталог вставки';
  for(const b of dialog.querySelectorAll('[data-ink01-category]'))b.setAttribute('aria-pressed',String(b.dataset.ink01Category===g&&!q));
  const order=g==='favorite'||g==='recent'?ids(g):null;
  const list=q?all.filter(e=>normalized([e.name,e.keywords,e.section,named[e.group]].join(' ')).includes(q)):
   order?order.map(k=>all.find(e=>key(e)===k)).filter(Boolean):all.filter(e=>(g==='frequent'?e.frequent:e.group===g)&&(!section||e.section===section));
  body.replaceChildren();let gs=new Map();for(const e of list){const k=q?'Результаты':order||g==='frequent'?named[g]:e.section||named[e.group];if(!gs.has(k))gs.set(k,[]);gs.get(k).push(e);}
  if(!list.length){const empty=text('section','','ink01-empty');empty.append(text('h3',q?'Ничего не найдено':g==='favorite'?'Нет избранных фигур':'Нет недавних вставок'),text('p',q?'Попробуйте другое название.':g==='favorite'?'Отмечайте фигуры звёздочкой рядом с названием.':'Здесь появятся вставленные объекты.'),button('К частым инструментам',()=>navigate({group:'frequent'}),'ink01-empty-link'));body.append(empty);}
  for(const [name,items] of gs){const sec=text('section',''),h=text('header','');h.append(text('h3',name));const fold=!q&&!order&&g!=='frequent'&&!section&&items.length>8;if(fold)h.append(button('Показать все ('+items.length+')',()=>navigate({section:name})));sec.append(h);const grid=text('div','','ink01-insert-grid');(fold?items.slice(0,8):items).forEach(e=>grid.append(row(e)));sec.append(grid);body.append(sec);}body.scrollTop=state.scroll;
 }
 function init(){if(dialog)return;dialog=text('dialog','','ink01-catalog');dialog.id='ink01-catalog';dialog.setAttribute('aria-label','Вставить на лист');const top=text('header','','ink01-catalog-top');const label=text('div','');crumb=text('small','Каталог вставки');title=text('h2','Вставить на лист');label.append(crumb,title);back=button('← Назад',()=>{if(stack.length){state=stack.pop();render();}});const close=button('Закрыть',()=>dialog.close());top.append(back,label);
 if(document.getElementById('ink-bank-atlas')){
  const atlas=button('Научный атлас',()=>{dialog.close();document.getElementById('ink-bank-atlas')?.click();},'ink01-atlas-shortcut');
  atlas.dataset.qoCommand='launch';atlas.setAttribute('aria-haspopup','dialog');atlas.title='Вставить редактируемую модель из научного атласа';top.append(atlas);
 }
 top.append(close);
  input=document.createElement('input');input.type='search';input.placeholder='Поиск фигуры, инструмента, построения';input.setAttribute('aria-label',input.placeholder);input.oninput=()=>{state.q=input.value;state.scroll=0;render();};const cats=text('nav','','ink01-categories');cats.setAttribute('aria-label','Категории вставки');for(const [id,n] of Object.entries(named)){const b=button(n,()=>{if(state.group!==id||state.section||state.q)navigate({group:id});});b.dataset.ink01Category=id;cats.append(b);}
  body=text('div','','ink01-catalog-body');const foot=text('footer','');pinBox=document.createElement('input');pinBox.type='checkbox';pinBox.onchange=()=>save({...prefs(),series:pinBox.checked});const l=text('label','');l.append(pinBox,document.createTextNode('Серия вставок'));const toggles=text('details','','ink01-insert-settings'),panel=text('div','','ink01-settings-panel');toggles.append(text('summary','Привязки'),panel);for(const [id,n] of [['objects','Точки, середины и центры'],['grid','Сетка 5 мм']]){const cl=text('label',''),ch=document.createElement('input');ch.type='checkbox';ch.checked=snapState[id];ch.dataset.ink01Snap=id;ch.onchange=()=>{snapState[id]=ch.checked;save({...prefs(),[id==='grid'?'snapGrid':'snapObjects']:ch.checked});};cl.append(ch,document.createTextNode(n));panel.append(cl);}const measure=text('div','','ink01-measures');let cap=text('label','Длина или радиус, мм (0: свободно)'),n=document.createElement('input');Object.assign(n,{type:'number',min:'0',max:'200',step:'.1',value:sizing.length});n.dataset.ink01Guide='length';n.onchange=ev=>{const input=ev.currentTarget;if(input.checkValidity()){sizing.length=input.valueAsNumber||0;save({...prefs(),guideLength:sizing.length});}};cap.append(n);measure.append(cap);cap=text('label','Шаг транспортира');n=document.createElement('select');[5,15,30,45].forEach(v=>n.add(new Option(v+'°',v)));n.value=sizing.step;n.dataset.ink01Guide='step';n.onchange=()=>{sizing.step=Number(n.value);save({...prefs(),guideStep:sizing.step});};cap.append(n);measure.append(cap);panel.append(measure);foot.append(l,toggles,text('small','Выберите место на листе или вставьте в свободную область'));dialog.append(top,input,cats,body,foot);document.body.append(dialog);dialog.addEventListener('close',()=>focusBefore?.isConnected&&focusBefore.focus({preventScroll:true}));}
 function open(group){init();focusBefore=document.activeElement;state.scroll=body.scrollTop;if(named[group]){stack=[];state={group,section:'',q:'',scroll:0};}pinBox.checked=pinned();render();if(!dialog.open)dialog.showModal();input.focus();}
 function inspector(list,change){const opts=document.getElementById('options');if(!opts)return;let host=document.getElementById('ink01-geometry-inspector');if(!host){host=text('section','','ink01-geometry-inspector');host.id='ink01-geometry-inspector';opts.prepend(host);}const s=list?.length===1?list[0]:null;host.hidden=!s||!['solid3d','geometry2d'].includes(s.kind);opts.classList.toggle('ink02-solid-selected',!host.hidden&&s.kind==='solid3d');if(host.hidden){host.replaceChildren();delete host.dataset.model;return;}
  const snapshot=JSON.stringify(s);if(host.dataset.model===snapshot)return;host.dataset.model=snapshot;
  // Preserve focus and pointer destinations when changing a value; identical
  // structures update controls in place rather than replacing an entire panel.
  const destination=host,content=text('div','','ink02-typed-content');
  const focusKey=el=>el?.dataset.inkSolid||el?.dataset.inkSolidStyle||el?.dataset.inkSolidView||el?.dataset.ink01Geom||el?.dataset.ink01Style;
  const publish=()=>{const old=destination.firstElementChild,next=content,active=document.activeElement,focus=destination.contains(active)?focusKey(active):null;
   const signature=n=>{if(!n)return '';return JSON.stringify([...n.querySelectorAll('input,select,button,output')].map(e=>[e.tagName,e.type,focusKey(e),e.tagName==='BUTTON'?e.textContent:'',e.tagName==='SELECT'?[...e.options].map(o=>[o.value,o.textContent]):null]));};
   if(old&&old.dataset.objectId===s.id&&signature(old)===signature(next)){
    const before=[...old.querySelectorAll('input,select,button,output')],after=[...next.querySelectorAll('input,select,button,output')];for(let i=0;i<before.length;i++){const a=before[i],b=after[i];a.disabled=b.disabled;if(a.type==='checkbox')a.checked=b.checked;else if(a.matches('input,select')&&a!==active)a.value=b.value;else if(a.matches('output'))a.value=b.value;if(b.hasAttribute('aria-pressed'))a.setAttribute('aria-pressed',b.getAttribute('aria-pressed'));}
   }else{next.dataset.objectId=s.id;destination.replaceChildren(next);if(focus)[...next.querySelectorAll('input,select,button')].find(e=>focusKey(e)===focus)?.focus({preventScroll:true});}
  };
  host=content;
  if(s.kind==='solid3d'){const el=globalThis.QuantumInkSolids?.inspector(s,change,host);if(el)host.append(el);publish();return;}
  const G=globalThis.QuantumInkGeometry2D,g=s.geom;host.append(text('h3',G.definitions.find(d=>d[0]===g.type)?.[1]||'Фигура'));function field(k,name,val,num,min,max){const l=text('label',name),i=document.createElement('input');i.type=num?'number':'text';i.value=val;i.dataset.ink01Geom=k;if(num){i.step='any';i.min=min;i.max=max;}i.onchange=()=>{if(i.checkValidity())change('geom:'+k,num?i.valueAsNumber:i.value);};l.append(i);host.append(l);}
  if(G.frameTypes.includes(g.type)){const f=G.frame(s.points);field('width','Ширина, мм',+f.w.toFixed(2),true,.1,1200);field('height','Высота, мм',+f.h.toFixed(2),true,.1,1200);}
  if(g.type==='polygon'){const add=button('Добавить вершину',()=>change('geom:vertex-add',true)),drop=button('Убрать последнюю вершину',()=>change('geom:vertex-drop',true));add.disabled=s.points.length>=16;drop.disabled=s.points.length<=3;host.append(add,drop);}
  if(g.type==='regular')field('sides','Число вершин',g.sides,true,3,16);if(['sector','segment','arcAngle','angle','sharedAngles'].includes(g.type))field('angle',g.type==='sharedAngles'?'Центральный угол, °':'Угол, °',g.angle,true,1,359);if(g.type==='trapezoidMid')field('inner','Доля верхнего основания',g.inner,true,.1,.95);if(g.type==='ring')field('inner','Доля внутреннего радиуса',g.inner,true,.1,.95);if(g.type==='callout')field('caption','Подпись',g.caption);
  const paint=text('details','');paint.append(text('summary','Линия и заливка'));
  const lineField=(label,i,key,convert)=>{const l=text('label',label);i.dataset.ink01Style=key;i.onchange=()=>{if(i.checkValidity())change(key,convert(i));};l.append(i);paint.append(l);};
  const opacity=document.createElement('input');Object.assign(opacity,{type:'number',min:'0.05',max:'1',step:'.05',value:s.opacity});lineField('Непрозрачность',opacity,'opacity',i=>i.valueAsNumber);
  if(G.closed(s)){const fill=document.createElement('input');fill.type='color';fill.value=s.fill||s.color;lineField('Заливка',fill,'fill',i=>i.value);
  const none=button('Без заливки',()=>change('fill',null));paint.append(none);}
  host.append(paint);
  field('labels',g.type==='numberInterval'?'Границы промежутка (левая, правая)':'Подписи вершин через запятую',g.labels.join(', '));field('marked',g.type==='numberInterval'?'Включённые границы: 0, 1':'Выделить вершины с номерами от 0',g.marked.join(', '));if(G.triangles.includes(g.type)){const fs=text('fieldset','');fs.append(text('legend','Связанные построения'));G.deriv.forEach(k=>{const b=button(G.definitions.find(d=>d[0]===k)[1],()=>change('geom:derived',k));b.setAttribute('aria-pressed',String(g.derived.includes(k)));fs.append(b);});host.append(fs);}const warn=G.data(s).warning;if(warn)host.append(text('p',warn));publish();}
 document.addEventListener('click',ev=>{if(ev.target.closest?.('[data-ink01-insert]'))open();});
 document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&armed&&!dialog?.open){cancel();ui.restorePen?.();}});
 globalThis.QuantumInkInsert=Object.freeze({open,entries,select,bind:b=>{ui=b;},bindApp:b=>{app=b;},inspector,note,showStep,cancel,current:()=>armed,complete,
  snap:()=>snapState,sizing:()=>sizing,escape(){if(!armed)return false;cancel();ui.restorePen?.();return true;},points(page,entry){if(!hit||hit.page!==page||hit.entry!==entry)hit={page,entry,points:[]};return hit.points;},resetPoints(){hit=null;}});
})();
