// Run against the assembled OFFLINE HTML. Anonymous browser; synthetic bank only.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs/promises'),zlib=require('node:zlib');
(async()=>{
 const expectOldDash=process.argv.includes('--expect-raster-baseline');const file=path.resolve(process.argv[2]||'Quantum-Office.html'),evidence=process.argv[3];if(evidence)await fs.mkdir(evidence,{recursive:true});
 const browser=await chromium.launch(process.env.QX_BROWSER_EXECUTABLE?{executablePath:process.env.QX_BROWSER_EXECUTABLE}:{});
 try{
  const page=await browser.newPage({offline:true,viewport:{width:1450,height:940},acceptDownloads:true}),errors=[];page.setDefaultTimeout(7500);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.goto(pathToFileURL(file).href);
  await page.evaluate(async()=>{await qwBankRepository.open();for(const id of ['sciInk3A','sciInk3B']){const task=qwTask('short');task.prompt='Синтетическое построение для измерения.';await qwBankRepository.createTask({id,subject:'physics',task});}await qwOpenInk({id:'sciInk3A'});});
  const ink=page.frameLocator('.qw-ink-dialog iframe'),layer=ink.frameLocator('#publication').locator('.ink-layer').first(),id=k=>ink.locator('#'+k),click=k=>id(k).click(),count=()=>layer.locator('.ink-strokes > [data-stroke]').count();
  const draw=points=>layer.evaluate((node,pts)=>{
   const send=(type,p,i)=>{const xy=new DOMPoint(...p).matrixTransform(node.getScreenCTM());node.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'pen',pointerId:45,isPrimary:true,button:0,buttons:type==='pointerup'?0:1,pressure:type==='pointerup'?0:(.25+i*.12),clientX:xy.x,clientY:xy.y}));};
   send('pointerdown',pts[0],0);pts.slice(1).forEach((p,i)=>send('pointermove',p,i));send('pointerup',pts.at(-1),0);
  },points);
  const close=async()=>{await click('back');await page.locator('.qw-ink-dialog').waitFor({state:'detached'});},open=async key=>{await page.evaluate(key=>qwOpenInk({id:key}),key);await layer.waitFor();};
  const save=async key=>{const before=await page.evaluate(async k=>(await qwBankRepository.readInk(k)).ink?.revision||0,key);await click('save');await page.waitForFunction(async ([k,n])=>((await qwBankRepository.readInk(k)).ink?.revision||0)>n,[key,before]);return page.evaluate(async k=>(await qwBankRepository.readInk(k)).ink.ink,key);};
  const pro=async()=>{if(await id('ink-mode').getAttribute('aria-pressed')!=='true')await click('ink-mode');};
  const setNum=async(k,v)=>{await id(k).fill(String(v));await id(k).press('Tab');};
  await layer.waitFor();await pro();await click('shape');await ink.locator('[data-kind=rectangle]').click();await draw([[44,74],[92,110]]);
  await ink.locator('[data-kind=arrow]').click();await id('snap-objects').check();await id('line-style').selectOption('dashDot');await draw([[43.4,74.9],[77.5,124.5]]);
  await id('pro-guide').selectOption('protractor');await setNum('pro-guide-length',50);
  if(evidence){await layer.evaluate(el=>{const fire=(type,x,y)=>{const p=new DOMPoint(x,y).matrixTransform(el.getScreenCTM());el.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'pen',pointerId:53,isPrimary:true,button:0,buttons:1,pressure:.5,clientX:p.x,clientY:p.y}));};fire('pointerdown',106,142);fire('pointermove',135,125);});assert((await layer.locator('[data-guide-hint]').textContent()).includes('50.0 мм'));await page.screenshot({path:path.join(evidence,'ink-protractor-live.png')});await layer.evaluate(el=>el.dispatchEvent(new PointerEvent('pointercancel',{bubbles:true,pointerType:'pen',pointerId:53,isPrimary:true})));assert.equal(await count(),2);}
  await draw([[106,142],[135,125]]);
  await id('pro-guide').selectOption('compass');await setNum('pro-guide-length',16);await draw([[110,172],[113,180]]);
  if(!expectOldDash){await id('pro-library').locator('summary').click();await id('style-name').fill('Циркуль R16');await click('style-add');}
  await draw([[4,160],[7,175]]);assert.equal(await count(),4,'impossible fixed radius must not commit');
  await click('pen');await ink.locator('[data-pen-profile=brush]').click();await id('pro-pressure').selectOption('flat');await draw([[31,192],[40,194],[48,198],[54,194]]);
  let a=await save('sciInk3A'),ss=a.pages[0].strokes;assert.equal(ss.length,5);assert.deepEqual(ss[1].points[0],ss[0].points[0]);
  const [v,w]=ss[2].points,dx=w[0]-v[0],dy=w[1]-v[1];assert(Math.abs(Math.hypot(dx,dy)-50)<1e-8);assert(Math.abs(Math.atan2(dy,dx)*180/Math.PI+30)<1e-8);
  assert.equal(ss[3].kind,'circle');assert(Math.abs(ss[3].points[2][0]-ss[3].points[0][0]-32)<1e-8);assert(ss[4].pressure.every(n=>n===.65));
  // PDF must retain actual vector paths (no document-sized image) for these styles; previews/guide labels must never be published.
  await click('ink-science-export');await id('ise-format').selectOption('pdf');await id('ise-range').selectOption('current');await id('ise-layer').selectOption('solution');await id('ise-grid').setChecked(false);await ink.locator('#ise-save:not([disabled])').waitFor({timeout:20000});
  const started=page.waitForEvent('download',{timeout:15000});await click('ise-save');const pdf=await started.catch(async e=>{throw Error((await id('ise-status').textContent())+'; '+e.message);}),bytes=await fs.readFile(await pdf.path()),bin=bytes.toString('latin1');
  const streams=[];for(const m of bin.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)){const data=Buffer.from(m[1],'latin1');try{streams.push(zlib.inflateSync(data).toString('latin1'));}catch{streams.push(data.toString('latin1'));}}
  assert.equal(streams.some(s=>/\[[\d.\s]+\]\s+0\s+d\b/.test(s)),!expectOldDash,'expected PDF dash behavior');assert(streams.some(s=>/\bm\b/.test(s)&&/\bl\b/.test(s)),'expected PDF vector drawing operators');assert.equal(/\/Subtype\s*\/Image\b/.test([bin,...streams].join('\n')),expectOldDash,'raster fallback permitted only in the explicitly marked baseline run');
  if(evidence)await pdf.saveAs(path.join(evidence,'guides-vector-solution.pdf'));
  await id('ise-dialog').waitFor({state:'hidden'});
  if(!expectOldDash){
   await click('ink-science-export');await id('ise-format').selectOption('png');await id('ise-layer').selectOption('solution');await id('ise-grid').setChecked(false);await id('ise-alpha').check();await ink.locator('#ise-save:not([disabled])').waitFor();
   const startedPNG=page.waitForEvent('download',{timeout:30000});await click('ise-save');const png=await startedPNG,pngBytes=await fs.readFile(await png.path());
   const phys=pngBytes.indexOf('pHYs');assert(phys>0);assert.equal(pngBytes.readUInt32BE(phys+4),11811);
   const imgProof=await page.evaluate(async data=>{const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();const c=document.createElement('canvas');c.width=248;c.height=351;const cx=c.getContext('2d');cx.drawImage(img,0,0,c.width,c.height);const d=cx.getImageData(0,0,c.width,c.height).data;let painted=0;for(let i=3;i<d.length;i+=4)if(d[i]>10)painted++;return [img.width,img.height,d[3],painted];},pngBytes.toString('base64'));
   assert.deepEqual(imgProof.slice(0,3),[2480,3508,0]);assert(imgProof[3]>120);if(evidence)await png.saveAs(path.join(evidence,'transparent-ink-300dpi.png'));await id('ise-dialog').waitFor({state:'hidden'});
  }
  await click('select');await ink.locator('#ink-stack summary').click();await id('ink-stack-list').selectOption(ss[0].id);assert.equal(await id('selection-count').textContent(),'Выбрано: 1');await ink.locator('[data-layer=front]').click();
  const reordered=await save('sciInk3A');assert.equal(reordered.pages[0].strokes.at(-1).id,ss[0].id);
  await click('undo');await layer.locator('.ink-strokes > [data-stroke]').first().waitFor();await click('redo');await layer.locator('.ink-strokes > [data-stroke]').first().waitFor();
  // Real staged image, not mocks or a data-less resource reference.
  const data=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=20;c.height=16;const x=c.getContext('2d');x.fillStyle='#219681';x.fillRect(0,0,20,16);return c.toDataURL('image/png').split(',')[1]});
  await id('image-picker').setInputFiles({name:'synthetic-ink.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});await layer.locator('[data-ink-image]').first().waitFor();
  a=await save('sciInk3A');const img=a.pages[0].strokes.find(s=>s.tool==='image');assert(img?.resource?.key);
  if(!await id('ink-stack').getAttribute('open')&&!(await id('ink-stack').evaluate(el=>el.open)))await ink.locator('#ink-stack summary').click();
  await id('ink-stack-list').selectOption(img.id);await click('copy-ink');if(evidence)await page.screenshot({path:path.join(evidence,'ink-layers-and-geometry.png')});
  await close();await open('sciInk3B');await pro();await click('select');
  await id('paste-ink').evaluate(el=>{const e=new Event('paste',{cancelable:true,bubbles:true});Object.defineProperty(e,'clipboardData',{value:{items:[],getData:()=> 'Внешний обычный текст'}});el.ownerDocument.defaultView.dispatchEvent(e);});
  assert.equal(await count(),0,'unrelated foreign text must not paste a stale internal image');
  await click('paste-ink');await layer.locator('[data-ink-image]').first().waitFor();await click('undo');await layer.locator('[data-ink-image]').first().waitFor({state:'detached'});await click('redo');await layer.locator('[data-ink-image]').first().waitFor();
  const b=await save('sciInk3B'),copy=b.pages[0].strokes[0];assert.equal(copy.resource.key,img.resource.key);assert.notEqual(copy.id,img.id);
  await close();await page.reload();await page.evaluate(()=>qwBankRepository.open());await open('sciInk3B');await layer.locator('[data-ink-image] image').first().waitFor();assert.equal(await count(),1);
  const result=await page.evaluate(async()=>{const A=await qwBankRepository.readInk('sciInk3A'),B=await qwBankRepository.readInk('sciInk3B');return {a:A.ink.ink,b:B.ink.ink,keys:B.resources.map(e=>e.ref.key)};});
  assert.deepEqual(result.a,a);assert.deepEqual(result.b,b);assert(result.keys.includes(img.resource.key));assert.deepEqual(errors,[]);
  if(!expectOldDash){await click('pen');await ink.locator('#pro-styles button').filter({hasText:'Циркуль R16'}).click();assert.equal(await id('pro-guide').inputValue(),'compass');assert.equal(await id('pro-guide-length').inputValue(),'16');assert(await id('snap-objects').isChecked());}

  console.log(JSON.stringify({profile:'fresh offline Chromium, two real disposable Bank tasks',objectSnap:true,anglesAndLengths:true,compassRadius:true,outsideRejected:true,pressureProfile:true,pdf:expectOldDash?'baseline: dashed arrow rasterized':'vector dash operators; no image XObjects',transparentPNG300dpi:!expectOldDash,layerPickAndReorder:true,crossTaskImageHash:img.resource.key,independentObjectIds:true,undoRedoAndColdReopen:true,sourceUnmodified:true,restoredUserCompass:!expectOldDash,errors}));
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
