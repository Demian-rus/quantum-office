/* Real headless browser, anonymous disposable Bank task. No installed Office and no user data. */
const A=require('node:assert/strict'),fs=require('node:fs/promises'),P=require('node:path'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto'),{chromium}=require('playwright');
const {seedBank,openBank}=require('./ink01-fixture.cjs');
const [file,out,mode='green',W='2048',H='746',scale='100',theme='light']=process.argv.slice(2);
(async()=>{await fs.mkdir(out,{recursive:true});const r={sha:createHash('sha256').update(await fs.readFile(file)).digest('hex'),mode,viewport:[+W,+H],scale:+scale,theme,frames:[],errors:[]};let b,context,worker;
 const url=pathToFileURL(P.resolve(file)).href,colors=theme==='dark'?'dark':'light';
 if(+scale!==100){
  const ext=P.resolve(out,'_extension');await fs.mkdir(ext,{recursive:true});
  await fs.writeFile(P.join(ext,'manifest.json'),JSON.stringify({name:'Temporary QX QA zoom control',manifest_version:3,version:'1.0',permissions:['tabs'],background:{service_worker:'zoom.js'}}));
  await fs.writeFile(P.join(ext,'zoom.js'),'chrome.runtime.onInstalled.addListener(()=>{});');
  context=await chromium.launchPersistentContext('',{channel:'chromium',headless:true,offline:true,viewport:null,colorScheme:colors,args:['--window-size='+W+','+H,'--disable-extensions-except='+ext,'--load-extension='+ext]});
  worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker',{timeout:15000});
 }else{b=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});context=await b.newContext({offline:true,viewport:{width:+W,height:+H},colorScheme:colors});}
 const p=context.pages()[0]||await context.newPage();r.browser=context.browser()?.version()||b?.version()||'Chromium persistent headless';p.on('pageerror',e=>r.errors.push(e.message));p.on('dialog',d=>d.accept());p.setDefaultTimeout(7500);
 try{
 await p.goto(pathToFileURL(P.resolve(file)).href);await seedBank(p);await p.reload();const {ink}=await openBank(p);
 if(theme==='dark')await p.evaluate(()=>document.documentElement.dataset.qoTheme='dark');
 if(theme==='custom')await p.evaluate(()=>{const s=document.documentElement.style;s.setProperty('--qo-accent','#8150a0');s.setProperty('--qo-surface','#edf3f7');s.setProperty('--qo-border','#b6c0cc')});
 if(worker){r.realBrowserZoom=await worker.evaluate(async({url,n})=>{const t=(await chrome.tabs.query({})).find(t=>t.url===url);await chrome.tabs.setZoom(t.id,n);return chrome.tabs.getZoom(t.id);},{url,n:+scale/100});A.equal(r.realBrowserZoom,+scale/100);}
 r.cssViewport=await p.evaluate(()=>[innerWidth,innerHeight,devicePixelRatio]);
 const form=ink.locator('#ink-equation');if(await form.isVisible())await form.click();else await ink.locator('[data-ink01-insert]').first().click().then(async()=>{await ink.locator('[data-ink01-category="formula"]').click();await ink.locator('[data-ink01-entry="formula:equation"]').click();});
 const eq=p.locator('.qw-equation-editor[open]'),L=s=>eq.locator(s);await eq.waitFor();
 const snap=()=>eq.evaluate(e=>{const box=x=>{const b=x.getBoundingClientRect();return ['x','y','width','height'].map(k=>+b[k].toFixed(3));};const s=['.eq-library-search','.eq-groups','.eq-kit:not([hidden]),.eq-shelf:not([hidden])','[data-eq-build]','[data-eq-preview]','[data-qw-close]','[data-eq-undo]','[data-eq-cancel]','[data-eq-apply]'];return {dialog:box(e),items:Object.fromEntries(s.map(k=>[k,box(e.querySelector(k))]))};});
 const groups=[0,1,7,9,0,'search',0,1,7,8,7,9,1,0,'search',7,9,1,7,0];
 await p.evaluate(()=>document.fonts.ready);
 for(const [i,g] of groups.entries()){
  if(g==='search')await L('[data-eq-search]').fill('нет совпадений 3947592');else await L('[data-eq-group="'+g+'"]').click();
  r.frames.push({g,immediate:await snap()});await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));r.frames.at(-1).after=await snap();
  if([0,1,2,3,5].includes(i))await p.screenshot({path:P.join(out,i+'-'+g+'.png')});
 }
 const arrow=L('.eq-nav-scroll').filter({visible:true});
 if(await arrow.count()===2){
  const before=await snap(),nav=L('.eq-groups');await nav.evaluate(n=>n.scrollLeft=0);await p.waitForTimeout(70);
  const old=await nav.evaluate(n=>n.scrollLeft);await arrow.last().click();await p.waitForTimeout(70);const moved=await nav.evaluate(n=>n.scrollLeft);
  await L('[data-eq-group="9"]').focus();await p.waitForTimeout(50);
  const keyboard=await nav.evaluate(n=>{const e=n.ownerDocument.activeElement,a=n.getBoundingClientRect(),b=e.getBoundingClientRect();return {focus:e.dataset.eqGroup,visible:b.left>=a.left-1&&b.right<=a.right+1};});
  const after=await snap();r.arrows={old,moved,keyboard,stable:JSON.stringify(before)===JSON.stringify(after)};
  if(mode==='green') {A.ok(moved>old);A.equal(keyboard.focus,'9');A.ok(keyboard.visible);A.ok(r.arrows.stable);}
 }
 const samples=r.frames.flatMap(f=>[f.immediate,f.after]),ref=samples[0],max=(get)=>Math.max(...samples.map(x=>Math.max(...get(x).map((v,i)=>Math.abs(v-get(ref)[i])))));
 r.drift={dialog:max(x=>x.dialog),controls:Object.fromEntries(Object.keys(ref.items).map(k=>[k,max(x=>x.items[k])]))};
 for(const k of ['sub','sup','subsup']){
  await L('[data-eq-group="0"]').click();await L('[data-eq-tool="'+k+'"]').click();
  const gaps=await L('[data-node="'+k+'"]').evaluate(el=>{const b=[...el.querySelectorAll(':scope > .qw-eq-slot input')].map(e=>{const b=e.getBoundingClientRect(),cs=getComputedStyle(e),extra=e===document.activeElement?parseFloat(cs.outlineWidth)+parseFloat(cs.outlineOffset):0;return{x:b.left-extra,y:b.top-extra,r:b.right+extra,b:b.bottom+extra}});return{horizontal:Math.min(...b.slice(1).map(z=>z.x-b[0].r)),vertical:b.length===3?b[1].y-b[2].b:null,rects:b}});
  gaps.preview=await L('[data-eq-preview] .qw-eq-hole').evaluateAll(ns=>{const b=ns.map(e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,r:r.right,b:r.bottom}});return b.length>1?{h:Math.min(...b.slice(1).map(z=>z.x-b[0].r)),v:b.length===3?b[1].y-b[2].b:null,rects:b}:null});
  gaps.previewStyle=await L('[data-eq-preview] .qw-eq-hole').first().evaluate(n=>{const c=getComputedStyle(n),bg=getComputedStyle(n.closest('[data-eq-preview]'));return {color:c.color,opacity:c.opacity,background:bg.backgroundColor};});
  if(k==='sup')await L('[data-eq-preview] .qw-eq-hole').first().screenshot({path:P.join(out,'preview-hole.png')});
  (r.gaps||={})[k]=gaps;await p.screenshot({path:P.join(out,'empty-'+k+'.png')});await L('[data-eq-undo]').click();
 }
 r.pass=r.drift.dialog<=1&&Object.entries(r.drift.controls).filter(([k])=>!k.startsWith('.eq-kit')).every(([,v])=>v<=1)&&Object.values(r.gaps).every(x=>x.horizontal>=3&&(!x.vertical||x.vertical>=3)&&x.preview&&x.preview.h>=3&&(!x.preview.v||x.preview.v>=3));
 A.equal(r.errors.length,0);
 if(mode==='green')A.ok(r.pass,JSON.stringify({drift:r.drift,gaps:r.gaps}));
 else A.equal(r.pass,false,'The historical defect should be reproduced');
 console.log(JSON.stringify({pass:r.pass,drift:r.drift,gaps:r.gaps}));
 }catch(e){r.error=e.stack;await p.screenshot({path:P.join(out,'failure.png')}).catch(()=>{});throw e;}finally{await fs.writeFile(P.join(out,'result.json'),JSON.stringify(r,null,2));await context.close();if(b)await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
