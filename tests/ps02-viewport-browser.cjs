'use strict';
/* Standalone ordinary HTML, ephemeral browser profiles only. Output JSON and PNG proof.
   CSS pixels are sampled from actual screen rectangles, not from viewport implementation. */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
(async()=>{
 const html=path.resolve(process.argv[2]||'Quantum-Office.html'),out=path.resolve(process.argv[3]),red=process.argv.includes('--baseline'),real=process.argv.includes('--real-zoom');
 fs.mkdirSync(out,{recursive:true});
 const realExt=path.join(out,'isolated-zoom-tool');if(real){fs.mkdirSync(realExt,{recursive:true});fs.writeFileSync(path.join(realExt,'manifest.json'),JSON.stringify({manifest_version:3,name:'Quantum isolated viewport scale check',version:'1.0',permissions:['tabs'],background:{service_worker:'worker.js'}}));fs.writeFileSync(path.join(realExt,'worker.js'),'chrome.runtime.onInstalled.addListener(()=>{});');} const b=real?null:await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
 const reports=[],errors=[];let checks=0,maxError=0;
 const frames=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const near=(a,b,msg)=>{const d=Math.abs(a-b);maxError=Math.max(maxError,d);assert.ok(d<=1.001,msg+' deviation '+d+' CSS px');checks++};
 try{
 for(const [w,h,zoom] of (red?[[2047,746,1]]:[[2047,746,1],[1440,900,1],[1366,768,1],[1024,768,1],[2047,746,1.25],[1366,768,1.5]])){
 const c=real?await chromium.launchPersistentContext('',{executablePath:process.env.CHROMIUM_PATH||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true,ignoreDefaultArgs:['--disable-extensions'],offline:true,viewport:null,args:['--disable-extensions-except='+realExt,'--load-extension='+realExt,'--disable-sync','--headless=new','--window-size='+w+','+h]}):await b.newContext({viewport:{width:Math.round(w/zoom),height:Math.round(h/zoom)},deviceScaleFactor:zoom}),p=await c.newPage();p.setDefaultTimeout(11000);p.on('pageerror',e=>errors.push(e.message));
 const url=pathToFileURL(html).href;
 const open=async()=>{await p.goto(url);await p.locator('[data-action=route][data-target=photo]').first().click();const k=p.locator('.ps-home [data-ps-template=kitchen]').first();await k.waitFor({state:'attached'});await k.click();await require('./ps04-preview-fixture.cjs').ps04AcceptTemplatePreview(p);await p.locator('#qo-photo-canvas').waitFor();await frames(p);};
 try{
 await open();if(real){const sw=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker',{timeout:9000});const actual=await sw.evaluate(async({url,zoom})=>{const t=(await chrome.tabs.query({})).find(t=>t.url===url);if(!t)throw Error('No isolated file tab');await chrome.tabs.setZoom(t.id,zoom);return chrome.tabs.getZoom(t.id);},{url,zoom});assert.equal(actual,zoom);await p.waitForFunction(z=>Math.abs(devicePixelRatio-z)<.02,zoom);await frames(p);await p.locator('[data-action=photo-fit]').click();await frames(p);}
 const get=()=>p.evaluate(()=>{const e=s=>document.querySelector(s),rect=v=>{const r=v.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}},v=e('#qs-stage'),a=e('#qo-photo-canvas');return {s:rect(v),c:rect(a),canvas:[a.width,a.height],offset:[v.scrollLeft,v.scrollTop],rulers:e('[data-action=photo-rulers]').getAttribute('aria-pressed'),x:rect(e('[data-qs-ruler=x]')),y:rect(e('[data-qs-ruler=y]')),viewport:e('.ps02-viewport')?rect(e('.ps02-viewport')):null}});
 const toggle=p.locator('[data-action=photo-rulers]');const initial=await get();
 if(red){await p.evaluate(()=>qoPhotoZoomTo(.35));await frames(p);const small=await get();await p.screenshot({path:path.join(out,'baseline-35.png')});reports.push({initial,small,observed:{defaultRulers:initial.rulers,verticalCenterError:small.c.y+small.c.h/2-small.s.y-small.s.h/2,rulersInsideArt:await p.locator('.qs-stage-inner > [data-qs-ruler]').count()}});continue;}
 assert.equal(initial.rulers,'false');assert.deepEqual(initial.canvas,[1280,720]);assert.equal(initial.x.h,0);assert.equal(initial.y.w,0);
 const center=(q,n)=>{near(q.c.x+q.c.w/2,q.s.x+q.s.w/2,n+' center X');near(q.c.y+q.c.h/2,q.s.y+q.s.h/2,n+' center Y')};
 center(initial,'initial');near(initial.s.x,initial.viewport.x,'no left gutter');near(initial.s.y,initial.viewport.y,'no top gutter');
 await p.locator('[data-action=photo-fit]').click();await frames(p);center(await get(),'fit');
 await p.evaluate(()=>{qoPhotoZoomTo(.35);document.querySelector('#qo-photo-canvas').focus({preventScroll:true})});await frames(p);center(await get(),'35%');
 await p.keyboard.press('Shift+R');await frames(p);assert.equal(await toggle.getAttribute('aria-pressed'),'true');
 const state0=await p.evaluate(()=>JSON.stringify(qoPhotoState()));let series=[];
 for(const z of [.35,.81,1,1.5,2]){
 await p.evaluate(z=>qoPhotoZoomTo(z),z);await frames(p);
 const before=await get();near(before.x.bottom,before.s.y,'top gutter edge');near(before.y.right,before.s.x,'left gutter edge');let extremes=[];
 for(const frac of [.08,.5,.92]){
  await p.evaluate(f=>{const s=document.querySelector('#qs-stage');s.scrollLeft=f*(s.scrollWidth-s.clientWidth);s.scrollTop=f*(s.scrollHeight-s.clientHeight)},frac);await frames(p);const q=await get();
  near(before.x.x,q.x.x,'ruler pinned X');near(before.y.y,q.y.y,'ruler pinned Y');
  const ticks=await p.evaluate(()=>['x','y'].flatMap(axis=>['start','middle','end'].map(ref=>{const m=document.querySelector('[data-qs-ruler='+axis+'] [data-ref='+ref+']'),r=m.getBoundingClientRect();return {axis,ref,val:+m.dataset.value,screen:axis==='x'?r.left:r.top}})));
  const ds=[];for(const m of ticks){const x=m.axis==='x',dim=x?0:1,expected=(x?q.c.x:q.c.y)+m.val/q.canvas[dim]*(x?q.c.w:q.c.h);near(m.screen,expected,'tick '+m.ref+','+m.axis);ds.push(Math.abs(m.screen-expected));}
  extremes.push({frac,offset:q.offset,max:Math.max(...ds)});
 }
 series.push({z,extremes});
 }
 const stage=p.locator('#qs-stage');await p.locator('[data-action=photo-fit]').click();await p.evaluate(()=>qoPhotoZoomTo(.81));await frames(p);const q=await get(),sel=await p.evaluate(()=>{const a=document.querySelector('#qo-photo-canvas'),s=document.querySelector('#qs-stage'),r=a.getBoundingClientRect(),t=s.getBoundingClientRect();for(const fy of [.44,.56,.67,.33])for(const fx of [.62,.45,.3,.76,.18,.89]){const x=Math.round(Math.max(r.left,t.left)+(Math.min(r.right,t.right)-Math.max(r.left,t.left))*fx),y=Math.round(Math.max(r.top,t.top)+(Math.min(r.bottom,t.bottom)-Math.max(r.top,t.top))*fy);if(document.elementFromPoint(x,y)===a)return {x,y};}return null;});assert.ok(sel,'visible artboard mouse target exists');
 const read=()=>p.evaluate(pt=>{const a=document.querySelector('#qo-photo-canvas'),r=a.getBoundingClientRect();return {u:(pt.x-r.x)/r.width,v:(pt.y-r.y)/r.height,w:r.width,h:r.height};},sel);
 const d0=await read();await p.mouse.move(sel.x,sel.y);await p.keyboard.down('Control');await p.mouse.wheel(0,-95);await p.waitForFunction(()=>qoPhotoZoom>.815);await p.keyboard.up('Control');await frames(p);const d1=await read();
 assert.ok(d1.w>d0.w,'actual ctrl + wheel changed scale');near(d0.u*d1.w,d1.u*d1.w,'wheel point x');near(d0.v*d1.h,d1.v*d1.h,'wheel point y');
 const v=await get();await p.keyboard.down('Space');await p.mouse.move(sel.x,sel.y);await p.mouse.down();await p.mouse.move(sel.x-57,sel.y-41,{steps:5});await p.mouse.up();await p.keyboard.up('Space');await frames(p);const pan=await get();near(pan.c.x,v.c.x-57,'mouse pan x');near(pan.c.y,v.c.y-41,'mouse pan y');
 const centerUV=q=>[(q.s.x+q.s.w/2-q.c.x)/q.c.w,(q.s.y+q.s.h/2-q.c.y)/q.c.h];
 const keep=centerUV(pan);await p.evaluate(()=>render());await frames(p);const rebuilt=await get(),after=centerUV(rebuilt);near(keep[0]*rebuilt.c.w,after[0]*rebuilt.c.w,'rerender centre X');near(keep[1]*rebuilt.c.h,after[1]*rebuilt.c.h,'rerender centre Y');assert.equal(await p.evaluate(()=>JSON.stringify(qoPhotoState())),state0);
 await p.locator('[data-action=photo-fit]').click();await frames(p);
 if(w===2047&&zoom===1){await p.screenshot({path:path.join(out,'on-fit.png')});await p.evaluate(()=>qoPhotoZoomTo(.35));await frames(p);await p.screenshot({path:path.join(out,'on-35.png')});}
 await p.reload();await p.locator('[data-action=route][data-target=photo]').first().click();await p.locator('.ps-home [data-ps-template=kitchen]').first().click();await require('./ps04-preview-fixture.cjs').ps04AcceptTemplatePreview(p);
 const replace=p.locator('dialog[open] [value=replace]').first();if(await replace.isVisible())await replace.click();await p.locator('#qo-photo-canvas').waitFor();
 const saved=await p.evaluate(()=>({v:document.querySelector('[data-action=photo-rulers]')?.getAttribute('aria-pressed'),layout:globalThis.qoLayoutPrefs.get('photo','rulersOn',null)}));assert.equal(saved.v,'true','cold UI from persisted preference: '+JSON.stringify(saved));assert.equal(saved.layout,true);
 await toggle.click();assert.equal(await toggle.getAttribute('aria-pressed'),'false');reports.push({w,h,zoom,initial,series});
 }finally{await c.close();}
 }
 assert.deepEqual(errors,[]);
 }finally{await b?.close();fs.writeFileSync(path.join(out,'viewport-'+(red?'red':'green')+'.json'),JSON.stringify({html,browserZoomMethod:real?'chrome.tabs.setZoom in isolated native browser':'device-scale and effective viewport',sha256:require('node:crypto').createHash('sha256').update(fs.readFileSync(html)).digest('hex'),reports,checks,maxError,errors},null,2));}
 console.log(red?'PS01 RED sampled':'PS02 viewport PASS',reports.length,'profiles',checks,'geometry checks; worst error',maxError,'CSS px');
})().catch(e=>{console.error(e);process.exitCode=1;});
