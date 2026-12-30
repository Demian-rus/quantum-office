function inkFocusRail(rail,e){
    if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    const items=[...rail.querySelectorAll('button')].filter(b=>!b.disabled&&!b.hidden&&b.getClientRects().length);
    const i=items.indexOf(e.target);if(i<0)return;e.preventDefault();e.stopPropagation();
    items[e.key==='Home'?0:e.key==='End'?items.length-1:(i+(['ArrowDown','ArrowRight'].includes(e.key)?1:-1)+items.length)%items.length].focus();
}

function inkShapeFamily(key){
 if(['line','dashLine','arrow','doubleArrow','polyline','curve','arc'].includes(key))return 'paths';
 if(['triangle','rightTriangle','angle','rightAngle'].includes(key))return 'angles';
 return 'areas';
}
function inkFilterShapes(list,family){
 for(const b of list.children)b.toggleAttribute('data-family-hidden',family!=='all'&&family!==inkShapeFamily(b.dataset.kind));
}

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
  // Each pen slot owns its whole profile. Never copy a partial slot into a
  // shared brush style: absent fields in INK01 settings get type-local defaults.
  const penKinds=['pen','marker','pencil','brush','nib','flat'];
  const tipDefaults={
    pen:{color:'#000000',widthMm:.6,opacity:1,angle:45,pressureCurve:'flat'},
    marker:{color:'#f4cc43',widthMm:5,opacity:.5,angle:45,pressureCurve:'flat'},
    pencil:{color:'#31445a',widthMm:1.25,opacity:.9,angle:45,pressureCurve:'flat'},
    brush:{color:'#1767ac',widthMm:3,opacity:1,angle:45,pressureCurve:'normal'},
    nib:{color:'#0e766c',widthMm:2.4,opacity:1,angle:40,pressureCurve:'flat'},
    flat:{color:'#f5ba31',widthMm:9,opacity:.42,angle:90,pressureCurve:'flat'}
  };
  const samplePresets=[{tool:'pen',color:'#172631',widthMm:.36},{tool:'pen',color:'#225da7',widthMm:.6},{tool:'pen',color:'#be4237',widthMm:.6}];
  function favoriteProfile(index,value){
    const base=samplePresets[index],v=value&&typeof value==='object'?value:{},tool=penKinds.includes(v.tool)?v.tool:base.tool;
    const f={...tipDefaults[tool],stabilization:0,...(tool===base.tool?base:{}),tool};
    if(typeof v.color==='string'&&/^#[a-f0-9]{6}$/i.test(v.color))f.color=v.color;
    for(const [k,min,max] of [['widthMm',.1,25],['angle',0,360],['opacity',.05,1]])if(Number.isFinite(v[k])&&v[k]>=min&&v[k]<=max)f[k]=v[k];
    if([0,1,2,3].includes(v.stabilization))f.stabilization=v.stabilization;
    if(['normal','soft','firm','flat'].includes(v.pressureCurve))f.pressureCurve=v.pressureCurve;
    return f;
  }
  const favoriteKey=pref+'.favorite-pens',priorFavorites=read(favoriteKey),favorites=samplePresets.map((_,i)=>favoriteProfile(i,priorFavorites?.[i]));
  const saveFavorites=()=>write(favoriteKey,favorites);
  const oldChoice=read(pref+'.writing-choice'),validSlot=i=>Number.isInteger(i)&&i>=0&&i<favorites.length;
  let activeFavorite=validSlot(oldChoice?.slot)?oldChoice.slot:oldChoice?.slot===-1&&penKinds.includes(oldChoice.tool)?-1:0;
  let tool=activeFavorite>=0?favorites[activeFavorite].tool:oldChoice.tool,kind='arrow',selected=[],zoom=1,eraseShapes=false,eraseImages=false,penOnly=read(pref+'.penOnly')===true,lastPen=tool,lastFavorite=activeFavorite,swapped=false;
  // Render the configured material through the very same Gesture + SVG path
  // used on the document. Preview scale belongs to chrome, not paper zoom.
  function sampleMarkup(p,width=170,height=48,scale=96/25.4){
    const t=p.tool==='pen'&&p.opacity<1?'inkPen':p.tool,diam=p.widthMm*scale,pad=Math.min(width*.4,Math.max(4,diam/2+3)),amp=Math.max(0,Math.min(height*.18,(height-diam-5)/2));
    const curve=t==='pen'||t==='brush'?p.pressureCurve:'normal',map=n=>curve==='flat'?.65:curve==='soft'?Math.sqrt(n):curve==='firm'?n*n:n;
    const data=Array.from({length:36},(_,i)=>({x:(pad+(width-2*pad)*i/35)/scale,y:(height/2-amp*Math.sin(i/35*Math.PI*2))/scale,pressure:map(.2+.65*Math.sin(i/35*Math.PI)),time:i*8}));
    const g=new QuantumInk.Gesture(t,p.color,p.widthMm,scale,data[0]);g.configure({stabilization:p.stabilization,pressureCurve:p.pressureCurve,pressureSource:true});if(t==='marker'||g.pro)g.style.opacity=p.opacity;if(g.pro)g.style.angle=p.angle;
    for(const pt of data.slice(1))g.move(pt,{terminal:pt===data.at(-1)});
    return '<g transform="scale('+scale+')">'+QuantumInk.strokeSVG(g.finish())+'</g>';
  }
  const panels=read(pref+'.panels')||{},panelState=id=>panels[id]||={x:7,y:6,attached:true};
  // Legacy saved offsets are explicit placements. New palettes follow the sheet
  // until the user drags them. This is view state; never edit page/model units.
  const attachPanels=()=>{for(const id of ['dock','properties'])Object.assign(panelState(id),{x:7,y:6,attached:true});write(pref+'.panels',panels);locate();};
  $('ink-dock-reset').onclick=()=>{attachPanels();const menu=$('ink-dock-reset').closest('details');if(menu){menu.open=false;menu.querySelector('summary')?.focus();}};
  const sheetMenu=$('ink-sheet-options').closest('details');
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&sheetMenu.open&&sheetMenu.contains(e.target)){e.preventDefault();e.stopPropagation();sheetMenu.open=false;sheetMenu.querySelector('summary').focus();}});
  document.addEventListener('pointerdown',e=>{if(sheetMenu.open&&!sheetMenu.contains(e.target))sheetMenu.open=false;});

  const style=()=>tool==='select'?(selected[0]||{}):activeFavorite>=0&&penKinds.includes(tool)?favorites[activeFavorite]:styles[tool==='shape'?kind:tool];
  const pro=createInkProfessional({$,read,write,pref,names,keys,paths,shapes,styles,change,selectionAction,activate,refresh,activeStyle:style,
    compact(){
      if(Object.hasOwn(pro.extra,kind))kind='arrow';
      if(QuantumInkAppearance.tools.includes(tool))activate('pen');

    },
    apply(key){if(Object.hasOwn(shapes,key)){kind=key;activate('shape')}else activate(key)}
  });
  const settings=()=>{
    const s=style(),advanced=pro.advanced;
    return {...s,eraserPx:styles.eraser.eraserPx,penOnly,zoom,onZoom:(next,point)=>window.dispatchEvent(new CustomEvent('ink01-pinch',{detail:{zoom:next,x:point.x,y:point.y}})),...(!advanced&&s.lineStyle==='dashDot'?{lineStyle:'dash'}:{}),advanced,snap:pro.snap,snapObjects:pro.snapObjects,guide:pro.guide,guideLength:pro.guideLength,guideStep:pro.guideStep,region:pro.region,eraseMode:pro.eraseMode,eraseShapes,eraseImages,tool:tool==='pen'&&s.opacity<1?'inkPen':tool,shape:kind==='dashLine'?'line':kind};
  };
  function locate(){
    const space=$('workspace'),w=space.clientWidth,h=space.clientHeight;
    if(!w||!h)return;
    const compact=w<1040,only=document.body.dataset.ink01Only==='true',prop=$('properties'),dock=$('dock');
    const hidden=el=>el.hidden||el.dataset.ink01Closed==='true';
    const pw=Math.max(210,Math.min(compact?Math.floor(w*.4):Math.floor(w*.46),panelState('properties').width||320));
    prop.style.width=pw+'px';prop.style.minWidth='0';
    const dVisible=!hidden(dock)||only,pVisible=!hidden(prop)&&!prop.classList.contains('folded')&&!only;
    const shelfWidth=104,dw=dVisible?shelfWidth:0,ps=pVisible?pw:0;
    // Draw the two workstations closer together on a wide desk. The inset is
    // derived only from workspace width and configured panel width; neither
    // zoom nor scroll nor document geometry can affect the attached position.
    const inset=compact?7:Math.max(7,Math.floor((w-1220-shelfWidth-pw-14)/2));
    // Manually placed panels reserve their actual screen-space lane just as
    // attached panels do. Bound an inward drag by the available central canvas
    // width, independent of page coordinates. This also keeps fit/scroll edges
    // reachable when the two shelves are swapped for a left-handed writer.
    const lanes=Number(!!dw)+Number(!!ps),minCanvas=Math.min(340,Math.max(100,Math.floor(w*.35)));
    const maxInset=Math.max(2,Math.floor((w-dw-ps-minCanvas-7*lanes)/Math.max(1,lanes)));
    const position=id=>{const state=panelState(id);return Math.max(2,Math.min(state.attached===true?inset:Number(state.x)||7,maxInset));};
    const dg=dw?dw+position('dock')+7:0,pg=ps?ps+position('properties')+7:0;
    space.style.setProperty('--ink02-left',(swapped?pg:dg)+'px');
    space.style.setProperty('--ink02-right',(swapped?dg:pg)+'px');
    for(const id of ['dock','properties']){
      const el=$(id),right=(id==='properties')!==swapped,state=panelState(id),isProp=id==='properties';
      el.style.transform='none';el.style[right?'left':'right']='auto';
      if(isProp){el.style.height=Math.max(60,h-24)+'px';el.style.maxHeight='none';}
      else{el.style.height='';el.style.maxHeight=Math.max(60,h-12)+'px';}
      const height=isProp?Math.max(60,h-24):Math.min(h-12,el.offsetHeight||h-12);
      const x=position(id);
      const y=state.attached===true?6:Math.max(2,Math.min(Number(state.y)||6,Math.max(2,h-height-2)));
      el.style[right?'right':'left']=x+'px';el.style.top=y+'px';el.dataset.attached=String(state.attached===true);
    }
  }
  let revealProperties=()=>{};
  function panel(id,grip,toggle,body,right){
    const state=panelState(id),el=$(id),handle=$(grip),button=$(toggle);
    handle.innerHTML=icon('grip');handle.title=handle.getAttribute('aria-label');
    const compact=()=>right&&$('workspace').clientWidth<1040;
    const key=()=>compact()?'compactFold':'folded';
    function show(){
      const only=document.body.dataset.ink01Only==='true',folded=only?right:(state[key()]??(right&&compact()));
      el.classList.toggle('folded',folded);$(body).hidden=folded;
      button.innerHTML=icon(folded!==right?'expand':'collapse');button.setAttribute('aria-expanded',String(!folded));
      button.title=(folded?'Развернуть ':'Свернуть ')+(right?'свойства':'инструменты');button.setAttribute('aria-label',button.title);
      if(right&&$('ink01-properties-trigger'))$('ink01-properties-trigger').setAttribute('aria-expanded',String(!folded));
      locate();
    }
    if(right)revealProperties=()=>{if(el.dataset.ink01Closed==='true')$('ink01-return-props')?.click();if($(body).hidden){state[key()]=false;show();}};
    el.ink01Reveal=()=>{state[key()]=false;show();};el.ink01Refresh=show;
    button.onclick=()=>{state[key()]=!$(body).hidden;write(pref+'.panels',panels);show();};
    let start;
    handle.onkeydown=e=>{
      if(document.body.dataset.ink01Pinned==='true')return;
      if(e.key==='Home'){e.preventDefault();Object.assign(state,{x:7,y:6,attached:true});}
      else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();const step=e.shiftKey?16:4;
        const x=(right!==swapped)?$('workspace').clientWidth-el.offsetLeft-el.offsetWidth:el.offsetLeft;
        state.x=Math.max(2,x+((e.key==='ArrowRight')-(e.key==='ArrowLeft'))*step*((right!==swapped)?-1:1));
        state.y=Math.max(2,el.offsetTop+((e.key==='ArrowDown')-(e.key==='ArrowUp'))*step);state.attached=false;
      }else return;write(pref+'.panels',panels);locate();
    };
    handle.onpointerdown=e=>{if(e.button||document.body.dataset.ink01Pinned==='true')return;start={x:e.clientX,y:e.clientY,dx:(right!==swapped)?$('workspace').clientWidth-el.offsetLeft-el.offsetWidth:el.offsetLeft,dy:el.offsetTop};handle.setPointerCapture(e.pointerId);};
    handle.onpointermove=e=>{if(!start||Math.hypot(e.clientX-start.x,e.clientY-start.y)<2)return;state.attached=false;state.x=Math.max(2,start.dx+(e.clientX-start.x)*((right!==swapped)?-1:1));state.y=Math.max(2,start.dy+e.clientY-start.y);locate();};
    handle.onlostpointercapture=()=>{start=null;write(pref+'.panels',panels);};
    if(right){const resize=document.createElement('button');resize.id='ink02-property-resize';resize.type='button';resize.dataset.qoCommand='tool';resize.title='Ширина свойств: перетащить; стрелки меняют, Home возвращает';resize.setAttribute('aria-label',resize.title);resize.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M7 3v18M17 3v18M3 12l5-4v8zM21 12l-5-4v8z"/></svg>';el.querySelector('.property-head').append(resize);let drag=null;
      const resizeTo=width=>{state.width=Math.max(210,Math.min(520,width));locate();};
      resize.onpointerdown=e=>{if(e.button)return;drag={x:e.clientX,width:el.offsetWidth};resize.setPointerCapture(e.pointerId);};resize.onpointermove=e=>{if(drag)resizeTo(drag.width+(e.clientX-drag.x)*(swapped?1:-1));};resize.onlostpointercapture=()=>{drag=null;write(pref+'.panels',panels);};resize.onkeydown=e=>{if(!['Home','ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();resizeTo(e.key==='Home'?320:el.offsetWidth+(e.key==='ArrowRight'?12:-12));write(pref+'.panels',panels);};}
    window.addEventListener('resize',show);show();
  }
  function activate(k,slot=-1){
    const next=validSlot(slot)&&penKinds.includes(k)?slot:-1;
    if(k!==tool||next!==activeFavorite)$('options').scrollTop=0;
    if(k!=='shape')globalThis.QuantumInkInsert?.cancel?.();
    activeFavorite=next;tool=k;
    if(penKinds.includes(k)){lastPen=k;lastFavorite=next;write(pref+'.writing-choice',{tool:k,slot:next});}
    if(k==='select'||k==='shape')revealProperties();
    onChange();refresh();
  }
  function chooseFavorite(i,open=false){if(!validSlot(i))return;if(activeFavorite!==i||tool!==favorites[i].tool)activate(favorites[i].tool,i);else if(open)revealProperties();}
  function restoreWriting(){if(validSlot(lastFavorite))chooseFavorite(lastFavorite);else activate(lastPen);}
  for(const k of Object.keys(names)){
    const b=document.createElement('button');b.id=k;b.dataset.qoCommand='tool';b.innerHTML=icon(k);b.title=names[k]+' ('+keys[k]+')';b.setAttribute('aria-label',names[k]);$('tool-list').append(b);
    if(k!=='undo'&&k!=='redo')b.onclick=()=>{if(k==='shape'&&globalThis.QuantumInkInsert?.open)return globalThis.QuantumInkInsert.open();if(k===tool&&activeFavorite<0)revealProperties();activate(k);};
  }
  $('tool-list').addEventListener('keydown',e=>inkFocusRail($('tool-list'),e));
  function change(field,value){
    if(['color','fill','second'].includes(field))pro.remember(value);
    if(field==='paint'&&tool==='shape'&&['horizontal','vertical','diagonal','cross'].includes(value))style().angle=value==='horizontal'?0:value==='vertical'?90:45;
    if(tool==='select')selectionAction(field,value);
    else{style()[field]=value;if(activeFavorite>=0&&penKinds.includes(tool))saveFavorites();else write(pref,styles);}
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
  $('shape-family').onchange=()=>{inkFilterShapes($('shape-kind'),$('shape-family').value);locate();};
  function refresh(){
    const s=style(),sel=tool==='select',eraser=tool==='eraser',has=!sel||!!selected.length;
    const image=sel&&selected.length===1&&selected[0].tool==='image'?selected[0]:null;
    const imageEnabled=!!(window.frameElement?.studioInk||window.parent.QuantumOfficeInkHost)?.images;
    $('image-insert').hidden=!imageEnabled||!sel;
    $('eraser-options').hidden=!eraser;$('erase-shapes').checked=eraseShapes;$('erase-images').checked=eraseImages;
    $('image-properties').hidden=!imageEnabled||!image;$('image-layers').hidden=!sel||!selected.length;
    if(image){const fields={'image-width':image.width,'image-angle':image.rotation,'crop-left':100*image.crop.left,'crop-top':100*image.crop.top,'crop-right':100*(1-image.crop.right),'crop-bottom':100*(1-image.crop.bottom)};for(const [id,value] of Object.entries(fields))if(document.activeElement!==$(id))$(id).value=Number(value.toFixed(5));}
    const applies=fn=>sel?selected.some(fn):fn(settings());
    for(const k of ['select','pen','marker','eraser','shape','pencil','brush','nib','flat'])$(k).setAttribute('aria-pressed',String(k===tool&&activeFavorite<0));
    const objectName=sel&&selected.length===1?(s.kind==='solid3d'?QW_SOLIDS_ALL[s.solidKind]?.[0]:s.kind==='geometry2d'?QuantumInkGeometry2D.definitions.find(d=>d[0]===s.geom.type)?.[1]:null):null;
    $('option-title').textContent=activeFavorite>=0&&penKinds.includes(tool)?'Ручка '+(activeFavorite+1):objectName||names[tool];$('shape-option').hidden=tool!=='shape';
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
      const b=document.createElement('button');b.textContent=n.toLocaleString('ru-RU');b.setAttribute('aria-label',b.textContent+' '+(eraser?'px':'мм'));b.setAttribute('aria-pressed',String(s[field]===n));b.onclick=()=>change(field,n);return b;
    }));
    const preview=$('sample');preview.toggleAttribute('hidden',sel||tool==='shape');
    const diameter=eraser?s.eraserPx:Math.min(90,s.widthMm*96/25.4*zoom),height=Math.max(32,diameter+4);
    preview.setAttribute('viewBox','0 0 170 '+height);preview.style.height=height+'px';
    preview.innerHTML=eraser?'<circle cx="85" cy="'+height/2+'" r="'+diameter/2+'" fill="none" stroke="currentColor"/>':
      '<path d="M12 '+height/2+' Q40 3 78 '+height/2+' T158 '+height/2+'" fill="none" stroke="'+(s.color||'#000000')+'" stroke-width="'+diameter+'" opacity="'+(s.opacity??1)+'" stroke-linecap="round"/>';
    pro.render(tool,kind,s,selected,activeFavorite>=0);
    if(penKinds.includes(tool)){
      const sample=favoriteProfile(activeFavorite>=0?activeFavorite:0,{...s,tool}),scale=96/25.4,h=Math.max(48,Math.ceil(sample.widthMm*scale+22));
      preview.setAttribute('viewBox','0 0 170 '+h);preview.style.height=h+'px';preview.innerHTML=sampleMarkup(sample,170,h,scale);
    }
    const tipRow=$('ink02-pen-properties');if(tipRow){tipRow.hidden=activeFavorite<0||!penKinds.includes(tool);$('options').classList.toggle('ink02-favorite-selected',!tipRow.hidden);$('mode-label').hidden=!tipRow.hidden;$('ink-default-profiles').hidden=!tipRow.hidden;$('ink02-pen-reset').hidden=tipRow.hidden;if(!tipRow.hidden){$('ink02-pen-tip').value=tool;$('ink02-pen-reset').textContent='Сбросить ручку '+(activeFavorite+1);}}
    for(const [i,p] of favorites.entries()){
      const b=$('ink01-favorite-'+i);if(!b)continue;b.setAttribute('aria-pressed',String(activeFavorite===i));b.title='Ручка '+(i+1)+' · '+names[p.tool]+' · '+p.widthMm.toLocaleString('ru-RU')+' мм. Повторное нажатие — свойства';b.setAttribute('aria-label',b.title);
      const v=b.querySelector('svg'),key=JSON.stringify(p);if(b.dataset.sample!==key){b.dataset.sample=key;const rgb=[1,3,5].map(i=>parseInt(p.color.slice(i,i+2),16)/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4),luminance=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;v.dataset.ink03SamplePaper=luminance>.36?'dark':'light';v.innerHTML=sampleMarkup(p,32,22,Math.min(96/25.4,14/p.widthMm));}
    }
    if($('ink01-pen-proof-row'))$('ink01-pen-proof-row').hidden=!penKinds.includes(tool);globalThis.QuantumInkInsert?.inspector?.(selected,selectionAction);inkFilterShapes($('shape-kind'),$('shape-family').value);$('shape-current').textContent=shapes[kind]||'';locate();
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
  pro.init();
  // Reparent, do not duplicate buttons: mouse, keyboard and Undo keep the same owners.
  const rail=$('tool-list');
  const dockHead=document.createElement('div');dockHead.className='ink03-dock-head';$('grip').before(dockHead);dockHead.append($('grip'),$('collapse'));
  const group=(id,label,caption,ids)=>{const g=document.createElement('div');g.id=id;g.className='ink-command-group';g.setAttribute('role','group');g.setAttribute('aria-label',label);const t=document.createElement('span');t.className='ink03-group-caption';t.textContent=caption;t.setAttribute('aria-hidden','true');g.append(t);rail.append(g);for(const id of ids){const b=$(id);if(b)g.append(b);}return g;};
  const favoriteGroup=group('ink03-favorites','Мои ручки','Мои ручки',[]);favoriteGroup.classList.add('ink01-favorite-pens');
  for(let i=0;i<3;i++){const b=document.createElement('button');b.type='button';b.id='ink01-favorite-'+i;b.dataset.qoCommand='tool';b.innerHTML='<span aria-hidden="true">'+(i+1)+'</span><svg viewBox="0 0 32 22" aria-hidden="true"></svg>';b.onclick=()=>chooseFavorite(i,true);favoriteGroup.append(b);}
  group('ink-writing-group','Письмо и рисование','Письмо',['pen','pencil','brush','nib','marker','flat']);
  group('ink03-edit-group','Правка','Правка',['eraser','select']);
  group('ink-construction-group','Вставка','Вставка',['shape']);
  group('ink-history-group','История изменений','История',['undo','redo']);
  const extraGroup=group('ink-palette-group','Свойства и инструменты','',[]);const propBtn=document.createElement('button');propBtn.id='ink01-properties-trigger';propBtn.type='button';propBtn.title='Свойства выбранного инструмента';propBtn.setAttribute('aria-label',propBtn.title);propBtn.setAttribute('aria-controls','options');propBtn.setAttribute('aria-expanded',String(!$('options').hidden));propBtn.dataset.qoCommand='tool';paths.sliders='M3 7h7 M15 7h6 M3 17h3 M11 17h10 M10 3v8 M7 13v8';propBtn.innerHTML=icon('sliders');extraGroup.append(propBtn);propBtn.onclick=()=>{if($('properties').dataset.ink01Closed==='true')$('ink01-return-props')?.click();else $('dismiss').click();};
  // Saved presets remain in the inspector; no hidden writing-tool overflow menu.
  const modeButton=$('ink-mode');if(modeButton){$('options').append(modeButton);modeButton.hidden=true;}
  function scienceButtons(launch,withShortcuts=false){
    const group=$('ink-construction-group');
    for(const [id,title,key,path] of [['ink03-graph','Открыть редактор графика (Shift+G)','graph','M4 3v17h17 M6 16c3-10 5 0 8-7s5-5 7-5'],['ink03-diagram','Открыть редактор схемы (Shift+D)','diagram','M3 3h7v7H3z M15 14h6v7h-6z M10 6h7v8 M6 10v7h9']]){
      let b=$(id);if(!b){b=document.createElement('button');b.type='button';b.id=id;b.dataset.qoCommand='tool';paths[key]=path;b.innerHTML=icon(key);b.title=withShortcuts?title:title.replace(/ \(Shift\+[GD]\)$/,'');b.setAttribute('aria-label',b.title);b.setAttribute('aria-haspopup','dialog');group.append(b);}b.onclick=()=>launch(key);
    }
    const chooser=$('ink-bank-science');if(chooser){paths.scienceChooser='M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z';if(chooser.parentElement!==extraGroup){extraGroup.append(chooser);chooser.innerHTML=icon('scienceChooser');}}
  }
  const penProperties=document.createElement('section');penProperties.id='ink02-pen-properties';penProperties.innerHTML='<label class="qo-field"><span>Наконечник</span><select id="ink02-pen-tip"></select></label>';
  for(const k of penKinds)penProperties.querySelector('select').add(new Option(names[k],k));$('width-option').before(penProperties);
  $('ink02-pen-tip').onchange=e=>{if(activeFavorite<0||!penKinds.includes(e.target.value))return;const i=activeFavorite;favorites[i]=favoriteProfile(i,{...favorites[i],tool:e.target.value});saveFavorites();activate(favorites[i].tool,i);};
  $('sample').insertAdjacentHTML('afterend','<section id="ink01-pen-proof-row"><label class="qo-choice"><input id="ink01-pen-only" type="checkbox"><span>Писать только пером</span></label><small>Проба пера · не сохраняется</small><svg id="ink01-pen-proof" viewBox="0 0 170 46" aria-label="Пробное поле пера"></svg><button id="ink01-proof-clear" type="button">Очистить пробу</button></section>');
  const assign=document.createElement('details');assign.id='ink01-fav-editor';assign.innerHTML='<summary>Скопировать настройки в другую ручку</summary><label class="qo-field">Ручка <select id="ink01-fav-slot"><option value="0">Первая</option><option value="1">Вторая</option><option value="2">Третья</option></select></label><button type="button" id="ink01-fav-save" data-qo-command="command">Копировать настройки</button>';$('ink01-pen-proof-row').append(assign);
  $('ink01-fav-save').onclick=()=>{if(!penKinds.includes(tool))return;const i=Number($('ink01-fav-slot').value);if(!validSlot(i)||i===activeFavorite)return;favorites[i]=favoriteProfile(i,{...style(),tool});saveFavorites();chooseFavorite(i);assign.open=false;};
  const reset=document.createElement('button');reset.id='ink02-pen-reset';reset.type='button';reset.dataset.qoCommand='command';reset.textContent='Сбросить ручку';$('ink01-pen-proof-row').append(reset);
  reset.onclick=()=>{if(!validSlot(activeFavorite))return;const i=activeFavorite;favorites[i]=favoriteProfile(i,null);saveFavorites();activate(favorites[i].tool,i);};
  $('ink01-pen-only').checked=penOnly;$('ink01-pen-only').onchange=e=>{penOnly=e.target.checked;write(pref+'.penOnly',penOnly);onChange();};const proof=globalThis.QuantumInkSurface?.bindPenProof?.($('ink01-pen-proof'),{settings});$('ink01-proof-clear').onclick=()=>proof?.clear?.();
  $('shape-kind').addEventListener('click',()=>globalThis.QuantumInkInsert?.cancel?.(),true);
  globalThis.QuantumInkInsert?.bind?.({activate:()=>activate('shape'),restorePen:restoreWriting,getLastPen:()=>lastPen,getTool:()=>tool,trigger:name=>$(name)?.click()});
  saveFavorites();refresh();return {settings,locate,scienceButtons,refreshPanels(){for(const id of ['dock','properties'])$(id).ink01Refresh?.();},close(){},activate,setSide(v){swapped=v;for(const id of ['dock','properties'])$(id).ink01Refresh?.();locate();},openPanel(id){$(id)?.ink01Reveal?.();},selection(list){selected=list;refresh();},scale(n){zoom=n;refresh();},shortcut(code){return Object.keys(keys).find(k=>(pro.advanced||!$(k).hidden)&&'Key'+keys[k]===code);}};
}
