// Disposable bank. Browser-injected pen contact and scripted lifecycle faults, no tablet.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
(async()=>{
 const native=process.env.QO_NATIVE_TEST==='1';
 if(native && (process.platform!=='win32'||process.env.RUNNER_ENVIRONMENT!=='github-hosted'||!process.env.QO_NATIVE_PID))throw Error('Requires disposable runner');
 const browser=native?null:await chromium.launch();
 const connection=native?await require('./task1664_cdp.cjs').connectNative('release-fix'):null;
 try{
  const p=native?connection.page:await browser.newPage({offline:true,viewport:{width:1366,height:900}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
  if(!native)await p.goto(pathToFileURL(process.argv.slice(2).find(arg=>arg.endsWith('.html'))||'Quantum-Office.html').href);
  await p.waitForFunction(()=>typeof qwOpenInk==='function'&&typeof qwBankRepository!=='undefined');
  await p.evaluate(async native=>{
   await qwBankRepository.open();
   if(native&&(!(qwBankRepository instanceof SQLiteBankRepository)||!qwBankRepository.binaryInk||!qwBankRepository.compactRecovery||!qwBankRepository.archiveEnabled))throw Error('Expected production SQLite v4 and binary Ink');
   const task=qwTask('short');task.prompt='Ink regression';
   await qwBankRepository.createTask({id:'pen01',subject:'physics',task});
   await qwOpenInk({id:'pen01'});
  },native);
  const ink=p.frameLocator('.qw-ink-dialog iframe'),layer=ink.frameLocator('#publication').locator('.ink-layer').first();
  const click=id=>ink.locator('#'+id).click();
  await layer.waitFor();await click('pen');
  const box=await layer.boundingBox(),x=Math.round(box.x+box.width*.44),y=Math.round(box.y+box.height*.32);
  const cdp=await p.context().newCDPSession(p);
  const pen=(type,dx,force)=>cdp.send('Input.dispatchMouseEvent',{type,pointerType:'pen',button:'left',buttons:force?1:0,x:x+dx,y,force});
  await pen('mousePressed',0,.6);await p.waitForTimeout(950);
  assert.equal(await layer.evaluate(el=>el.dispatchEvent(new PointerEvent('contextmenu',{bubbles:true,cancelable:true,pointerType:'pen',button:2}))),false);
  await pen('mouseReleased',0,0);
  const count=()=>layer.locator('[data-stroke]').count();
  assert.equal(await count(),1);
  assert.equal(await layer.evaluate(el=>el.dispatchEvent(new PointerEvent('contextmenu',{bubbles:true,cancelable:true,pointerType:'mouse',button:2,clientX:40}))),true);
  await click('ink-mode');await click('brush');
  await pen('mousePressed',0,.15);await pen('mouseMoved',25,.88);await pen('mouseReleased',29,0);
  await p.mouse.click(x+40,y);assert.equal(await count(),3);
  const result=await layer.evaluate(el=>{
   const r=el.getBoundingClientRect(),doc=el.ownerDocument;
   const fire=(type,id,opt={},target=el)=>target.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,
    pointerId:id,pointerType:'pen',button:0,buttons:type==='pointerup'?0:1,isPrimary:true,
    clientX:r.left+60,clientY:r.top+160,pressure:.42,...opt}));
   // Synthetic IDs have no native capture. Include silent failure and thrown NotFoundError.
   const old=el.setPointerCapture;
   el.setPointerCapture=()=>{throw new DOMException('interrupted','NotFoundError')};
   fire('pointerdown',72);fire('pointerup',72,{},doc.body);
   el.setPointerCapture=()=>{};
   fire('pointerdown',73);fire('lostpointercapture',73);fire('pointerup',73);
   fire('pointerdown',74);fire('pointercancel',74);
   fire('pointerdown',75);doc.defaultView.dispatchEvent(new Event('blur'));
   fire('pointerdown',76);fire('pointermove',76,{buttons:0,pressure:0});
   fire('pointerdown',77);fire('pointerdown',78);fire('pointercancel',77);fire('pointerup',78);
   fire('pointerdown',79,{isPrimary:false});fire('pointerup',79,{isPrimary:false});
   fire('pointerdown',80);doc.defaultView.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyP',key:'p'}));fire('pointerup',80);
   for(let i=0;i<300;i++){
    const id=90+i%3;fire('pointerdown',id);fire('pointermove',id,{clientX:r.left+80+i%10});fire('pointerup',id);
   }
   el.setPointerCapture=old;
   return el.querySelectorAll('[data-stroke]').length;
  });
  assert.equal(result,306);await click('save');
  await ink.locator('#message').filter({hasText:'Сохранена редакция'}).waitFor();
  const saved=await p.evaluate(async()=>{const {ink}=await qwBankRepository.readInk('pen01'),s=ink.ink.pages[0].strokes;return [s.length,s[1].pressure]});
  assert.equal(saved[0],306);assert.ok(Math.max(...saved[1])>.8&&Math.min(...saved[1])<.2);
  assert.deepEqual(errors,[]);console.log('PASS',native?'WebView2 SQLite':'offline Chromium','306 objects, hold, capture, cancel, blur, swap, hover, pressure',saved[1]);
  if(native||process.argv.includes('--with-clipboard')){
   await click('back');await p.locator('.qw-ink-dialog').waitFor({state:'detached'});
   // Match the standalone clipboard fixture. Small Windows desktops start
   // with the properties dock folded and resize on each WebView launch.
   console.log('Initial viewport',await p.evaluate(()=>[innerWidth,innerHeight]));
   await cdp.send('Emulation.setDeviceMetricsOverride',{width:1450,height:950,deviceScaleFactor:1,mobile:false});
   try{await require('./release_fix_clipboard.cjs')(p);}
   finally{await cdp.send('Emulation.clearDeviceMetricsOverride');}
  }
 }finally{await (browser||connection.browser).close()}
})().catch(e=>{console.error(e);process.exitCode=1});
