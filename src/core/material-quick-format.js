/* SD02: contextual text-formatting chrome. Selection ownership and transactions
   live in material-selection / material-format; this component never writes a
   document or creates browser ranges. */
const SD02_QUICK_COLORS=['#111827','#374151','#6b7280','#ffffff','#b91c1c','#c2410c','#a16207','#15803d','#047857','#0e7490','#1d4ed8','#4338ca','#7e22ce','#be185d','#7f1d1d','#92400e','#166534','#155e75','#1e3a8a','#581c87','#64748b','#9ca3af','#d1d5db','#f3f4f6'];
let sd02RecentTextColors=[];
function materialQuickFormat(body,api={apply:(key,value)=>body.sd02Format(key,value),appearance:()=>body.sd02Appearance()}){
 const controller=body.sd02Selection,root=body.closest('.material-studio'),scroll=body.closest('.ms-scroll');
 if(!controller||!root||!scroll||body.sd02QuickFormat)return;
 const abort=new AbortController(),signal=abort.signal;
 const listen=(target,type,fn,opts={})=>target.addEventListener(type,fn,{...opts,signal});
 const bar=document.createElement('div'),menu=document.createElement('div');
 for(const el of [bar,menu]){el.popover='manual';el.className='sd02-quick-format';root.append(el);}
 bar.classList.add('sd02-qf-toolbar');bar.setAttribute('role','toolbar');bar.setAttribute('aria-label','Быстрое оформление выделения');bar.setAttribute('aria-keyshortcuts','Alt+F10');
 menu.classList.add('sd02-qf-menu');menu.setAttribute('role','dialog');menu.setAttribute('aria-modal','false');
 const svg=(name)=>qoWorkIcon(name,16);
 const btn=(key,label,html,extra='')=>'<button type="button" class="sd02-qf-button" data-sd02-action="'+key+'" data-qo-command="tool" aria-label="'+label+'" title="'+label+'" '+extra+'>'+html+'</button>';
 bar.innerHTML='<div class="sd02-qf-group sd02-qf-typography" role="group" aria-label="Шрифт и размер">'+
 btn('font','Выбрать шрифт (Alt+F10 — доступ к панели)','<span data-sd02-font-name>Шрифт</span><span class="sd02-qf-chevron" aria-hidden="true"></span>','aria-haspopup="dialog" aria-expanded="false"')+
 '<label class="sd02-qf-size"><input data-sd02-size aria-label="Кегль в пунктах" title="Кегль в пунктах, от 6 до 48" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="—"><span aria-hidden="true">пт</span></label></div>'+
 '<div class="sd02-qf-group sd02-qf-styles" role="group" aria-label="Начертание">'+
 btn('weight','Полужирный (Ctrl+B)','<b aria-hidden="true">Ж</b>','aria-pressed="false"')+
 btn('slant','Курсив (Ctrl+I)','<i aria-hidden="true">К</i>','aria-pressed="false"')+
 btn('decoration','Подчёркивание (Ctrl+U)','<u aria-hidden="true">Ч</u>','aria-pressed="false"')+'</div>'+
 '<div class="sd02-qf-group sd02-qf-finish" role="group" aria-label="Цвет и очистка">'+
 '<div class="sd02-qf-split" role="group" aria-label="Цвет текста">'+
 btn('repeat-color','Повторить последний цвет','<span class="sd02-qf-color-icon" aria-hidden="true"><span>А</span><span class="sd02-qf-color-line"></span></span>')+
 btn('palette','Палитра цвета текста','<span class="sd02-qf-current-color" aria-hidden="true"></span><span class="sd02-qf-chevron" aria-hidden="true"></span>','aria-haspopup="dialog" aria-expanded="false"')+
 '</div>'+btn('clear','Очистить оформление выделенных символов',svg('eraser')+'<span>Сброс</span>')+'</div>'+
 '<div class="sd02-qf-group sd02-qf-selection" role="group" aria-label="Выделение" hidden><span data-sd02-count aria-live="polite"></span>'+btn('deselect','Снять выделение',svg('x'))+'</div>';
 const find=key=>bar.querySelector('[data-sd02-action="'+key+'"]'),size=bar.querySelector('[data-sd02-size]'),name=bar.querySelector('[data-sd02-font-name]'),count=bar.querySelector('[data-sd02-count]'),selectGroup=count.parentElement;
 let kind=null,opener=null,ctrl=false,ctrlInField=false,queued=0,applying=false,lastColor=sd02RecentTextColors[0]||'#000000',sizeDirty=false,skipSizeBlur=false,disposed=false,fontQuery='',fontList=null,message=null;
 const open=el=>el.matches(':popover-open'),hide=el=>{if(open(el))el.hidePopover();},show=el=>{if(!open(el))el.showPopover();};
 const clamp=(n,min,max)=>Math.min(Math.max(min,max),Math.max(min,n));
 const rect=(left,top,width,height)=>({left,top,right:left+width,bottom:top+height,width,height});
 const area=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
 const zoomOf=el=>el.currentCSSZoom||1;
 function viewport(){
  const b=scroll.getBoundingClientRect(),z=zoomOf(scroll),edge=7;
  const x=Math.max(edge,b.left+scroll.clientLeft*z+edge),y=Math.max(edge,b.top+scroll.clientTop*z+edge);
  const x2=Math.min(innerWidth-edge,b.left+(scroll.clientLeft+scroll.clientWidth)*z-edge);
  const y2=Math.min(innerHeight-edge,b.top+(scroll.clientTop+scroll.clientHeight)*z-edge);
  return rect(x,y,Math.max(0,x2-x),Math.max(0,y2-y));
 }
 function visible(box,v){return box&&box.width>0&&box.height>0&&area(box,v)>0;}
 function selectionRects(v){
  const boxes=controller.rects?.()||controller.parts?.()?.flatMap(p=>Array.from(p.range.getClientRects()))||[];
  return boxes.filter(b=>visible(b,v));
 }
 // Real glyph/figure rectangles, not whole paragraphs: spare the actual
 // text and use the blank sheet around it. Inspect only currently visible hosts
 // so very long lectures do not incur a full-document geometry scan.
 function readableRects(v){
  const boxes=[],headings=[];
  for(const el of scroll.querySelectorAll('[data-ms-text],[data-block=title],.ms-head textarea,figure,.qw-rich-equation')){
   const b=el.getBoundingClientRect();if(!visible(b,v))continue;
   if(el.matches('figure,.qw-rich-equation,textarea,input')){boxes.push(b);continue;}
   const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
   while(walker.nextNode()){
    const n=walker.currentNode;
    if(!n.textContent.trim()||n.parentElement.closest('figure,.qw-rich-equation,[data-qw-live-atom]'))continue;
    const r=document.createRange();r.selectNodeContents(n);
    for(const q of r.getClientRects())if(visible(q,v)){boxes.push(q);if(el.matches('[data-block=title]'))headings.push(q);}
   }
   for(const atom of el.querySelectorAll('[data-qw-live-atom]')){const q=atom.getBoundingClientRect();if(visible(q,v))boxes.push(q);}
  }
  return {boxes,headings};
 }
 function schedule(){if(!queued&&!disposed)queued=requestAnimationFrame(()=>{queued=0;update();});}
 function closeMenu(focus=false){
  if(!kind)return;
  const trigger=opener;kind=null;opener=null;hide(menu);menu.replaceChildren();fontList=null;message=null;
  trigger?.setAttribute('aria-expanded','false');
  if(focus&&trigger?.isConnected&&open(bar))trigger.focus({preventScroll:true});
 }
 function ctrlVisual(){
  // Keep the focused command or input alive for Ctrl+B/I/U and Ctrl+A/V.
  // The actual overlay must pass pointer hits to the next text range while
  // Ctrl is down, even when Escape just restored focus to the palette button.
  for(const el of [bar,menu]){
   el.classList.toggle('sd02-qf-ctrl-pass',ctrl||controller.ctrlHeld);
   el.classList.toggle('sd02-qf-ctrl-hide',(ctrl||controller.ctrlHeld)&&!ctrlInField);
  }
 }
 function suspend(){if(kind)closeMenu(false);hide(bar);body.classList.remove('sd02-quick-selection-active');}
 function dispose(){
  if(disposed)return;disposed=true;abort.abort();cancelAnimationFrame(queued);resize.disconnect();watch.disconnect();
  closeMenu(false);hide(bar);bar.remove();menu.remove();body.classList.remove('sd02-quick-selection-active');
  delete body.sd02QuickFormat;
  if(typeof unsubscribe==='function')unsubscribe();
 }
 function formatState(){
  const styles=api.appearance?.()||{},font=QW_TEXT_FONTS[styles.font];
  name.textContent=font?font[0]:'Разные шрифты';
  find('font').title=font?qwFontChoice([styles.font,font])[1]+' · Выбрать шрифт':'Разные шрифты · Выбрать шрифт';
  find('font').setAttribute('aria-label','Выбрать шрифт: '+name.textContent);
  if(document.activeElement!==size&&!sizeDirty){size.value=styles.size==null?'':String(styles.size).replace('.',',');size.removeAttribute('aria-invalid');}
  for(const [key,on] of [['weight','bold'],['slant','italic'],['decoration','underline']]){
   const value=styles[key],mixed=value==null;
   find(key).setAttribute('aria-pressed',mixed?'mixed':String(key==='decoration'?String(value).includes(on):value===on));
  }
  const last=find('repeat-color');last.style.setProperty('--sd02-last-color',lastColor);
  const description='Повторить последний цвет '+lastColor.toUpperCase();
  last.title=description;last.setAttribute('aria-label',description);
  const color=styles.color;find('palette').title=color?'Цвет выделения '+color.toUpperCase()+' · Палитра':'Разные цвета выделения · Палитра';
  find('palette').setAttribute('aria-label',find('palette').title);
  last.dataset.currentColor=color||'mixed';
  find('palette').style.setProperty('--sd02-current-color',color||'transparent');find('palette').classList.toggle('sd02-qf-current-mixed',!color);
  last.classList.toggle('sd02-qf-mixed-color',!color);
  const n=controller.count||0;selectGroup.hidden=n<2;
  count.textContent='Выбрано '+n;
 }
 function positionBar(){
  const v=viewport();
  if(v.width<=0||v.height<=0)return false;
  const boxes=selectionRects(v);if(!boxes.length)return false;
  let anchor=controller.lastRect?.();
  if(!visible(anchor,v))anchor=boxes.at(-1);
  const z=zoomOf(bar),gap=7;
  // The actual measured layout is evaluated at the full available width and
  // a few compact alternatives. Narrowing a strip can open a genuinely free
  // edge beside a heading on a short, magnified window; no command is hidden.
  const available=v.width/z,authored=readableRects(v),active=authored.boxes.filter(b=>b.top<anchor.bottom&&b.bottom>anchor.top);
  bar.style.maxHeight=Math.max(0,v.height/z)+'px';
  const plans=[{cap:available,compact:available<520,cost:0}];
  if(available>=320){
   for(const cap of [500,420,360,320])if(cap<available-6)plans.push({cap,compact:true,cost:cap===500?70:160+(500-cap)*.55});
  }
  let best=null;
  for(const plan of plans){
   bar.classList.toggle('sd02-qf-compact',plan.compact);bar.style.maxWidth=plan.cap+'px';
   const measured=bar.getBoundingClientRect(),w=measured.width,h=measured.height;
   if(w>v.width+.5||h>v.height+.5||w===0||h===0||bar.scrollHeight>bar.clientHeight+1||bar.scrollWidth>bar.clientWidth+1)continue;
   const baseX=clamp(anchor.left+(anchor.width-w)/2,v.left,v.right-w);
   const xs=[baseX,anchor.left,anchor.right-w,v.left,v.right-w],ys=[anchor.top-gap-h,anchor.bottom+gap,v.top,v.bottom-h];
   for(const b of authored.boxes){
    if(b.bottom>=anchor.top-2*h&&b.top<=anchor.bottom+2*h){xs.push(b.left-gap-w,b.right+gap);ys.push(b.top-gap-h,b.bottom+gap);}
   }
   const unique=(list,lo,hi)=>[...new Set(list.map(n=>Math.round(clamp(n,lo,hi)*2)/2))];
   const xValues=unique(xs,v.left,v.right-w),yValues=unique(ys,v.top,v.bottom-h);
   for(const y of yValues)for(const x of xValues){
    const r=rect(clamp(x,v.left,v.right-w),clamp(y,v.top,v.bottom-h),w,h);
    const main=area(r,anchor),overlap=boxes.reduce((sum,b)=>sum+area(r,b),0);
    const covered=authored.boxes.reduce((sum,b)=>sum+area(r,b),0),heading=authored.headings.reduce((sum,b)=>sum+area(r,b),0);
    const activeLine=active.reduce((sum,b)=>sum+area(r,b),0);
    const above=r.bottom<=anchor.top,below=r.top>=anchor.bottom,distanceY=above?anchor.top-r.bottom:below?r.top-anchor.bottom:0;
    const score=main*1e6+overlap*1e5+activeLine*1e4+heading*5000+covered*32+Math.abs(r.left-baseX)*1.5+distanceY*2+(above?0:below?36:120)+plan.cost;
    if(!best||score<best.score)best={r,score,yi:above?0:below?1:2,main,overlap,heading,covered,plan};
   }
   // A good near location with the regular layout need not try reflows.
   if(best&&best.main<1&&best.overlap<1&&best.heading<1&&best.covered<1&&best.score<180)break;
  }
  if(!best)return false;
  bar.classList.toggle('sd02-qf-compact',best.plan.compact);bar.style.maxWidth=best.plan.cap+'px';
  bar.dataset.placement=best.yi===0?'above':best.yi===1?'below':'edge';
  bar.style.left=(best.r.left/z)+'px';bar.style.top=(best.r.top/z)+'px';
  return true;
 }
 function positionMenu(){
  if(!kind||!open(menu)||!open(bar))return;
  const v=viewport(),z=zoomOf(menu),gap=6,a=opener.getBoundingClientRect(),b=bar.getBoundingClientRect();
  const boxes=selectionRects(v),anchor=controller.lastRect?.()||boxes.at(-1);
  const w=Math.min(v.width,(kind==='font'?310:280)*z);
  // A sibling flyout is independently scrollable. Opening it does not change
  // width, height, position or targets in the command strip.
  menu.style.width=w/z+'px';menu.style.maxWidth=v.width/z+'px';
  const above=b.top-v.top-gap,below=v.bottom-b.bottom-gap;
  let spaces=[{y:v.top,h:above,side:'above'},{y:b.bottom+gap,h:below,side:'below'}].filter(s=>s.h>=60*z);
  if(!spaces.length)spaces=[{y:v.top,h:v.height,side:'edge'}];
  const ideal=kind==='font'?300:306;
  const max=Math.min(v.height,ideal*z);
  const candidates=[];
  for(const s of spaces){
   const h=Math.min(max,s.h),y=s.side==='above'?b.top-gap-h:s.y;
   for(const x0 of [a.left,a.right-w,v.left,v.right-w]){
    const x=clamp(x0,v.left,v.right-w),r=rect(x,y,w,h);
    const score=(anchor?area(r,anchor):0)*1e5+boxes.reduce((sum,q)=>sum+area(r,q),0)*30+(max-h)*3+Math.abs(x-a.left)*8;
    candidates.push({r,score,space:s});
   }
  }
  candidates.sort((a,b)=>a.score-b.score);
  const choice=candidates[0];menu.style.maxHeight=choice.r.height/z+'px';
  const actual=menu.getBoundingClientRect();
  const y=choice.space.side==='above'?b.top-gap-actual.height:choice.r.top;
  menu.style.left=choice.r.left/z+'px';menu.style.top=clamp(y,v.top,v.bottom-actual.height)/z+'px';
 }
 function update(){
  if(!body.isConnected||!root.isConnected){dispose();return;}
  if(!controller.count||controller.dragging||!scroll.getClientRects().length||root.classList.contains('qw-mode-active')||root.querySelector('dialog[open]')){suspend();return;}
  ctrlVisual();if(ctrl||controller.ctrlHeld)return;
  const v=viewport();if(!selectionRects(v).length){suspend();return;}
  formatState();body.classList.add('sd02-quick-selection-active');show(bar);
  if(!positionBar()){suspend();return;}
  if(kind)positionMenu();
 }
 function command(key,value,returnToText=false){
  if(applying||!controller.count)return false;
  applying=true;
  let success=false;
  try{success=api.apply(key,value)!==false;}
  catch(error){status(String(error.message||error),true);}
  finally{applying=false;}
  if(success&&key==='color'){
   lastColor=value;sd02RecentTextColors=[value,...sd02RecentTextColors.filter(v=>v!==value)].slice(0,8);
  }
  sizeDirty=false;
  if(returnToText){closeMenu(false);controller.focus?.();}
  schedule();return success;
 }
 function commitSize(){
  if(!sizeDirty)return;
  sizeDirty=false;const raw=size.value.trim();
  if(!raw){size.removeAttribute('aria-invalid');formatState();return;}
  try{
   const value=qwPointValue(raw);
   size.removeAttribute('aria-invalid');
   command('size',value);
  }catch(error){size.setAttribute('aria-invalid','true');status(String(error.message||error),true);}
 }
 function renderFonts(){
  const q=fontQuery.trim().toLocaleLowerCase('ru'),current=api.appearance?.()?.font;
  fontList.replaceChildren();
  for(const [id,font] of Object.entries(QW_TEXT_FONTS)){
   const [label]=font,found=qwFontChoice([id,font])[1];
   if(q&&!(' '+id+' '+label+' '+found+' '+(id==='serif'?'с засечками':'')).toLocaleLowerCase('ru').includes(q))continue;
   const b=document.createElement('button');b.type='button';b.dataset.qoCommand='command';b.dataset.sd02Font=id;b.className='sd02-qf-font-row';
   b.setAttribute('aria-label','Шрифт '+found);b.setAttribute('aria-pressed',String(id===current));
   const words=document.createElement('span');words.className='sd02-qf-font-label';
   const strong=document.createElement('strong');strong.textContent=label;words.append(strong);
   if(found!==label){const small=document.createElement('small');small.textContent=found.slice(label.length).trim();words.append(small);}
   const sample=document.createElement('span');sample.className='sd02-qf-font-sample';sample.style.fontFamily=font[1];sample.textContent='Аа Бв Жд';
   b.append(words,sample);fontList.append(b);
  }
  if(!fontList.children.length){const p=document.createElement('p');p.className='sd02-qf-empty';p.textContent='Нет подходящих шрифтов';fontList.append(p);}
  positionMenu();
 }
 function renderColorMenu(){
  const current=api.appearance?.()?.color,hex=current||lastColor;
  menu.innerHTML='<header class="sd02-qf-menu-head"><strong>Цвет текста</strong><span data-sd02-color-current></span></header>'+
   '<div class="sd02-qf-palette" data-sd02-colors role="group" aria-label="Палитра"></div>'+
   '<div data-sd02-recent-wrap><h3>Недавние цвета</h3><div class="sd02-qf-palette" data-sd02-recent role="group" aria-label="Недавние цвета"></div></div>'+
   '<form class="sd02-qf-hex" novalidate><label>HEX<input data-sd02-hex spellcheck="false" autocomplete="off" maxlength="7" title="Например, #1d4ed8" aria-label="Цвет HEX"></label><button type="submit" data-qo-command="primary">Применить</button></form><p data-sd02-message class="sd02-qf-message" role="status" hidden></p>';
  menu.querySelector('[data-sd02-color-current]').textContent=current?current.toUpperCase():'Разные цвета';
  message=menu.querySelector('[data-sd02-message]');
  const draw=(dest,colors)=>{
   for(const color of colors){const b=document.createElement('button');b.type='button';b.dataset.qoCommand='tool';b.dataset.sd02Color=color;
    b.style.setProperty('--sd02-swatch',color);b.className='sd02-qf-swatch';b.setAttribute('aria-label','Цвет '+color.toUpperCase());b.title=color.toUpperCase();b.setAttribute('aria-pressed',String(color===current));dest.append(b);}
  };
  draw(menu.querySelector('[data-sd02-colors]'),SD02_QUICK_COLORS);
  draw(menu.querySelector('[data-sd02-recent]'),sd02RecentTextColors);
  menu.querySelector('[data-sd02-recent-wrap]').hidden=!sd02RecentTextColors.length;
  const field=menu.querySelector('[data-sd02-hex]');field.value=hex.toUpperCase();
  listen(field,'input',()=>{field.removeAttribute('aria-invalid');message.hidden=true;});
  listen(menu.querySelector('form'),'submit',e=>{
   e.preventDefault();const raw=field.value.trim(),v=(raw.startsWith('#')?raw:'#'+raw).toLowerCase();
   if(!/^#[0-9a-f]{6}$/.test(v)){
    field.setAttribute('aria-invalid','true');message.textContent='Введите шесть шестнадцатеричных цифр.';message.hidden=false;positionMenu();return;
   }
   command('color',v,true);
  });
 }
 function toggleMenu(next,trigger){
  if(kind===next){closeMenu(true);return;}
  closeMenu(false);kind=next;opener=trigger;trigger.setAttribute('aria-expanded','true');
  if(next==='font'){
   menu.setAttribute('aria-label','Выбор шрифта');
   menu.innerHTML='<header class="sd02-qf-menu-head"><strong>Шрифт</strong><span>Предпросмотр</span></header><label class="sd02-qf-search"><span class="sd02-qf-visually-hidden">Поиск шрифта</span><input type="search" data-sd02-search placeholder="Поиск шрифта" autocomplete="off" spellcheck="false"></label><div class="sd02-qf-font-list" data-sd02-font-list role="group" aria-label="Шрифты"></div>';
   const field=menu.querySelector('[data-sd02-search]');fontQuery='';fontList=menu.querySelector('[data-sd02-font-list]');
   listen(field,'input',()=>{fontQuery=field.value;renderFonts();});
   renderFonts();
  }else{menu.setAttribute('aria-label','Палитра цвета текста');renderColorMenu();}
  show(menu);positionMenu();
  if(next==='font')menu.querySelector('[data-sd02-search]').focus({preventScroll:true});
  else menu.querySelector('[data-sd02-color]')?.focus({preventScroll:true});
 }
 const keyboardFocus=find('font');
 listen(keyboardFocus,'blur',()=>keyboardFocus.removeAttribute('data-sd02-keyboard-focus'));
 listen(bar,'pointerdown',e=>{keyboardFocus.removeAttribute('data-sd02-keyboard-focus');if(e.button===0&&e.target.closest('button'))e.preventDefault();});
 listen(menu,'pointerdown',e=>{if(e.button===0&&e.target.closest('button'))e.preventDefault();});
 listen(bar,'click',e=>{
  const button=e.target.closest('[data-sd02-action]');if(!button)return;
  const key=button.dataset.sd02Action;
  if(key==='font'||key==='palette'){toggleMenu(key,button);return;}
  if(key==='deselect'){closeMenu(false);controller.focus?.();controller.clear();schedule();return;}
  if(key==='repeat-color'){command('color',lastColor);return;}
  if(key==='clear'){command('clear',null);return;}
  command(key,'toggle');
 });
 listen(menu,'click',e=>{
  const font=e.target.closest('[data-sd02-font]'),color=e.target.closest('[data-sd02-color]');
  if(font){command('font',font.dataset.sd02Font,true);return;}
  if(color){command('color',color.dataset.sd02Color,true);return;}
 });
 listen(size,'input',()=>{sizeDirty=true;size.removeAttribute('aria-invalid');});
 listen(size,'change',()=>{if(!skipSizeBlur)commitSize();});
 listen(size,'blur',()=>{if(!skipSizeBlur)commitSize();skipSizeBlur=false;});
 listen(size,'keydown',e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();commitSize();controller.focus?.();schedule();}});
 listen(document,'pointerdown',e=>{
  if(kind&&!bar.contains(e.target)&&!menu.contains(e.target))closeMenu(false);
 },{capture:true});
 listen(document,'keydown',e=>{
  const target=e.target,inside=bar.contains(target)||menu.contains(target),inText=body.contains(target),inInput=inside&&target.matches('input,textarea,select');
  if(!controller.count)return;
  if(e.key==='Escape'&&(kind||inside)){
   e.preventDefault();e.stopImmediatePropagation();
   if(kind){closeMenu(true);return;}
   if(target===size){skipSizeBlur=true;sizeDirty=false;}
   controller.focus?.();controller.clear();schedule();return;
  }
  if(e.key==='F10'&&e.altKey&&(open(bar)||inside)){
   e.preventDefault();e.stopImmediatePropagation();
   if(inside){closeMenu(false);controller.focus?.();}
   else{keyboardFocus.setAttribute('data-sd02-keyboard-focus','');keyboardFocus.focus({preventScroll:true});}
   return;
  }
  if(inside&&!inInput&&(e.ctrlKey||e.metaKey)&&!e.altKey&&['KeyB','KeyI','KeyU'].includes(e.code)){
   e.preventDefault();e.stopImmediatePropagation();command({KeyB:'weight',KeyI:'slant',KeyU:'decoration'}[e.code],'toggle');return;
  }
  if(e.key==='Control'||e.key==='Meta'){
   ctrl=true;ctrlInField=Boolean(inInput);ctrlVisual();
  }
  if(kind&&inside&&['ArrowDown','ArrowUp'].includes(e.key)&&!target.matches('[data-sd02-hex]')){
   const candidates=Array.from(menu.querySelectorAll(kind==='font'?'[data-sd02-font]':'[data-sd02-color]'));
   if(!candidates.length)return;
   const index=candidates.indexOf(target),next=clamp(index+(e.key==='ArrowDown'?1:-1),0,candidates.length-1);
   e.preventDefault();e.stopPropagation();candidates[next].focus({preventScroll:true});candidates[next].scrollIntoView({block:'nearest'});return;
  }
  if(kind==='font'&&inside&&target.matches('[data-sd02-search]')&&e.key==='Enter'){
   const first=menu.querySelector('[data-sd02-font]');if(first){e.preventDefault();command('font',first.dataset.sd02Font,true);}
  }
 },{capture:true});
 listen(document,'keyup',e=>{if(!e.ctrlKey&&!e.metaKey&&ctrl){ctrl=false;ctrlInField=false;ctrlVisual();schedule();}},{capture:true});
 listen(window,'blur',()=>{ctrl=false;ctrlInField=false;ctrlVisual();schedule();});
 listen(window,'resize',schedule);listen(scroll,'scroll',schedule,{passive:true});listen(document,'scroll',schedule,{capture:true,passive:true});
 listen(body,'pointerdown',e=>{if(e.button===0)suspend();},{capture:true});
 listen(body,'sd02selectionchange',schedule);
 const unsubscribe=controller.subscribe?.(schedule);
 const resize=new ResizeObserver(schedule);resize.observe(scroll);resize.observe(body);
 const watch=new MutationObserver(()=>{if(!body.isConnected)dispose();else schedule();});
 watch.observe(root,{childList:true});
 body.sd02QuickFormat={closeMenu,dispose,update:schedule,toolbar:bar};
 schedule();
}
