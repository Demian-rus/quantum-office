/* SD02 quick formatting UI contract: actual headless Edge gestures, real
   chrome.tabs zoom, independent synthetic QMATERIAL. No owner profile.
   node tests/sd02-quick-format-ui.cjs <ordinary.html> <empty-evidence-dir> [--smoke] */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('url'),{createHash}=require('crypto');
const [file,output]=process.argv.slice(2,4).map(x=>path.resolve(x)),smoke=process.argv.includes('--smoke');
fs.mkdirSync(output,{recursive:true});assert.equal(fs.readdirSync(output).length,0,'Choose empty evidence directory');
const ext=path.join(output,'_extension');fs.mkdirSync(ext);fs.writeFileSync(path.join(ext,'manifest.json'),JSON.stringify({name:'SD02 isolated tab zoom',version:'1.0',manifest_version:3,permissions:['tabs'],background:{service_worker:'zoom.js'}}));fs.writeFileSync(path.join(ext,'zoom.js'),'chrome.runtime.onInstalled.addListener(()=>{});');
const report={sha:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),frames:[],checks:[],errors:[],external:[]};
const check=(tag,ok,details)=>report.checks.push({tag,pass:!!ok,...(ok?{}:{details})});
const edge=process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',url=pathToFileURL(file).href;
const fixture={format:'quantum-office-material',version:1,id:'sd02-b-ui-contract',type:'lecture',title:'Рукопись · силы и движение',createdAt:'2026-01-01T00:00:00Z',updatedAt:'2026-01-01T00:00:00Z',tags:['Физика'],blocks:Array.from({length:12},(_,i)=>({id:'s'+i,title:'Раздел '+(i+1),items:[
 {id:'p'+i,kind:'text',source:'сила трения, путь и нормальная реакция.\n\n[[style color=#9b3038 weight=bold]]ускорение[[/style]] и направление силы.\n\n::format align=right\nПравый край — сопротивление среды.'},
 {id:'q'+i,kind:'quote',source:'Проверяем вывод: начинаем с модели, а не с формулы.'}
]}))};
async function run(){let ctx;try{
 ctx=await chromium.launchPersistentContext('',{channel:'chromium',headless:true,offline:true,viewport:null,executablePath:edge,args:['--window-size=1366,856','--disable-features=DisableLoadExtensionCommandLineSwitch,ExtensionManifestV2Unsupported','--disable-extensions-except='+ext,'--load-extension='+ext]});
 const p=ctx.pages()[0],z=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker',{timeout:20000}),cdp=await ctx.newCDPSession(p),{windowId}=await cdp.send('Browser.getWindowForTarget');p.setDefaultTimeout(7500);
 p.on('pageerror',e=>report.errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))report.external.push(r.url())});
 const wait=()=>p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
 const MS=k=>p.locator('[data-ms="'+k+'"]').first(),bar=()=>p.locator('.sd02-qf-toolbar:popover-open'),menu=()=>p.locator('.sd02-qf-menu:popover-open'),act=k=>bar().locator('[data-sd02-action="'+k+'"]');
 const shot=async n=>{await wait();const shot=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});fs.writeFileSync(path.join(output,n+'.png'),Buffer.from(shot.data,'base64'));};
 const zoom=async(k)=>{const actual=await z.evaluate(async({url,k})=>{const t=(await chrome.tabs.query({})).find(t=>t.url===url);await chrome.tabs.setZoom(t.id,k);return chrome.tabs.getZoom(t.id)},{url,k});assert.equal(actual,k);await wait();return actual};
 const resize=async(w,h)=>{await zoom(1);for(let n=0;n<6;n++){const [x,y]=await p.evaluate(()=>[innerWidth,innerHeight]);if(x===w&&y===h)return;const {bounds}=await cdp.send('Browser.getWindowBounds',{windowId});await cdp.send('Browser.setWindowBounds',{windowId,bounds:{width:Math.max(470,bounds.width+w-x),height:Math.max(480,bounds.height+h-y)}});await wait();}assert.deepEqual(await p.evaluate(()=>[innerWidth,innerHeight]),[w,h]);};
 const setPane=async(k,b)=>{if((await MS(k).getAttribute('aria-expanded')==='true')!==b)await MS(k).click();await wait()};
 const applyTheme=async(theme,ui)=>{await p.evaluate(({theme,ui})=>{qoAppearanceController.choose(theme==='custom'?'classic':theme);if(theme==='custom')qoAppearanceController.edit('accent','#2659a3');qoAppearanceController.save({...qoAppearanceController.state,scale:ui})},{theme,ui});await wait()};
 await p.goto(url);await p.locator('.global-bar [data-target="studio"]').click();await p.locator('#material-file').setInputFiles({name:'sd02-ui-contract.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});await p.locator('.sd01-desk').waitFor();await wait();
 const phrasePoint=async(id,phrase,align='center')=>{
  // Only uses DOM ranges as read-only geometry; actual selection is pointer input.
  const geom=()=>p.evaluate(({id,phrase,align,adjust})=>{
   const el=document.querySelector('[data-ms-text="'+id+'"]'),walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let found=null;
   while(walker.nextNode()){const n=walker.currentNode,i=n.textContent.indexOf(phrase);if(i>=0){found=[n,i];break;}}
   if(!found)throw Error('phrase not found: '+phrase);
   const [node,start]=found,r=document.createRange();r.setStart(node,start);r.setEnd(node,start+phrase.length);
   const rs=[...r.getClientRects()],f=rs[0],l=rs.at(-1),s=el.closest('.ms-scroll'),v=s.getBoundingClientRect(),zoom=s.currentCSSZoom||1;
   if(adjust){const desired=align==='top'?v.top+11:align==='bottom'?v.bottom-13-(l.bottom-f.top):v.top+(v.height-(l.bottom-f.top))/2;
    s.scrollTop+=(f.top-desired)/zoom;}
   return {first:[f.left+.35,(f.top+f.bottom)/2],last:[l.right-.35,(l.top+l.bottom)/2],actual:[f.left,f.top,l.right,l.bottom],viewport:[v.left,v.top,v.right,v.bottom],adjust};
  },{id,phrase,align,adjust:false});
  await p.evaluate(({id,phrase,align})=>{
   const el=document.querySelector('[data-ms-text="'+id+'"]'),walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);while(walker.nextNode()){
    const n=walker.currentNode,i=n.textContent.indexOf(phrase);if(i<0)continue;const r=document.createRange();r.setStart(n,i);r.setEnd(n,i+phrase.length);const rs=[...r.getClientRects()],f=rs[0],l=rs.at(-1),s=el.closest('.ms-scroll'),v=s.getBoundingClientRect(),zoom=s.currentCSSZoom||1;
    const desired=align==='top'?v.top+11:align==='bottom'?v.bottom-13-(l.bottom-f.top):v.top+(v.height-(l.bottom-f.top))/2;s.scrollTop+=(f.top-desired)/zoom;break;
   }
  },{id,phrase,align});await wait();return geom();
 };
 const select=async(id,phrase,align='center',add=false)=>{
  if(!add&&await bar().count()){await p.keyboard.press('Escape');await wait();}
  const points=await phrasePoint(id,phrase,align);
  if(add)await p.keyboard.down('Control');
  await p.mouse.move(...points.first);await p.mouse.down();await p.mouse.move(...points.last,{steps:10});await p.mouse.up();
  if(add)await p.keyboard.up('Control');
  await wait();return points;
 };
 const metric=()=>p.evaluate(()=>{
  const box=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}},panel=document.querySelector('.sd02-qf-toolbar:popover-open'),fly=document.querySelector('.sd02-qf-menu:popover-open'),scroll=document.querySelector('.ms-scroll'),b=box(panel),sc=box(scroll),z=scroll.currentCSSZoom||1;
  const clip={x:sc.x+scroll.clientLeft*z,y:sc.y+scroll.clientTop*z,right:sc.x+(scroll.clientLeft+scroll.clientWidth)*z,bottom:sc.y+(scroll.clientTop+scroll.clientHeight)*z};
  const getControls=host=>[...host.querySelectorAll('button,input')].filter(e=>e.getClientRects().length&&e.checkVisibility({checkVisibilityCSS:true})).map(e=>{
   const r=box(e),style=getComputedStyle(e),label=e.getAttribute('aria-label')||e.title||e.textContent.trim(),ink=[],walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);
   while(walker.nextNode()){if(!walker.currentNode.textContent.trim()||walker.currentNode.parentElement.closest('svg'))continue;const range=document.createRange();range.selectNodeContents(walker.currentNode);for(const q of range.getClientRects())if(q.width&&q.height)ink.push({x:q.x,y:q.y,right:q.right,bottom:q.bottom});}
   for(const svg of e.querySelectorAll('svg'))ink.push(box(svg));
   const subset=host===fly?(r.y>=host.getBoundingClientRect().top+.5&&r.bottom<=host.getBoundingClientRect().bottom-.5):true;
   const hit=subset?[[.5,.5],[.13,.5],[.87,.5],[.5,.15],[.5,.85]].map(([x,y])=>e.contains(document.elementFromPoint(r.x+r.w*x,r.y+r.h*y))):[];
   return {label,r,hit,ink,inkInside:ink.every(q=>q.x>=r.x-.8&&q.right<=r.right+.8&&q.y>=r.y-.8&&q.bottom<=r.bottom+.8),visibleTarget:subset,pressed:e.getAttribute('aria-pressed'),currentCSSZoom:e.currentCSSZoom||1,color:style.color,background:style.backgroundColor,outline:[style.outlineStyle,style.outlineWidth,style.outlineColor]};
  });
  const a=document.querySelector('[data-ms=body]').sd02Selection,anchor=a.lastRect?.(),rects=a.rects?.()||[],over=(u,v)=>Math.max(0,Math.min(u.right,v.right)-Math.max(u.x??u.left,v.x??v.left))*Math.max(0,Math.min(u.bottom,v.bottom)-Math.max(u.y??u.top,v.y??v.top));
  const glyphs=[],headings=[];
  for(const node of scroll.querySelectorAll('[data-ms-text],[data-block=title]')){
   const r=box(node);if(r.bottom<clip.y||r.y>clip.bottom)continue;
   const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
   while(walker.nextNode()){const n=walker.currentNode;if(!n.textContent.trim())continue;const range=document.createRange();range.selectNodeContents(n);for(const q of range.getClientRects()){if(q.bottom<clip.y||q.y>clip.bottom)continue;glyphs.push(q);if(node.matches('[data-block=title]'))headings.push(q);}}
  }
  const expanded=panel.querySelector('[aria-expanded=true]'),trigger=expanded?box(expanded):null;
  return {viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,scale:document.documentElement.dataset.qoUiScale,theme:qoAppearanceController.state.choice,panel:b,clip,placement:panel.dataset.placement,count:a.count,anchor:anchor?.toJSON?.()||anchor,selected:rects.map(q=>q.toJSON?.()||q),anchorOverlap:anchor?over(b,anchor):0,selectionOverlap:rects.reduce((sum,r)=>sum+over(b,r),0),glyphOverlap:glyphs.reduce((sum,r)=>sum+over(b,r),0),headingOverlap:headings.reduce((sum,r)=>sum+over(b,r),0),toolbar:getControls(panel),menu:fly?{box:box(fly),client:fly.clientHeight,scroll:fly.scrollHeight,controls:getControls(fly),trigger}:null,focused:document.activeElement?.outerHTML.slice(0,200),paper:box(document.querySelector('.ms-page')),horizontal:document.documentElement.scrollWidth-innerWidth,undo:materialSession.undo.length,revision:materialSession.revision,doc:JSON.stringify(materialSession.doc)};

 });
 const snap=async(tag,{expected=1, menuKind=null,screen=true}={})=>{
  const shown=await bar().count();
  check(tag+' panel visible',shown===1);
  if(!shown){await shot(tag+'-FAILED');return null;}
  await p.mouse.move(2,2);await wait();
  const m=await metric();report.frames.push({tag,...m,doc:undefined});
  check(tag+' exact count',m.count===expected,m.count);
  check(tag+' panel stays within editor/viewport',m.panel.x>=Math.max(0,m.clip.x)-.9&&m.panel.right<=Math.min(m.viewport[0],m.clip.right)+.9&&m.panel.y>=Math.max(0,m.clip.y)-.9&&m.panel.bottom<=Math.min(m.viewport[1],m.clip.bottom)+.9,m);
  check(tag+' no selected anchor overlap',m.anchorOverlap<1,m.anchorOverlap);
  check(tag+' no heading-glyph overlap',m.headingOverlap<1,m.headingOverlap);
  check(tag+' full toolbar ink and hit points',m.toolbar.every(c=>c.hit.length===5&&c.hit.every(Boolean)&&c.inkInside&&c.r.w>=23.9&&c.r.h>=23.9),m.toolbar.filter(c=>!c.hit.every(Boolean)||!c.inkInside||c.r.w<23.9||c.r.h<23.9));
  check(tag+' no shell horizontal overflow',m.horizontal<=1,m.horizontal);
  if(screen)await shot(tag);
  if(menuKind){
   const old=m.panel,paper=m.paper;
   await act(menuKind).click();await wait();
   if(!await menu().count()){check(tag+' menu opens',false);return m;}
   const q=await metric();report.frames.push({tag:tag+'-'+menuKind,...q,doc:undefined});
   check(tag+' menu opens',true);
   check(tag+' opening menu is view-only',q.doc===m.doc&&q.undo===m.undo,{undo:[m.undo,q.undo]});
   check(tag+' menu fits editor and no page/panel shift',q.menu.box.x>=Math.max(0,q.clip.x)-1&&q.menu.box.right<=Math.min(q.viewport[0],q.clip.right)+1&&q.menu.box.y>=Math.max(0,q.clip.y)-1&&q.menu.box.bottom<=Math.min(q.viewport[1],q.clip.bottom)+1&&['x','y','w','h'].every(k=>Math.abs(paper[k]-q.paper[k])<1.1&&Math.abs(old[k]-q.panel[k])<1.1),q.menu.box);
   check(tag+' visible menu controls ink and targets',q.menu.controls.filter(c=>c.visibleTarget).every(c=>c.hit.every(Boolean)&&c.inkInside&&c.r.w>=23.9&&c.r.h>=23.9),q.menu.controls.filter(c=>c.visibleTarget&&(!c.hit.every(Boolean)||!c.inkInside||c.r.w<23.9||c.r.h<23.9)));
   if(menuKind==='palette'){
    const lum=rgb=>{const a=rgb.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*a[0]+.7152*a[1]+.0722*a[2]};
    const apply=q.menu.controls.find(c=>c.label==='Применить');if(apply){const a=lum(apply.color),b=lum(apply.background),contrast=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);q.menu.applyContrast=contrast;check(tag+' color Apply WCAG text contrast',contrast>=4.5,contrast);}
   }
   await p.mouse.move(2,2);
   if(screen)await shot(tag+'-'+menuKind);
   await p.keyboard.press('Escape');await wait();
   check(tag+' Escape closes just menu',!await menu().count()&&await bar().count()===1&&await p.locator('.sd01-desk').count()===1);
   if(await bar().count()){const closed=await metric();check(tag+' cancel does not change author document/history',closed.doc===m.doc&&closed.undo===m.undo);}
  }
  return m;
 };
 await resize(1366,768);await setPane('left',true);await setPane('right',false);await select('p1','сила трения','center');
 // F independently measured Chromium :focus-visible=false for the initial
 // shortcut directly after a pointer selection; verify the visible ring itself.
 await p.keyboard.press('Alt+F10');await wait();
 const initialRing=await act('font').evaluate(e=>{const c=getComputedStyle(e);return {active:e===document.activeElement,style:c.outlineStyle,width:parseFloat(c.outlineWidth),color:c.outlineColor,offset:parseFloat(c.outlineOffset)}});
 check('pointer selection → Alt+F10 has actual visible keyboard focus ring',initialRing.active&&initialRing.style!=='none'&&initialRing.width>=2&&initialRing.color!=='transparent',initialRing);
 await shot('01-keyboard-focus');
 await p.keyboard.press('Alt+F10');await wait();
 check('initial Alt+F10 returns to editor after visible cue',await p.evaluate(()=>document.querySelector('[data-ms=body]').contains(document.activeElement)));
 await snap('01-single',{menuKind:'font'});
 // Real pointer command and actual font filter / local Cyrillic sample.
 const rest=await metric();await act('font').hover();await p.waitForTimeout(170);const hot=await metric();
 check('hover leaves all command hit rectangles invariant',rest.toolbar.every((x,i)=>['x','y','w','h'].every(k=>Math.abs(x.r[k]-hot.toolbar[i].r[k])<.6)),{rest:rest.toolbar,hot:hot.toolbar});
 check('hover ink stays inside command',hot.toolbar.every(c=>c.inkInside),hot.toolbar);
 await shot('01-single-hover');
 await act('font').click();await menu().locator('[data-sd02-search]').fill('Georgia');await menu().locator('[data-sd02-search]').press('Control+a');await p.keyboard.type('Arial');await wait();
 check('search keeps native Ctrl+A and input focus',await menu().locator('[data-sd02-search]').inputValue()==='Arial'&&await menu().locator('[data-sd02-search]').evaluate(e=>document.activeElement===e));
 check('search filters actual fonts',await menu().locator('[data-sd02-font]').count()===1&&await menu().locator('.sd02-qf-font-sample').innerText()==='Аа Бв Жд');
 await menu().locator('[data-sd02-font=arial]').click();await wait();
 check('font command retains selection',await bar().locator('[data-sd02-font-name]').innerText()==='Arial');
 await bar().locator('[data-sd02-size]').fill('17,5');await bar().locator('[data-sd02-size]').press('Enter');await wait();
 check('manual fractional size',await bar().locator('[data-sd02-size]').inputValue()==='17,5');
 await select('p1','ускорение','center',true);await snap('02-mixed',{expected:2,menuKind:'palette'});
 check('mixed weight',await act('weight').getAttribute('aria-pressed')==='mixed');
 check('mixed family, size and color visibly indicated',await bar().locator('[data-sd02-font-name]').innerText()==='Разные шрифты'&&await bar().locator('[data-sd02-size]').inputValue()===''&&await act('palette').evaluate(e=>e.classList.contains('sd02-qf-current-mixed')));
 // Escape from a palette deliberately returns focus to its opener, not editor.
 check('palette dismissal returns focus to trigger',await act('palette').evaluate(e=>e===document.activeElement));
 const ctrlTarget=await act('palette').boundingBox();
 await p.keyboard.down('Control');await wait();
 const passThrough=await p.evaluate(({x,y})=>{const panel=document.querySelector('.sd02-qf-toolbar:popover-open'),hit=document.elementFromPoint(x,y);return {hidden:!panel||!panel.checkVisibility({checkOpacity:true}),pass:!hit?.closest('.sd02-quick-format'),focus:document.activeElement?.dataset.sd02Action}}, {x:ctrlTarget.x+ctrlTarget.width/2,y:ctrlTarget.y+ctrlTarget.height/2});
 check('Ctrl hold suppresses overlay before next drag',passThrough.hidden&&passThrough.pass,passThrough);
 check('Ctrl hold preserves focused toolbar command',passThrough.focus==='palette',passThrough);
 await p.keyboard.up('Control');await wait();check('Ctrl release restores same selection panel',await bar().count()===1&&await bar().locator('[data-sd02-count]').innerText()==='Выбрано 2');
 await p.keyboard.press('Control+i');await wait();check('Ctrl+I from toolbar focus applies to selected set',await act('slant').getAttribute('aria-pressed')==='true');
 await p.keyboard.press('Control+i');await wait();check('Ctrl+I repeat from toolbar focus removes from set',await act('slant').getAttribute('aria-pressed')==='false');
 await act('palette').click();await menu().locator('[data-sd02-hex]').fill('#8E271A');await menu().locator('.sd02-qf-hex button[type=submit]').click();await wait();
 check('hex chooses actual recent color',String(await act('repeat-color').getAttribute('aria-label')).includes('#8E271A'));
 check('color retains two selected fragments',await bar().locator('[data-sd02-count]').innerText()==='Выбрано 2');
 await shot('03-applied-color');await act('palette').click();await wait();
 check('applied custom HEX is in recent colors',await menu().locator('[data-sd02-recent] [data-sd02-color="#8e271a"]').count()===1);
 await p.keyboard.press('Escape');await wait();
 await act('weight').click();await wait();check('mixed toggle enables all',await act('weight').getAttribute('aria-pressed')==='true');
 await act('weight').click();await wait();check('all bold toggle removes all',await act('weight').getAttribute('aria-pressed')==='false');
 if(await p.evaluate(()=>document.activeElement?.closest('.sd02-quick-format')!==null)) {await p.keyboard.press('Alt+F10');await wait();check('Alt+F10 returns from palette focus to editor',await p.evaluate(()=>document.querySelector('[data-ms=body]').contains(document.activeElement)));}
 await p.keyboard.press('Alt+F10');await wait();check('Alt+F10 focuses toolbar',await act('font').evaluate(el=>el===document.activeElement));
 await p.keyboard.press('Alt+F10');await wait();check('Alt+F10 returns to editor',await p.evaluate(()=>document.querySelector('[data-ms=body]').contains(document.activeElement)));
 await act('palette').click();await menu().locator('[data-sd02-hex]').fill('zzzzzz');await menu().locator('.sd02-qf-hex button[type=submit]').click();await wait();check('invalid HEX keeps palette',await menu().locator('[data-sd02-hex]').getAttribute('aria-invalid')==='true');await p.keyboard.press('Escape');
 await act('deselect').click();await wait();check('deselect hides contextual UI only',!await bar().count()&&await p.locator('.sd01-desk').count()===1);
 if(!smoke){
  for(const [w,h] of [[1024,768],[1366,768],[1440,900],[1920,1080],[2048,750]]){
   await resize(w,h);await applyTheme('classic',100);
   for(const [l,r] of [[true,true],[false,true],[false,false],[true,false]]){
    await setPane('left',l);await setPane('right',r);
    const tag=w+'x'+h+'-'+(l?'L':'_')+(r?'R':'_');
    await select('p5','сила трения','top');await snap(tag+'-top',{menuKind:'font',screen:true});
    await select('p5','сопротивление среды','bottom');await snap(tag+'-bottom',{menuKind:'palette',screen:true});
    await p.keyboard.press('Escape');await wait();
   }
  }
  for(const [w,h] of [[1024,768],[1366,768],[1440,900],[1920,1080],[2048,750]]){
   await resize(w,h);
   for(const [tab,theme,ui] of [[1.25,'dark',100],[1.5,'custom',100],[1,'classic',130],[1.5,'dark',130]]){
    await zoom(tab);await applyTheme(theme,ui);await setPane('left',true);await setPane('right',true);
    const tag=w+'x'+h+'-tab'+tab+'-office'+ui+'-'+theme;
    await select('p6','сила трения','top');await snap(tag+'-top',{menuKind:'font'});
    await select('p6','сопротивление среды','bottom');await snap(tag+'-bottom',{menuKind:'palette'});
    await p.keyboard.press('Escape');await wait();
   }
  }
  // Real shortest-scrollport case. Reach currently clipped menu commands by
  // keyboard and by a real wheel, click actual targets, verify no page scroll.
  await resize(1024,768);await zoom(1.5);await applyTheme('custom',100);await setPane('left',true);await setPane('right',true);
  await select('p7','сила трения','top');await act('font').click();await wait();
  const narrowMenu=await menu().boundingBox(),beforeScroll=await p.locator('.ms-scroll').evaluate(e=>e.scrollTop);
  const fontSearch=menu().locator('[data-sd02-search]');await fontSearch.fill('Verdana');
  await p.keyboard.press('ArrowDown');await wait();const fontTarget=menu().locator('[data-sd02-font=verdana]');
  check('short zoom font result keyboard reached',await fontTarget.evaluate(e=>document.activeElement===e&&e.contains(document.elementFromPoint(e.getBoundingClientRect().x+e.getBoundingClientRect().width/2,e.getBoundingClientRect().y+e.getBoundingClientRect().height/2))));
  await shot('shortest-zoom-menu-font-reached');
  await p.keyboard.press('Enter');await wait();check('short zoom font applies and retains range',await bar().locator('[data-sd02-font-name]').innerText()==='Verdana');
  await act('palette').click();await wait();
  const menuRect=await menu().boundingBox(),paperScroll=await p.locator('.ms-scroll').evaluate(e=>e.scrollTop);
  await p.mouse.move(menuRect.x+menuRect.width*.48,menuRect.y+menuRect.height*.55);await p.mouse.wheel(0,1000);await p.waitForTimeout(120);await wait();
  check('short zoom palette independently scrolls',await menu().evaluate(e=>e.scrollTop>0));
  check('palette wheel does not move paper',Math.abs(await p.locator('.ms-scroll').evaluate(e=>e.scrollTop)-paperScroll)<1);
  const hex=menu().locator('[data-sd02-hex]');await hex.fill('345678');
  const apply=menu().locator('.sd02-qf-hex button[type=submit]');await apply.scrollIntoViewIfNeeded();await wait();
  check('short zoom HEX apply target reachable',await apply.evaluate(e=>e.contains(document.elementFromPoint(e.getBoundingClientRect().x+e.getBoundingClientRect().width/2,e.getBoundingClientRect().y+e.getBoundingClientRect().height/2))));
  await shot('shortest-zoom-menu-hex-reached');
  await apply.click();await wait();check('short zoom HEX applies and retains range',String(await act('repeat-color').getAttribute('aria-label')).includes('#345678'));
 }
 check('No runtime errors',report.errors.length===0,report.errors);check('Offline requests absent',report.external.length===0,report.external);
}catch(error){report.failure=error.stack;console.error(error.stack);try{const p=ctx?.pages()[0];await p?.screenshot({path:path.join(output,'fatal.png')});}catch{}process.exitCode=1;}
finally{await ctx?.close();fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2));const failures=report.checks.filter(c=>!c.pass);console.log(JSON.stringify({total:report.checks.length,failed:failures.map(x=>({tag:x.tag})),frames:report.frames.length,failure:report.failure}));if(failures.length)process.exitCode=1;}
}
run();
