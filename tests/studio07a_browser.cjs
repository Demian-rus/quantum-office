/* Run after npm run build. A fresh offline profile, no imported user records. */
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch();
 try{
  const ctx=await browser.newContext({offline:true,viewport:{width:1366,height:840}});
  await ctx.addInitScript(()=>{window.print=()=>{window.top.__printed=document.documentElement.outerHTML;};});
  const p=await ctx.newPage(),errors=[];
  p.setDefaultTimeout(7500);p.on('pageerror',e=>{errors.push(e.message);console.error(e);});p.on('dialog',d=>d.accept());
  const ms=k=>p.locator('[data-ms="'+k+'"]'),ink=p.frameLocator('.ms-ink-frame'),sheet=ink.frameLocator('#publication');
  const layer=sheet.locator('.ink-layer').first(),images=sheet.locator('[data-ink-image]');
  const button=id=>ink.locator('#'+id),insert=type=>button('ink-insert').selectOption(type);
  const item=()=>p.evaluate(()=>structuredClone(materialSession.doc.blocks[0].items[0]));
  const saved=()=>p.waitForFunction(()=>!materialSession.pending&&!materialSession.dirty&&!materialSession.busy&&!materialSession.error&&!materialInkBusy());
  const open=async()=>{await p.locator('[data-material-id]').filter({hasText:'Проверка Ink'}).first().click();await layer.waitFor();};
  const url=pathToFileURL(path.resolve('Quantum-Office.html')).href;
  await p.goto(url);await p.locator('.global-bar [data-target=studio]').click();
  await ms('new').click();await ms('newtype').selectOption('handwriting');await ms('new-title').fill('Проверка Ink');
  await ms('orientation').selectOption('landscape');await ms('create').click();await layer.waitFor();
  assert.equal(await layer.getAttribute('viewBox'),'0 0 297 210');assert.equal(await sheet.locator('.qw-task-number,.qw-task-heading').count(),0);
  await button('ink-title').click();await p.locator('input[name=topic]').fill('Механика');
  await p.locator('input[name=tags]').fill('опыт, динамика');await p.locator('.ms-new-form button').click();
  const drag=async(x,y,u,v)=>{
   const r=await layer.boundingBox(),k=r.width/297;
   await p.mouse.move(r.x+x*k,r.y+y*k);await p.mouse.down();await p.mouse.move(r.x+u*k,r.y+v*k,{steps:8});await p.mouse.up();
  };
  await drag(230,40,265,54);await button('shape').click();await drag(236,70,278,70);
  assert.ok((await item()).model.pages[0].strokes[0].points.at(-1)[0]>260);
  await button('paper-guide').selectOption('ruled');await button('add').click();
  await button('paper-guide').selectOption('grid');await button('remove-page').click();await button('undo').click();
  assert.deepEqual((await item()).model.pages.map(p=>[p.grid,p.ruled]),[[false,true],[true,false]]);
  await button('redo').click();await button('undo').click();await button('page').selectOption('0');
  await p.setViewportSize({width:1280,height:720});
  await ink.locator('#publication').evaluate(frame=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.ok(await layer.evaluate(el=>el.getBoundingClientRect().bottom<=window.innerHeight+1),'whole first sheet fits even with a second page');
  await insert('geometry');await p.locator('[data-qw-action=visual-cancel]').click();assert.equal(await images.count(),0);
  const original=await p.evaluate(async()=>{
   const doc=qoIllustrationDocument('diagram',materialScienceDefault('geometry'),{title:'Контрольный чертёж'});
   await materialStore('put',{id:doc.id,doc,revision:0});return doc;
  });
  await insert('library');await p.locator('[data-il-select]').first().check();await p.locator('[data-il-action=use]').click();await images.first().waitFor();
  const base=(await item()).resources[0].ref.key;
  await button('edit-model').click();await p.locator('[data-tool=point]').click();
  await p.locator('#qw-visual-stage svg').click({position:{x:80,y:110}});
  await p.locator('[data-qw-action=visual-apply]').click();await saved();
  const modified=(await item()).resources[0].ref.key;assert.notEqual(modified,base);
  assert.deepEqual(await p.evaluate(async id=>(await materialStore('get',{id})).doc,original.id),original);
  await button('undo').click();assert.equal((await item()).resources[0].ref.key,base);
  await button('redo').click();assert.equal((await item()).resources[0].ref.key,modified);
  await button('page').selectOption({value:'1'});await insert('graph');await p.locator('[data-qw-action=visual-apply]').click();await saved();
  const png=await p.evaluate(()=>{
   const c=document.createElement('canvas');c.width=64;c.height=32;const g=c.getContext('2d');g.fillStyle='red';g.fillRect(0,0,64,32);return c.toDataURL().split(',')[1];
  });
  await button('image-picker').setInputFiles({name:'one.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});await images.nth(2).waitFor();
  await sheet.locator('.ink-layer').last().evaluate((svg,bytes)=>{
   const dt=new DataTransfer();dt.items.add(new File([Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))],'two.png',{type:'image/png'}));
   svg.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,clipboardData:dt,cancelable:true}));
  },png);await images.nth(3).waitFor();await saved();
  assert.equal((await item()).resources.length,3,'identical PNG payloads share one resource');
  await button('zoom').selectOption('fit');await button('page').selectOption({value:'1'});
  await button('back').click();await open();assert.equal(await button('page').inputValue(),'1');
  assert.equal(await button('zoom').inputValue(),'fit');
  await button('undo').click();assert.equal(await images.count(),3);await button('redo').click();
  await p.keyboard.press('Control+s');await saved();
  const before=await item();
  await button('back').click();await ms('new').waitFor();await p.reload();await p.locator('.global-bar [data-target=studio]').click();
  await open();assert.deepEqual(await item(),before);
  await button('edit-model').waitFor({state:'hidden'});
  await button('select').click();await button('page').selectOption('0');
  const bounds=await images.first().boundingBox();await p.mouse.dblclick(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
  await p.locator('[data-qw-action=visual-cancel]').click();await saved();assert.deepEqual(await item(),before);
  await button('ink-export').selectOption('pdf');
  await p.waitForFunction(()=>window.__printed?.includes('ink-layer'));
  assert.equal(await ink.frameLocator('#measure').locator('section').count(),2);
  assert.equal(await ink.frameLocator('#measure').locator('[data-ink-image] svg svg').count(),2);
  assert.equal(await ink.frameLocator('#measure').locator('image').count(),2);
  for(const kind of ['png','file']){
   const [file]=await Promise.all([p.waitForEvent('download'),button('ink-export').selectOption(kind)]);
   const bytes=await fs.readFile(await file.path());
   if(kind==='png')assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[3508,2480]);
   else assert.deepEqual(JSON.parse(bytes).blocks[0].items[0],before);
  }
  assert.equal(await p.evaluate(async()=>{
   const s=materialSession,doc=s.doc;
   const archive=await materialReadArchive(new Blob([await materialMakeArchive()]));
   if(bankStableJSON(archive.documents[0])!==bankStableJSON(doc))throw Error('Archive changed');
   let failed=0;
   for(const corrupt of [
    i=>i.resources.pop(),i=>i.resources[0].data+='x',i=>i.resources.at(-1).data='AAAA',
    i=>i.orientation='portrait',i=>i.model.pages[0].grid=true,i=>i.model.pages[0].strokes[0].points[0][1]=211
   ]){
    const copy=structuredClone(doc);corrupt(copy.blocks[0].items[0]);
    try{await materialStore('put',{id:doc.id,doc:copy,revision:s.revision});}catch{failed++;}
   }
   if((await materialStore('get',{id:doc.id})).revision!==s.revision)throw Error('Corrupt write accepted');
   return failed;
  }),6);
  await button('back').press('Enter');await ms('new').waitFor();
  const command=async(key,index=0)=>{
   const row=p.locator('.ms-catalog-row').nth(index);await row.locator('summary').click();await row.locator('[data-row-action='+key+']').click();
  };
  await command('duplicate');await p.locator('[data-material-id]').nth(1).waitFor();
  await command('delete');await p.locator('[data-material-id]').nth(1).waitFor({state:'detached'});
  await ms('new').click();await ms('newtype').selectOption('handwriting');await ms('create').click();await layer.waitFor();
  assert.equal(await layer.getAttribute('viewBox'),'0 0 210 297');
  await button('full').click();await p.waitForFunction(()=>!!document.fullscreenElement);
  await button('full').click();await p.waitForFunction(()=>!document.fullscreenElement);
  assert.deepEqual(errors,[]);
  console.log('PASS Studio Ink: landscape, portrait, pages, guides, history, file, paste, science, library isolation, reopen, exports, corruption, duplicate/delete, fullscreen');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
