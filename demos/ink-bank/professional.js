// The presentation switch changes only the tool palette, never the notebook.
function createInkProfessional({$,read,write,pref,names,keys,paths,shapes,styles,change,selectionAction,activate,refresh,apply,compact}){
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
 const validColor=c=>typeof c==='string'&&/^#[a-f\d]{6}$/i.test(c);
 function restore(k,s){
  if(!s||!Object.hasOwn(styles,k))return;
  const limits={widthMm:[.1,25],opacity:[.05,1],angle:[0,360],sides:[3,16],fillAlpha:[0,1],spacing:[.5,20],hatchWidth:[.05,4]};
  for(const [f,v] of Object.entries(s)){
   if(!Object.hasOwn(styles[k],f))continue;
   if(['color','fillColor','second','fill'].includes(f)&&validColor(v)||f==='fill'&&v===null||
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
 let advanced=!!window.frameElement?.studioInk,snap=prefs.snap===true;
 const save=()=>write(store,{recent,favorites,library,snap});
 const mode=document.createElement('button');mode.id='ink-mode';mode.textContent='Pro';$('tool-list').prepend(mode);
 const row=(id,label,min,max,step)=>'<label>'+label+'<input type="number" id="pro-'+id+'" min="'+min+'" max="'+max+'" step="'+step+'"></label>';
 const menu=(id,label,items)=>'<label>'+label+'<select id="pro-'+id+'">'+Object.entries(items).map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('')+'</select></label>';
 $('line-style').add(new Option('Штрихпунктир','dashDot'));
 $('options').insertAdjacentHTML('afterbegin','<button id="mode-label"></button><div id="pro-tools"><div id="pro-styles"></div><details id="pro-library"><summary>Мои стили</summary><div class="pro-row"><input id="style-name" placeholder="Название" maxlength="36" aria-label="Название стиля"><button id="style-add" title="Запомнить стиль">＋</button></div><div id="style-list"></div></details></div>');
 $('shape-option').insertAdjacentHTML('beforeend',row('sides','Вершины',3,16,1)+menu('head','Конец',{open:'Стрелка',solid:'Треугольник',bar:'Черта'}));
 $('colors').insertAdjacentHTML('afterend','<details id="pro-colors"><summary>Палитра</summary><div id="pro-set"></div><div id="recent-colors"></div><button id="favorite"></button><div id="favorite-colors"></div></details>');
 $('opacity-option').insertAdjacentHTML('afterend',row('angle','Угол, °',0,360,1));
 $('fill-option').insertAdjacentHTML('afterend','<div id="paint-options">'+menu('paint','Заливка',{solid:'Цвет',diagonal:'Наклонная',cross:'Перекрёстная',horizontal:'Горизонталь',vertical:'Вертикаль',linear:'Линейная',radial:'Радиальная'})+
  '<label>Второй цвет<input type="color" id="pro-second"></label>'+row('fillAlpha','Плотность, %',0,100,1)+row('spacing','Шаг, мм',.5,20,.25)+row('hatchWidth','Штрих, мм',.05,4,.05)+'</div>');
 $('selection-actions').insertAdjacentHTML('afterend','<div id="pro-transform"><div class="pro-row"><button id="group">Группа</button><button id="ungroup">Разделить</button></div><div class="pro-row"><button id="copy-ink">Копировать</button><button id="paste-ink">Вставить</button></div><div id="pro-move"><div class="pro-row"><input id="turn-angle" type="number" step="1" value="15" min="-360" max="360" aria-label="Угол поворота"><button id="turn">Повернуть, °</button></div>'+
  menu('align','Свести',{'':'По краю…',left:'Слева',center:'По центру',right:'Справа',top:'Сверху',middle:'По середине',bottom:'Снизу'})+
  '<label>На лист<select id="move-page"></select></label></div></div><label id="snap-row"><input id="snap" type="checkbox">К сетке 5 мм</label>');
 $('snap').checked=snap;$('snap').onchange=()=>{snap=$('snap').checked;save()};
 $('pro-move').insertAdjacentHTML('beforeend','<div class="pro-row" id="vertices"><button id="vertex-add" title="Добавить узел на самом длинном отрезке">＋ Узел</button><button id="vertex-drop" title="Удалить последний узел">− Узел</button></div>');
 $('selection-actions').after($('pro-transform'));
 $('pro-transform').after($('snap-row'));
 $('options').prepend($('selection-actions'),$('pro-transform'),$('snap-row'));
 $('options').prepend($('mode-label'));
 const visible=(id,v)=>$(id).parentElement.hidden=!v;
 const button=(name,action,title=name)=>{
  const b=document.createElement('button');b.textContent=name;b.onclick=action;b.title=title;b.setAttribute('aria-label',title);return b;
 };
 const chips=(id,list)=>{
  $(id).className='pro-swatches';
  $(id).replaceChildren(...list.map(c=>{const b=button('',()=>change('color',c),c);b.style.background=c;return b}));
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
  library.forEach(({name,key,style},i)=>{
   const use=()=>{restore(key,style);write(pref,styles);apply(key)};
   const b=button((i+1).toString(),use,name);b.style.borderBottom='4px solid '+style.color;$('pro-styles').append(b);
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
  mode.onclick=$('mode-label').onclick=()=>{advanced=!advanced;if(!advanced)compact();refresh();};
 }
 function remember(c){
  if(!validColor(c)||recent[0]===c)return;
  if(recent.includes(c))recent.splice(recent.indexOf(c),1);
  recent.unshift(c);recent.splice(8);save();
 }
 function render(tool,kind,s,selected){
  const sel=tool==='select',k=sel?s.kind||s.shape:kind,shape=tool==='shape'||sel&&s.tool==='shape',has=!!selected.length;
  const draw=tool!=='eraser'&&(!sel||has&&s.tool!=='image');
  const label=advanced?'Расширенный':'Основной';
  mode.setAttribute('aria-pressed',String(advanced));mode.title=$('mode-label').title=advanced?'Включить основной режим':'Включить расширенный режим';
  mode.setAttribute('aria-label',mode.title);$('mode-label').textContent=label+'  ⇄';
  $('workspace').classList.toggle('professional',advanced);
  for(const name in pens){$(name).hidden=!advanced&&tool!==name;$(name).setAttribute('aria-pressed',String(name===tool));}
  for(const b of $('shape-kind').children)b.hidden=!advanced&&Object.hasOwn(extra,b.dataset.kind)&&kind!==b.dataset.kind;
  $('line-style').lastElementChild.hidden=!advanced&&(!sel||s.lineStyle!=='dashDot');
  $('pro-tools').hidden=!advanced||sel||!draw;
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
   $('favorite').textContent=favorites.includes(s.color)?'★ Из избранного':'☆ В избранное';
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
   library.unshift({key,name,style:structuredClone(styles[key])});library.splice(24);save();drawStyles();$('style-name').value='';$('pro-library').open=false;
  };
 }
 return {init,render,extra,remember,get advanced(){return advanced},get snap(){return advanced&&snap}};
}
