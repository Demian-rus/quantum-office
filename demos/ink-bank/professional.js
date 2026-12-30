// The presentation switch changes only the tool palette, never the notebook.
function createInkProfessional({$,read,write,pref,names,keys,paths,shapes,styles,change,selectionAction,activate,refresh,activeStyle,apply,compact}){
 const art=QuantumInkAppearance;
 const pens={
  pencil:['Карандаш','K','M4 20l1-5L17 3l4 4L9 19z M5 15l4 4 M14 6l4 4 M13 20h8'],
  brush:['Кисть','B','M9 14C4 11 5 19 2 20Q11 22 10 15L21 4Q22 1 19 3Z'],
  nib:['Перо','N','M3 21l3-12 9-4 4 4-4 9z M3 21l7-7 M10 13a1 1 0 1 0 2 0a1 1 0 1 0-2 0 M15 5l2-2 4 4-2 2'],
  flat:['Плоский маркер','M','M3 15l10-12 8 6-10 12z M3 15l8 6H2z M7 11l8 6']
 };
 for(const [k,[name,key,path]] of Object.entries(pens)){
  names[k]=name;keys[k]=key;paths[k]=path;
  const [color,widthMm,opacity,angle]={pencil:['#31445a',1.25,.9,45],brush:['#1767ac',3,1,45],nib:['#0e766c',2.4,1,40],flat:['#f5ba31',9,.42,90]}[k];
  styles[k]={color,widthMm,opacity,angle};
 }
 const extra={circle:'Окружность',roundRect:'Скруглённый прямоугольник',polygon:'Многоугольник',polyline:'Ломаная',arc:'Дуга',curve:'Кривая',angle:'Угол',rightAngle:'Прямой угол'};
 Object.assign(shapes,extra);
 for(const k of Object.keys(shapes))styles[k]={...art.defaults,sides:5,...(styles[k]||{color:'#183356',widthMm:.6,fill:null,fillColor:'#80bce9',lineStyle:'solid'})};
 styles.pen.opacity=1;
 for(const tool of ['pen','marker',...Object.keys(pens)])Object.assign(styles[tool],{stabilization:0,angle:styles[tool].angle??45,pressureCurve:tool==='brush'?'normal':'flat'});
 const validColor=c=>typeof c==='string'&&/^#[a-f\d]{6}$/i.test(c);
 function restore(k,s){
  if(!s||!Object.hasOwn(styles,k))return;
  const limits={widthMm:[.1,25],opacity:[.05,1],angle:[0,360],sides:[3,16],fillAlpha:[0,1],spacing:[.5,20],hatchWidth:[.05,4]};
  for(const [f,v] of Object.entries(s)){
   if(!Object.hasOwn(styles[k],f))continue;
   if(f==='pressureCurve'&&['normal','soft','firm','flat'].includes(v)||f==='stabilization'&&[0,1,2,3].includes(v)||['color','fillColor','second','fill'].includes(f)&&validColor(v)||f==='fill'&&v===null||
      Object.hasOwn(limits,f)&&Number.isFinite(v)&&v>=limits[f][0]&&v<=limits[f][1]&&(f!=='sides'||Number.isInteger(v))||
      f==='head'&&['open','solid','bar'].includes(v)||f==='paint'&&art.fills.includes(v)||f==='lineStyle'&&['solid','dash','dot','dashDot'].includes(v))styles[k][f]=v;
  }
 }
 const saved=read(pref);
 for(const k in styles)restore(k,saved?.[k]);
 const store=pref+'.professional',prefs=read(store)||{};
 const colors=list=>Array.isArray(list)?list.filter(validColor).slice(0,12):[];
 const recent=colors(prefs.recent),favorites=colors(prefs.favorites);
 const library=Array.isArray(prefs.library)?prefs.library.filter(o=>o&&typeof o.name==='string'&&(Object.hasOwn(shapes,o.key)||Object.hasOwn(names,o.key))&&validColor(o.style?.color)).slice(0,24):[];
 let advanced=true,snap=prefs.snap===true;
 let region=['lasso','center'].includes(prefs.region)?prefs.region:'rectangle';
 let eraseMode=['partial','pressure'].includes(prefs.eraseMode)?prefs.eraseMode:'object';
 let snapObjects=prefs.snapObjects===true,guide='none',guideLength=0,guideStep=15;
 const save=()=>write(store,{recent,favorites,library,snap,snapObjects,region,eraseMode});
 const mode=document.createElement('button');mode.id='ink-mode';mode.textContent='Ещё';$('tool-list').prepend(mode);
 const row=(id,label,min,max,step)=>'<label>'+label+'<input type="number" id="pro-'+id+'" min="'+min+'" max="'+max+'" step="'+step+'"></label>';
 const menu=(id,label,items)=>'<label>'+label+'<select id="pro-'+id+'">'+Object.entries(items).map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('')+'</select></label>';
 $('line-style').add(new Option('Штрихпунктир','dashDot'));
 $('options').insertAdjacentHTML('afterbegin','<button id="mode-label"></button><div id="pro-tools"><div id="pro-styles"></div><details id="pro-library"><summary>Мои инструменты</summary><div class="pro-row"><input id="style-name" placeholder="Название" maxlength="36" aria-label="Название стиля"><button id="style-add" title="Запомнить стиль и параметры построения">＋</button></div><div id="style-list"></div></details></div>');
 $('shape-option').insertAdjacentHTML('beforeend',row('sides','Вершины',3,16,1)+menu('head','Конец',{open:'Стрелка',solid:'Треугольник',bar:'Черта'}));
 $('colors').insertAdjacentHTML('afterend','<details id="pro-colors"><summary>Палитра</summary><div id="pro-set"></div><div id="recent-colors"></div><button id="favorite"></button><div id="favorite-colors"></div></details>');
 $('opacity-option').insertAdjacentHTML('afterend',row('angle','Угол, °',0,360,1));
 $('fill-option').insertAdjacentHTML('afterend','<div id="paint-options">'+menu('paint','Заливка',{solid:'Цвет',diagonal:'Наклонная',cross:'Перекрёстная',horizontal:'Горизонталь',vertical:'Вертикаль',linear:'Линейная',radial:'Радиальная'})+
  '<label>Второй цвет<input type="color" id="pro-second"></label>'+row('fillAlpha','Плотность, %',0,100,1)+row('spacing','Шаг, мм',.5,20,.25)+row('hatchWidth','Штрих, мм',.05,4,.05)+'</div>');
 $('selection-actions').insertAdjacentHTML('afterend','<div id="pro-transform"><div class="pro-row"><button id="group">Группа</button><button id="ungroup">Разделить</button></div><div class="pro-row"><button id="copy-ink">Копировать</button><button id="paste-ink">Вставить</button></div><div id="pro-move"><div class="pro-row"><input id="turn-angle" type="number" step="1" value="15" min="-360" max="360" aria-label="Угол поворота"><button id="turn">Повернуть, °</button></div>'+
  menu('align','Свести',{'':'По краю…',left:'Слева',center:'По центру',right:'Справа',top:'Сверху',middle:'По середине',bottom:'Снизу'})+
  '<label>На лист<select id="move-page"></select></label></div></div><label class="qo-choice" id="snap-row"><input id="snap" type="checkbox"><span>К сетке 5 мм</span></label>');
 $('eraser-options').insertAdjacentHTML('afterbegin',menu('erase-mode','Штрихи',{object:'Целиком',partial:'По участкам',pressure:'Участки с нажимом'}));
 $('pro-erase-mode').title='По участкам: пересечение с осью и толщиной линии. «Участки с нажимом» учитывают нажим кисти; остальные перья используют обычную ширину. Рисунки удаляются целиком только по отдельной галочке.';
 $('pro-erase-mode').value=eraseMode;$('pro-erase-mode').onchange=e=>{eraseMode=['partial','pressure'].includes(e.target.value)?e.target.value:'object';save();};
 $('width-option').insertAdjacentHTML('afterend',menu('stabilization','Стабилизация',{0:'Исходное перо',1:'Лёгкая',2:'Усиленная',3:'Для формул'}));
 $('pro-stabilization').title='Сглаживание новых штрихов. Исходное перо сохраняет обычное движение.';
 $('pro-stabilization').onchange=e=>change('stabilization',Number(e.target.value));
 $('selection-actions').insertAdjacentHTML('beforebegin',menu('region','Выделение',{rectangle:'Рамка',lasso:'Лассо по контуру',center:'Лассо по центрам'}));
 $('pro-region').title='Начни на свободном месте. Лассо по контуру захватывает пересечённую линию, даже если её центр снаружи. Shift меняет состав выделения.';
 $('pro-region').onchange=e=>{region=['lasso','center'].includes(e.target.value)?e.target.value:'rectangle';save();};
 $('shape-option').insertAdjacentHTML('beforeend',menu('guide','Построение',{none:'От руки',ruler:'Линейка',protractor:'Транспортир',compass:'Циркуль'})+row('guide-length','Длина, мм',0,2000,.1)+menu('guide-step','Шаг угла',{1:'1°',5:'5°',15:'15°',30:'30°',45:'45°'}));
 $('pro-guide-length').title='0: задайте размер движением. Больше нуля: точная длина или радиус в миллиметрах.';
 $('pro-guide-length').value=0;$('pro-guide-step').value='15';
 $('pro-guide').onchange=e=>{guide=e.target.value;if(guide==='compass')apply('circle');else if(guide!=='none'&&!['line','dashLine','arrow','doubleArrow'].includes($('shape-kind').querySelector('[aria-pressed=true]')?.dataset.kind))apply('line');else refresh();};
 $('pro-guide-length').onchange=e=>{if(e.target.value!==''&&e.target.validity.valid)guideLength=e.target.valueAsNumber;else e.target.value=guideLength;};
 $('pro-guide-step').onchange=e=>guideStep=Number(e.target.value);
 $('snap-row').insertAdjacentHTML('afterend','<label class="qo-choice" id="snap-object-row"><input id="snap-objects" type="checkbox"><span>К узлам объектов</span></label>');
 $('snap-objects').title='Концы линий и стрелок, узлы контуров, края и центры эллипсов и иллюстраций. Приоритет перед сеткой в пределах 8 пикселей.';
 $('snap-objects').checked=snapObjects;$('snap-objects').onchange=e=>{snapObjects=e.target.checked;save();};
 $('pro-stabilization').parentElement.insertAdjacentHTML('afterend',menu('pressure','Реакция на нажим',{normal:'Естественный',soft:'Мягкий',firm:'Жёсткий',flat:'Постоянный'}));
 $('pro-pressure').onchange=e=>change('pressureCurve',e.target.value);
 $('snap').checked=snap;$('snap').onchange=()=>{snap=$('snap').checked;save()};
 $('pro-move').insertAdjacentHTML('beforeend','<div class="pro-row" id="vertices"><button id="vertex-add" title="Добавить узел на самом длинном отрезке">＋ Узел</button><button id="vertex-drop" title="Удалить последний узел">− Узел</button></div>');
 $('selection-actions').after($('pro-transform'));
 $('pro-transform').after($('snap-row'));
 $('selection-actions').insertAdjacentHTML('afterend','<button id="recognize-ink" hidden title="Заменить один штрих фигурой. Отмена вернёт исходный штрих.">Штрих → фигура</button>');
 $('recognize-ink').onclick=()=>selectionAction('recognize');
 $('pro-move').insertAdjacentHTML('beforeend','<label>Скопировать на лист<select id="copy-page"></select></label>');
 $('copy-page').onchange=e=>{if(e.target.value)selectionAction('copy-page',Number(e.target.value));e.target.value='';};
 $('colors').insertAdjacentHTML('afterend','<div id="ink-quick-favorites" aria-label="Избранные цвета" hidden></div>');
 $('pro-tools').insertAdjacentHTML('afterbegin','<div id="ink-default-profiles" class="pro-row" aria-label="Быстрые профили"></div>');
 const presets=[['Запись','pen',{color:'#1d2633',widthMm:.48,opacity:1,stabilization:1}],['Акцент','marker',{color:'#f9c74f',widthMm:5,opacity:.38,stabilization:1}],['Контур','brush',{color:'#205c87',widthMm:1.55,opacity:1,stabilization:1,pressureCurve:'soft'}]];
 for(const [name,key,profile] of presets){const b=document.createElement('button');b.textContent=name;b.title='Профиль: '+name;b.dataset.penProfile=key;b.onclick=()=>{restore(key,profile);write(pref,styles);apply(key);};$('ink-default-profiles').append(b);}
 $('pro-tools').before($('pro-styles'));
 $('options').prepend($('selection-actions'),$('pro-transform'),$('snap-row'));
 $('options').prepend($('mode-label'));
 $('snap-row').after($('snap-object-row'));
 $('selection-actions').insertAdjacentHTML('afterend','<details class="ink-group" id="ink-stack" hidden><summary>Слои листа</summary><select id="ink-stack-list" aria-label="Выбрать объект в порядке наложения"></select><div class="pro-row"><button id="ink-stack-prev" title="Ближе к переднему плану">←</button><button id="ink-stack-next" title="Ближе к заднему плану">→</button></div></details>');
 $('ink-stack').ontoggle=()=>{if($('ink-stack').open)selectionAction('stack',0);};
 $('ink-stack-list').onchange=e=>selectionAction('stack-pick',e.target.value);
 $('ink-stack-prev').onclick=()=>selectionAction('stack',-1);$('ink-stack-next').onclick=()=>selectionAction('stack',1);
 $('copy-ink').title='Скопировать выделение с ресурсами: можно закрыть решение и вставить в другую задачу этого окна.';
 $('paste-ink').title='Вставить объекты из внутреннего буфера Ink; исходная задача не изменяется.';
 const visible=(id,v)=>$(id).parentElement.hidden=!v;
 const button=(name,action,title=name)=>{
  const b=document.createElement('button');b.textContent=name;b.onclick=action;b.title=title;b.setAttribute('aria-label',title);return b;
 };
 const chips=(id,list)=>{
  const box=$(id),key=list.join(' ');box.className='pro-swatches';
  if(box.dataset.swatches===key)return;box.dataset.swatches=key;
  box.replaceChildren(...list.map(c=>{const b=button('',()=>change('color',c),'Цвет '+c.toUpperCase());b.dataset.inkColor=c;b.style.background=c;return b}));
 };
 chips('pro-set',['#16243a','#526079','#98a6ba','#f7f9fc','#ad2639','#e34d43','#f18431','#fbc536','#ffdf69','#f9b9af','#c92a79','#9444b8','#714cd9','#3a55b6','#197de4','#49b3f2','#80cfef','#97d4ce','#07847f','#19593e','#31ac60','#8ac751','#986038','#6c4254']);
 for(const id of ['head','paint','angle','sides','fillAlpha','spacing','hatchWidth','second']){
  const input=$('pro-'+id);
  input.onchange=()=>{
   if(!input.value||!input.validity.valid)return;
   change(id,input.type==='number'?input.valueAsNumber/(id==='fillAlpha'?100:1):input.value);
  };
 }
 for(const id of ['group','ungroup','copy-ink','paste-ink','vertex-add','vertex-drop'])$(id).onclick=()=>selectionAction(id);
 $('turn').onclick=()=>{const n=$('turn-angle');if(n.value&&n.validity.valid)selectionAction('turn',n.valueAsNumber)};
 $('pro-align').onchange=e=>{if(e.target.value)selectionAction('align',e.target.value);e.target.value=''};
 $('move-page').onchange=e=>{if(e.target.value)selectionAction('move-page',Number(e.target.value));e.target.value=''};
 const drawStyles=()=>{
  $('style-list').replaceChildren();$('pro-styles').replaceChildren();
  library.forEach(({name,key,style,construction},i)=>{
   const use=()=>{
    if(construction&&Object.hasOwn(shapes,key)){
     const g=construction.guide;if(['none','ruler','compass','protractor'].includes(g))guide=g;
     if(Number.isFinite(construction.length)&&construction.length>=0&&construction.length<=2000)guideLength=construction.length;
     if([1,5,15,30,45].includes(construction.step))guideStep=construction.step;
     snap=construction.grid===true;snapObjects=construction.objects===true;advanced=true;
     $('snap').checked=snap;$('snap-objects').checked=snapObjects;$('pro-guide-length').value=guideLength;$('pro-guide-step').value=guideStep;
     save();
    }
    restore(key,style);write(pref,styles);apply(key);
   };
   if(i<4){const b=button(name.length>15?name.slice(0,14)+'…':name,use,'Применить стиль: '+name);b.dataset.styleKey=key;b.style.borderBottom='3px solid '+style.color;$('pro-styles').append(b);}
   const row=document.createElement('div');row.className='pro-row';
   row.append(button(name,use),button('×',()=>{library.splice(i,1);save();drawStyles()},'Удалить стиль '+name));$('style-list').append(row);
  });
 };
 drawStyles();
 function init(){
  for(const [id,title] of [['shape-option','Геометрия'],['paint-options','Оформление заливки'],['pro-move','Преобразования']]){
   const container=$(id),details=document.createElement('details'),summary=document.createElement('summary');
   details.className='ink-group';details.open=true;summary.textContent=title;
   details.append(summary,...container.childNodes);container.append(details);
  }
  for(const k of ['pencil','brush','nib'])$('marker').before($(k));
  $('marker').after($('flat'));
  mode.onclick=$('mode-label').onclick=()=>{const d=$('pro-library');if(!d)return;d.open=!d.open;document.body.classList.toggle('ink01-more-tools',d.open);refresh();};
 }
 function remember(c){
  if(!validColor(c)||recent[0]===c)return;
  if(recent.includes(c))recent.splice(recent.indexOf(c),1);
  recent.unshift(c);recent.splice(8);save();
 }
 function render(tool,kind,s,selected,isFavorite=false){
  const sel=tool==='select',k=sel?s.kind||s.shape:kind,shape=tool==='shape'||sel&&s.tool==='shape',has=!!selected.length;
  const draw=tool!=='eraser'&&(!sel||has&&s.tool!=='image');
  $('ink-stack').hidden=!advanced||!sel;
  const guideSupported=['line','dashLine','arrow','doubleArrow','circle'].includes(k);
  if(tool==='shape'&&guide!=='none'&&(!guideSupported||((guide==='compass')!==(k==='circle'))))guide='none';
  visible('pro-guide',advanced&&tool==='shape');$('pro-guide').value=guide;
  visible('pro-guide-length',advanced&&tool==='shape'&&guide!=='none');
  $('pro-guide-length').parentElement.firstChild.textContent=guide==='compass'?'Радиус, мм':'Длина, мм';
  visible('pro-guide-step',advanced&&tool==='shape'&&guide==='protractor');
  $('snap-object-row').hidden=!advanced||!sel&&!shape;
  visible('pro-pressure',tool==='brush'||tool==='pen');$('pro-pressure').value=s.pressureCurve||(tool==='pen'?'flat':'normal');$('pro-pressure').title=tool==='pen'&&s.opacity<1?'Сохраняется для непрозрачной ручки; полупрозрачная ручка рисует линию постоянной толщины.':'Характер реакции на нажим пера';
  visible('pro-region',sel);$('pro-region').value=region;
  visible('pro-stabilization',['pen','marker','pencil','brush','nib','flat'].includes(tool));$('pro-stabilization').value=s.stabilization??0;
  const label='Дополнительные';
  mode.setAttribute('aria-pressed',String($('pro-library').open));mode.title=$('mode-label').title='Дополнительные инструменты';
  mode.setAttribute('aria-label',mode.title);$('mode-label').textContent=label+' инструменты';$('mode-label').setAttribute('aria-pressed',String(advanced));
  $('workspace').classList.toggle('professional',advanced);
  for(const name in pens){$(name).hidden=!advanced&&tool!==name;$(name).setAttribute('aria-pressed',String(name===tool&&!isFavorite));}
  for(const b of $('shape-kind').children)b.hidden=!advanced&&Object.hasOwn(extra,b.dataset.kind)&&kind!==b.dataset.kind;
  $('line-style').lastElementChild.hidden=!advanced&&(!sel||s.lineStyle!=='dashDot');
  $('pro-tools').hidden=!advanced||sel||!draw;
  $('pro-styles').hidden=sel||!draw||!library.length;
  if($('ink01-pen-proof-row')&&['pen','marker',...Object.keys(pens)].includes(tool)){
   const proof=$('ink01-pen-proof-row');if(proof.nextElementSibling!==$('pro-styles'))proof.after($('pro-styles'),$('pro-tools'));
  }
  $('recognize-ink').hidden=!sel||selected.length!==1||!['pen','marker','pencil','inkPen','nib','brush','flat'].includes(s.tool);
  $('ink-quick-favorites').hidden=!draw||!favorites.length;
  if(draw&&favorites.length){chips('ink-quick-favorites',favorites.slice(0,5));for(const chip of $('ink-quick-favorites').children)chip.setAttribute('aria-pressed',String(chip.dataset.inkColor.toLowerCase()===s.color?.toLowerCase()));}
  $('pro-colors').hidden=!advanced;
  $('pro-transform').hidden=!advanced||!sel;
  $('pro-move').hidden=!has;
  $('vertices').hidden=selected.length!==1||!['polygon','polyline'].includes(k);
  $('vertex-drop').disabled=s.points?.length<=(k==='polygon'?3:2);$('vertex-add').disabled=s.points?.length>=128;
  $('snap-row').hidden=!advanced||!sel&&!shape;
  $('group').disabled=selected.length<2;$('ungroup').disabled=!selected.some(o=>o.groupId);
  $('copy-ink').disabled=!has;visible('pro-align',selected.length>1);
  if(advanced&&sel){
   const menu=$('move-page'),pages=[...$('page').options].filter(o=>!o.selected);
   menu.replaceChildren(new Option('Выбрать…',''),...pages.map(o=>new Option(o.text,o.value)));
   visible('move-page',!!pages.length);
   const other=$('copy-page');other.replaceChildren(new Option('Выбрать…',''),...pages.map(o=>new Option(o.text,o.value)));visible('copy-page',!!pages.length);
  }
  if(shape&&art.closed(k))$('fill-option').hidden=false;
  const fill=advanced&&shape&&art.closed(k)&&s.fill;
  $('paint-options').hidden=!fill;
  const paint=s.paint||'solid',gradient=['linear','radial'].includes(paint);
  visible('pro-second',gradient);visible('pro-spacing',!gradient&&paint!=='solid');visible('pro-hatchWidth',!gradient&&paint!=='solid');
  visible('pro-head',advanced&&shape&&['arrow','doubleArrow'].includes(k));
  visible('pro-sides',advanced&&!sel&&shape&&k==='polygon');
  visible('pro-angle',advanced&&(['nib','flat'].includes(sel?s.tool:tool)||fill&&paint!=='solid'));
  for(const id of ['head','paint','angle','sides','fillAlpha','spacing','hatchWidth','second']){
   const input=$('pro-'+id),v=s[id]??(id==='fillAlpha'?1:art.defaults[id]??5);
   input.value=id==='fillAlpha'?Math.round(100*v):v;
  }
  if(!advanced){$('opacity').min=0;$('opacity').max=95;$('opacity-option').firstChild.textContent='Прозрачность ';}
  if(advanced&&draw){
   $('opacity-option').hidden=false;

   const density=(tool==='pencil'||sel&&s.tool==='pencil');
   $('opacity-option').firstChild.textContent=density?'Насыщенность ':'Прозрачность ';
   $('opacity').min=density?5:0;$('opacity').max=density?100:95;
   const alpha=s.opacity??((s.tool||tool)==='marker'?.5:1);
   $('opacity').value=Math.round(100*(density?alpha:1-alpha));$('alpha').textContent=$('opacity').value+'%';
   chips('recent-colors',recent);chips('favorite-colors',favorites);
   for(const chip of $('pro-colors').querySelectorAll('[data-ink-color]'))chip.setAttribute('aria-pressed',String(chip.dataset.inkColor.toLowerCase()===s.color?.toLowerCase()));
   $('favorite').textContent=favorites.includes(s.color)?'Убрать из избранного':'В избранное';
   $('favorite').onclick=()=>{if(favorites.includes(s.color))favorites.splice(favorites.indexOf(s.color),1);else favorites.unshift(s.color);favorites.splice(12);save();refresh()};
  }
  if(pens[tool]){
   const preview=$('sample'),w=Math.min(34,Math.max(1,s.widthMm*4)),h=48;
   const points=Array.from({length:60},(_,i)=>[12+i*2.45,h/2+Math.sin(i/9)*8]);
   preview.setAttribute('viewBox','0 0 170 '+h);preview.style.height=h+'px';
   preview.innerHTML=QuantumInk.strokeSVG({...s,tool,profile:tool+'-v2',points,widthMm:w,captureScale:1,pressure:points.map((_,i)=>Math.sin(i/60*Math.PI))});
  }
  $('style-add').onclick=()=>{
   const key=shape?kind:tool,name=$('style-name').value.trim()||shapes[key]||names[key];
   const same=library.findIndex(o=>o.key===key&&o.name===name);if(same>=0)library.splice(same,1);
   library.unshift({key,name,style:structuredClone(activeStyle()),...(shape?{construction:{guide,length:guideLength,step:guideStep,grid:snap,objects:snapObjects}}:{})});library.splice(24);save();drawStyles();$('style-name').value='';$('pro-library').open=false;
  };
 }
 return {init,render,extra,remember,get advanced(){return advanced},get region(){return region},get eraseMode(){return eraseMode},get snap(){return advanced&&snap},get guide(){return advanced?guide:'none'},get guideLength(){return guideLength},get guideStep(){return guideStep},get snapObjects(){return advanced&&snapObjects}};
}
