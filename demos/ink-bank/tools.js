/* Drawing controls belong to the editor host. Geometry and history live in Ink. */
function createInkTools(onChange) {
  const $=id=>document.getElementById(id);
  const dock=$('dock'), options=$('options'), workspace=$('workspace');
  const labels={select:'Выделение',pen:'Ручка',marker:'Маркер',eraser:'Ластик',shape:'Геометрические фигуры',palette:'Палитра',undo:'Отменить',redo:'Повторить'};
  const names={line:'Отрезок',arrow:'Стрелка',doubleArrow:'Двусторонняя стрелка',rectangle:'Прямоугольник',ellipse:'Эллипс',triangle:'Треугольник',rightTriangle:'Прямоугольный треугольник'};
  const paths={
    select:'M5 3l14 10-7 1-3 7z', pen:'M4 20l1-5L16 4l4 4L9 19z M14 6l4 4',
    marker:'M6 17l-3 4 6-1 2-3 M6 13l9-10 6 6-10 9z',eraser:'M3 14l9-10 9 8-8 9H9z M8 9l9 8',
    shape:'M3 19L13 3l9 16z M3 21h18',palette:'M12 3a9 9 0 100 18c4 0 0-5 3-6h2c7-1 3-12-5-12z M7 11h.2 M10 7h.2 M15 7h.2 M18 10h.2',
    undo:'M9 5l-6 6 6 5 M4 11h10a6 6 0 016 6',redo:'M15 5l6 6-6 5 M20 11H10a6 6 0 00-6 6',
    collapse:'M14 6l-6 6 6 6',expand:'M9 6l6 6-6 6'
  };
  const icon=key=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[key]+'"/></svg>';
  const colors={'#000000':'Чёрный','#2266ab':'Синий','#19805e':'Зелёный','#be4237':'Красный','#f4cc43':'Жёлтый'};
  const presets={pen:[.3,.6,1],marker:[3,5,8],eraser:[12,24,48],shape:[.3,.6,1.2]};
  const prefsKey='quantum-ink-lab.tool-settings.v1';
  const styles={pen:{color:'#000000',widthMm:.6},marker:{color:'#f4cc43',widthMm:5},eraser:{eraserPx:24}};
  for(const key of Object.keys(names))styles[key]={color:'#000000',widthMm:.6,fill:null,fillColor:'#d1e5df'};
  try{
    const saved=JSON.parse(localStorage.getItem(prefsKey));
    for(const [key,base] of Object.entries(styles)){
      for(const field of Object.keys(base)){
        const value=saved?.[key]?.[field];
        if(['color','fillColor','fill'].includes(field) && /^#[0-9a-f]{6}$/i.test(value))base[field]=value;
        if(field==='eraserPx' && Number.isInteger(value) && value>=4 && value<=100)base[field]=value;
        if(field==='widthMm' && Number.isFinite(value) && value>=.1 && value<=25)base[field]=value;
      }
    }
  }catch{}
  let tool='pen', shape='arrow', panel=null, offset={x:8,y:10};
  const style=()=>styles[tool==='shape'?shape:tool];
  const settings=()=>({tool,shape,...style()});
  const persist=()=>{try{localStorage.setItem(prefsKey,JSON.stringify(styles));}catch{}};
  function locate(){
    if(dock.hidden)return;
    const frame=$('publication'),sheet=frame.contentDocument?.querySelector('.qw-print-page');
    const paperLeft=frame.offsetLeft+(sheet?.getBoundingClientRect().left||0);
    dock.querySelector('.rail').style.maxHeight=Math.max(32,workspace.clientHeight-8)+'px';
    const available=paperLeft-dock.offsetWidth-4;
    const drawerWidth=panel?options.offsetWidth+6:0;
    const maxX=Math.max(0,Math.min(workspace.clientWidth-dock.offsetWidth,
      available>=drawerWidth?available-drawerWidth:available));
    dock.style.left=Math.max(0,Math.min(offset.x,maxX))+'px';
    dock.style.top=Math.max(0,Math.min(offset.y,workspace.clientHeight-dock.offsetHeight))+'px';
    options.style.top='0px';
    if(panel)options.style.top=Math.min(0,Math.max(-dock.offsetTop,workspace.clientHeight-dock.offsetTop-options.offsetHeight))+'px';
  }
  function close(){panel=null;options.hidden=true;$('palette').setAttribute('aria-expanded','false');}
  function refresh(){
    for(const key of ['select','pen','marker','eraser','shape'])$(key).setAttribute('aria-pressed',String(tool===key));
    $('palette').disabled=['select','eraser'].includes(tool);
    $('palette').setAttribute('aria-expanded',String(panel==='palette'));
    options.hidden=!panel;
    $('option-title').textContent=labels[panel==='palette'?'palette':tool];
    $('shape-option').hidden=panel!=='tool'||tool!=='shape';
    $('width-option').hidden=panel!=='tool';
    $('palette-option').hidden=panel!=='palette';
    $('fill-option').hidden=panel!=='tool'||tool!=='shape'||!QuantumInkShapes.closed(shape);
    if(tool!=='select'){
      const eraser=tool==='eraser', s=style(), field=eraser?'eraserPx':'widthMm',w=$('width');
      w.min=eraser?4:.1;w.max=eraser?100:25;w.step=eraser?1:.01;w.value=s[field];
      $('unit').textContent=eraser?'px':'мм';
      $('color').value=s.color||'#000000';
      $('fill').value=s.fillColor||'#d1e5df';$('filled').checked=!!s.fill;$('fill').disabled=!s.fill;
      $('presets').replaceChildren(...presets[tool].map(size=>{
        const b=document.createElement('button');b.textContent=String(size);b.setAttribute('aria-pressed',String(s[field]===size));
        b.onclick=()=>{s[field]=size;update();};return b;
      }));
      for(const b of $('colors').children)b.setAttribute('aria-pressed',String(s.color===b.dataset.color));
    }
    locate();
  }
  function update(){persist();refresh();onChange();}
  for(const key of Object.keys(labels)){
    const b=document.createElement('button');b.id=key;b.title=labels[key];b.setAttribute('aria-label',labels[key]);b.innerHTML=icon(key);
    $('tool-list').append(b);
    if(key==='undo'||key==='redo')continue;
    b.onclick=()=>{
      if(key==='palette'){panel=panel==='palette'?null:'palette';}
      else{panel=key==='select'||(key===tool && panel==='tool')?null:'tool';tool=key;}
      refresh();onChange();
    };
  }
  for(const [value,title] of Object.entries(names))$('shape-kind').add(new Option(title,value));
  $('shape-kind').value=shape;
  $('shape-kind').onchange=e=>{shape=e.target.value;refresh();onChange();};
  for(const [value,title] of Object.entries(colors)){
    const b=document.createElement('button');b.title=title;b.setAttribute('aria-label',title);b.dataset.color=value;b.style.background=value;
    b.onclick=()=>{style().color=value;update();};$('colors').append(b);
  }
  $('color').oninput=e=>{style().color=e.target.value;update();};
  $('filled').onchange=e=>{style().fill=e.target.checked?style().fillColor:null;update();};
  $('fill').oninput=e=>{style().fill=style().fillColor=e.target.value;update();};
  $('width').onchange=e=>{
    const w=e.target;
    if(w.value!=='' && w.validity.valid)style()[tool==='eraser'?'eraserPx':'widthMm']=w.valueAsNumber;
    update();
  };
  $('width').onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();$('width').blur();$(tool).focus();}};
  $('dismiss').onclick=close;
  const collapse=$('collapse'); collapse.innerHTML=icon('collapse');
  collapse.onclick=()=>{
    const list=$('tool-list');list.hidden=!list.hidden;close();
    collapse.title=list.hidden?'Развернуть панель':'Свернуть панель';
    collapse.setAttribute('aria-label',collapse.title);collapse.setAttribute('aria-expanded',String(!list.hidden));
    collapse.innerHTML=icon(list.hidden?'expand':'collapse');locate();
  };
  const grip=$('grip');let start;
  grip.onpointerdown=e=>{
    if(e.button!==0)return;
    close();start={x:e.clientX-dock.offsetLeft,y:e.clientY-dock.offsetTop};grip.setPointerCapture(e.pointerId);
  };
  grip.onpointermove=e=>{if(start){offset={x:e.clientX-start.x,y:e.clientY-start.y};locate();}};
  grip.onlostpointercapture=()=>{start=null;};
  refresh();return {settings,close,locate};
}
