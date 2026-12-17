function createInkTools(onChange,selectionAction=()=>{}) {
  const $=id=>document.getElementById(id);
  const names={select:'Выделение',pen:'Ручка',marker:'Маркер',eraser:'Ластик',shape:'Фигуры',undo:'Отменить',redo:'Повторить'};
  const keys={select:'V',pen:'P',marker:'H',eraser:'E',shape:'G',undo:'Ctrl+Z',redo:'Ctrl+Shift+Z'};
  const shapes={line:'Отрезок',dashLine:'Пунктирный отрезок',arrow:'Стрелка',doubleArrow:'Двусторонняя стрелка',rectangle:'Прямоугольник',ellipse:'Эллипс',triangle:'Треугольник',rightTriangle:'Прямоугольный треугольник'};
  const paths={select:'M5 3l14 9-7 1.5-3.5 6.5z',pen:'M4 20l2-7L16.5 2.5a1.5 1.5 0 012 0l3 3a1.5 1.5 0 010 2L11 18z M6 13l5 5 M15 5l5 5',
    marker:'M3 20l4-5 3 3-3 3H3z M6 13l9-10 6 6-9 10z M9 10l6 6',eraser:'M3 13l9-10a2 2 0 013 0l6 6a2 2 0 010 3l-8 9H9l-6-6a1.5 1.5 0 010-2z M7 9l9 9 M13 21h8',
    shape:'M3 3h10v10H3z M16 9a6 6 0 11-7 7',undo:'M7 3L3 7l4 4 M3 7h12a6 6 0 010 12h-4',redo:'M17 3l4 4-4 4 M21 7H9a6 6 0 000 12h4',
    grip:'M9 5h.1M15 5h.1M9 12h.1M15 12h.1M9 19h.1M15 19h.1',collapse:'M15 6l-6 6 6 6',expand:'M9 6l6 6-6 6',
    duplicate:'M8 8h13v13H8z M16 5V3H3v13h2',remove:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7'};
  const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(k==='grip'?3:1.75)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
  const colors={'#000000':'Чёрный','#225da7':'Синий','#19805e':'Зелёный','#be4237':'Красный','#f4cc43':'Жёлтый'};
  const defaults={pen:{color:'#000000',widthMm:.6},marker:{color:'#f4cc43',widthMm:5,opacity:.5},eraser:{eraserPx:24}};
  for(const key of Object.keys(shapes))defaults[key]={color:'#000000',widthMm:.6,fill:null,fillColor:'#d1e5df',lineStyle:key==='dashLine'?'dash':'solid'};
  const pref='quantum-ink.tools.v2', read=k=>{try{return JSON.parse(localStorage.getItem(k));}catch{return null;}};
  const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{}};
  const styles=structuredClone(defaults),saved=read(pref)||{};
  for(const [k,s] of Object.entries(styles))for(const f of Object.keys(s)){
    const v=saved[k]?.[f];
    if(['color','fillColor','fill'].includes(f)&&/^#[0-9a-f]{6}$/i.test(v)||f==='widthMm'&&v>=.1&&v<=25&&Number.isFinite(v)||
       f==='opacity'&&v>=.05&&v<=1&&Number.isFinite(v)||f==='eraserPx'&&Number.isInteger(v)&&v>=4&&v<=100||
       f==='lineStyle'&&['solid','dash','dot'].includes(v))s[f]=v;
  }
  let tool='pen',kind='arrow',selected=[],zoom=1,eraseShapes=false,eraseImages=false;
  const panels=read(pref+'.panels')||{},panelState=id=>panels[id]||={x:8,y:10};
  const style=()=>tool==='select'?(selected[0]||{}):styles[tool==='shape'?kind:tool];
  const pro=createInkProfessional({$,read,write,pref,names,keys,paths,shapes,styles,change,selectionAction,activate,refresh,
    compact(){
      if(Object.hasOwn(pro.extra,kind))kind='arrow';
      if(QuantumInkAppearance.tools.includes(tool))activate('pen');

    },
    apply(key){if(Object.hasOwn(shapes,key)){kind=key;activate('shape')}else activate(key)}
  });
  const settings=()=>{
    const s=style(),advanced=pro.advanced;
    return {...s,...(!advanced&&s.lineStyle==='dashDot'?{lineStyle:'dash'}:{}),advanced,snap:pro.snap,eraseShapes,eraseImages,tool:tool==='pen'&&s.opacity<1?'inkPen':tool,shape:kind==='dashLine'?'line':kind};
  };
  function locate(){
    const space=$('workspace');
    for(const id of ['dock','properties']){
      const el=$(id),right=id==='properties',state=panelState(id);
      if(el.hidden)continue;
      const frame=$('publication'),sheet=frame.contentDocument?.querySelector('.qw-print-page')?.getBoundingClientRect();
      // Leave the actual document scrollbar clear, even when a panel is dragged
      // or the sheet is wider than the viewport. No change to sheet coordinates.
      const gutter=right?Math.max(16,frame.clientWidth-(frame.contentDocument?.documentElement.clientWidth||frame.clientWidth)):0;
      const min=right?gutter+8:2;
      const spare=sheet?(right?space.clientWidth-frame.offsetLeft-sheet.right:frame.offsetLeft+sheet.left):0;
      const max=Math.max(min,Math.min(space.clientWidth-el.offsetWidth,Math.max(min,spare-el.offsetWidth-4)));
      el.style[right?'right':'left']=Math.max(min,Math.min(state.x,max))+'px';
      // The title stays at the user's chosen position even when a group opens.
      const y=Math.max(2,Math.min(state.y,space.clientHeight-(right?Math.min(160,space.clientHeight-4):el.offsetHeight)-2));
      el.style.top=y+'px';
      if(right)el.style.maxHeight='calc(100% - '+(y+3)+'px)';
    }
  }
  let revealProperties=()=>{};
  function panel(id,grip,toggle,body,right){
    const state=panelState(id),el=$(id),handle=$(grip),button=$(toggle);
    handle.innerHTML=icon('grip');handle.title=handle.getAttribute('aria-label');
    function show(){
      const compact=right&&innerWidth<1040;
      const folded=state[compact?'compactFold':'folded']??compact;
      el.classList.toggle('folded',folded);$(body).hidden=folded;
      button.innerHTML=icon(folded!==right?'expand':'collapse');button.setAttribute('aria-expanded',String(!folded));
      button.title=(folded?'Развернуть ':'Свернуть ')+(right?'свойства':'инструменты');button.setAttribute('aria-label',button.title);
      locate();
    }
    if(right)revealProperties=()=>{if($(body).hidden){state[innerWidth<1040?'compactFold':'folded']=false;show();}};
    button.onclick=()=>{state[right&&innerWidth<1040?'compactFold':'folded']=!$(body).hidden;write(pref+'.panels',panels);show();};
    let start;
    handle.onpointerdown=e=>{if(e.button)return;start={x:e.clientX,y:e.clientY,dx:right?$('workspace').clientWidth-el.offsetLeft-el.offsetWidth:el.offsetLeft,dy:el.offsetTop};handle.setPointerCapture(e.pointerId);};
    handle.onpointermove=e=>{if(!start)return;state.x=Math.max(2,start.dx+(e.clientX-start.x)*(right?-1:1));state.y=Math.max(2,start.dy+e.clientY-start.y);locate();};
    handle.onlostpointercapture=()=>{start=null;write(pref+'.panels',panels);};
    window.addEventListener('resize',show);show();
  }
  function activate(k){if(k!==tool)$('options').scrollTop=0;tool=k;if(k==='select')revealProperties();onChange();refresh();}
  for(const k of Object.keys(names)){
    const b=document.createElement('button');b.id=k;b.innerHTML=icon(k);b.title=names[k]+' ('+keys[k]+')';b.setAttribute('aria-label',names[k]);$('tool-list').append(b);
    if(k!=='undo'&&k!=='redo')b.onclick=()=>activate(k);
  }
  function change(field,value){
    if(['color','fill','second'].includes(field))pro.remember(value);
    if(field==='paint'&&tool==='shape'&&['horizontal','vertical','diagonal','cross'].includes(value))style().angle=value==='horizontal'?0:value==='vertical'?90:45;
    if(tool==='select')selectionAction(field,value);
    else{style()[field]=value;write(pref,styles);}
    refresh();if(tool!=='select')onChange();
  }
  for(const [value,title] of Object.entries(colors)){
    const b=document.createElement('button');b.title=title;b.setAttribute('aria-label',title);b.dataset.color=value;b.style.background=value;
    b.onclick=()=>change('color',value);$('colors').append(b);
  }
  for(const [key,name] of Object.entries(shapes)){
    const b=document.createElement('button');b.dataset.kind=key;b.title=name;b.setAttribute('aria-label',name);
    const s={shape:key==='dashLine'?'line':key,points:[[3,5],[21,19]],widthMm:1.6,color:'currentColor',lineStyle:key==='dashLine'?'dash':'solid',fill:null};
    b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+QuantumInkShapes.svg(Object.hasOwn(pro.extra,key)?QuantumInkAppearance.art(s):s).replace('data-ink-shape','data-example')+'</svg>';
    b.onclick=()=>{kind=key;refresh();onChange();};$('shape-kind').append(b);
  }
  function refresh(){
    const s=style(),sel=tool==='select',eraser=tool==='eraser',has=!sel||!!selected.length;
    const image=sel&&selected.length===1&&selected[0].tool==='image'?selected[0]:null;
    const imageEnabled=!!(window.frameElement?.studioInk||window.parent.QuantumOfficeInkHost)?.images;
    $('image-insert').hidden=!imageEnabled||!sel;
    $('eraser-options').hidden=!eraser;$('erase-shapes').checked=eraseShapes;$('erase-images').checked=eraseImages;
    $('image-properties').hidden=!imageEnabled||!image;$('image-layers').hidden=!imageEnabled||!sel||!selected.length;
    if(image){const fields={'image-width':image.width,'image-angle':image.rotation,'crop-left':100*image.crop.left,'crop-top':100*image.crop.top,'crop-right':100*(1-image.crop.right),'crop-bottom':100*(1-image.crop.bottom)};for(const [id,value] of Object.entries(fields))if(document.activeElement!==$(id))$(id).value=Number(value.toFixed(5));}
    const applies=fn=>sel?selected.some(fn):fn(settings());
    for(const k of Object.keys(keys).slice(0,5))$(k).setAttribute('aria-pressed',String(k===tool));
    $('option-title').textContent=names[tool];$('shape-option').hidden=tool!=='shape';
    for(const b of $('shape-kind').children)b.setAttribute('aria-pressed',String(kind===b.dataset.kind));
    $('selection-actions').hidden=!sel||!selected.length;$('selection-count').textContent='Выбрано: '+selected.length;
    $('duplicate').disabled=$('remove').disabled=!selected.length;
    const onlyImages=sel&&selected.length>0&&selected.every(s=>s.tool==='image');
    $('palette-option').hidden=!has||eraser||onlyImages;$('width-option').hidden=!has||onlyImages;
    $('fill-option').hidden=!applies(v=>v.tool==='shape'&&QuantumInkShapes.closed(v.shape));
    $('stroke-option').hidden=!applies(v=>v.tool==='shape');$('opacity-option').hidden=!applies(v=>v.tool==='marker');
    const marker=selected.find(v=>v.tool==='marker')||s,shape=selected.find(v=>v.tool==='shape')||s;
    $('color').value=s.color||'#000000';$('filled').checked=!!shape.fill;$('fill').value=shape.fill||shape.fillColor||'#d1e5df';$('fill').disabled=!$('filled').checked;
    $('line-style').value=!pro.advanced&&!sel&&shape.lineStyle==='dashDot'?'dash':shape.lineStyle||'solid';$('opacity').value=Math.round((1-(marker.opacity??.5))*100);$('alpha').textContent=$('opacity').value+'%';
    for(const b of $('colors').children)b.setAttribute('aria-pressed',String(b.dataset.color===s.color));
    const w=$('width'),field=eraser?'eraserPx':'widthMm';w.min=eraser?4:.1;w.max=eraser?100:25;w.step=eraser?1:.01;
    if(document.activeElement!==w)w.value=s[field]??.6;$('unit').textContent=eraser?'px':'мм';
    $('presets').replaceChildren(...(eraser?[12,24,48]:tool==='marker'?[3,5,8]:tool==='flat'?[4,8,12]:['brush','nib','pencil'].includes(tool)?[1,2.5,5]:[.3,.6,1.2]).map(n=>{
      const b=document.createElement('button');b.textContent=n;b.setAttribute('aria-pressed',String(s[field]===n));b.onclick=()=>change(field,n);return b;
    }));
    const preview=$('sample');preview.toggleAttribute('hidden',sel||tool==='shape');
    const diameter=eraser?s.eraserPx:Math.min(90,s.widthMm*96/25.4*zoom),height=Math.max(32,diameter+4);
    preview.setAttribute('viewBox','0 0 170 '+height);preview.style.height=height+'px';
    preview.innerHTML=eraser?'<circle cx="85" cy="'+height/2+'" r="'+diameter/2+'" fill="none" stroke="currentColor"/>':
      '<path d="M12 '+height/2+' Q40 3 78 '+height/2+' T158 '+height/2+'" fill="none" stroke="'+(s.color||'#000000')+'" stroke-width="'+diameter+'" opacity="'+(s.opacity??1)+'" stroke-linecap="round"/>';
    pro.render(tool,kind,s,selected);locate();
  }
  $('erase-shapes').onchange=e=>{eraseShapes=e.target.checked;onChange();};$('erase-images').onchange=e=>{eraseImages=e.target.checked;onChange();};
  $('width').onchange=e=>{if(e.target.value&&e.target.validity.valid)change(tool==='eraser'?'eraserPx':'widthMm',e.target.valueAsNumber);};
  $('width').onkeydown=e=>{if(e.key==='Enter')e.target.blur();};
  $('color').oninput=e=>change('color',e.target.value);$('line-style').onchange=e=>change('lineStyle',e.target.value);
  $('opacity').onchange=e=>change('opacity',(e.target.max==='100'?e.target.valueAsNumber:100-e.target.valueAsNumber)/100);
  $('filled').onchange=e=>change('fill',e.target.checked?$('fill').value:null);$('fill').oninput=e=>change('fill',e.target.value);
  for(const [id,title] of [['duplicate','Дублировать'],['remove','Удалить (Delete)']]){
    $(id).innerHTML=icon(id);$(id).title=title;$(id).setAttribute('aria-label',title);$(id).onclick=()=>selectionAction(id);
  }
  $('image-width').onchange=e=>selectionAction('imageWidth',e.target.valueAsNumber);
  $('image-angle').onchange=e=>selectionAction('rotation',e.target.valueAsNumber);
  $('crop-apply').onclick=()=>selectionAction('crop',{left:$('crop-left').valueAsNumber/100,top:$('crop-top').valueAsNumber/100,right:1-$('crop-right').valueAsNumber/100,bottom:1-$('crop-bottom').valueAsNumber/100});
  $('crop-reset').onclick=()=>selectionAction('crop',{left:0,top:0,right:1,bottom:1});
  for(const button of document.querySelectorAll('[data-layer]'))button.onclick=()=>selectionAction('reorder',button.dataset.layer);
  panel('dock','grip','collapse','tool-list',false);panel('properties','grip-right','dismiss','options',true);
  pro.init();refresh();return {settings,locate,close(){},activate,selection(list){selected=list;refresh();},scale(n){zoom=n;refresh();},shortcut(code){return Object.keys(keys).find(k=>(pro.advanced||!$(k).hidden)&&'Key'+keys[k]===code);}};
}
