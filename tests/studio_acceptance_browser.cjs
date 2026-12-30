const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
(async()=>{
 const fixtures=path.resolve('evidence/studio-01'),out=path.resolve(process.env.QO_STUDIO_EVIDENCE||'evidence/studio-checks');
 await fs.mkdir(out,{recursive:true});
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'qo-material-transfer-'));
 const browser=await chromium.launch(),errors=[];
 const ctx=await browser.newContext({offline:true,viewport:{width:1600,height:900},colorScheme:'light',permissions:['clipboard-read','clipboard-write']});
 await ctx.addInitScript(()=>{window.print=()=>{window.__printInvoked=true;};});
 const p=await ctx.newPage();p.setDefaultTimeout(6000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
 const ms=k=>p.locator('[data-ms="'+k+'"]'),doc=()=>p.evaluate(()=>structuredClone(materialSession.doc));
 const open=async d=>{await p.locator('[data-material-id="'+d.id+'"]').click();await p.waitForFunction(id=>materialSession.doc?.id===id&&!materialSession.busy,d.id);};
 const capture=async name=>{await p.locator('#toast.active').waitFor({state:'hidden'});await p.screenshot({path:path.join(out,name+'.png')});};
 const download=async(control,name)=>{const event=p.waitForEvent('download');await control.click();const file=path.join(out,name);await(await event).saveAs(file);return file;};
 try{
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  await p.locator('.global-bar [data-target=work]').click();
  await p.locator('#qw-file').setInputFiles(path.resolve('evidence/editor-02-1/exam.qwork'));
  await p.waitForFunction(()=>qwDoc.tasks.length>0);
  const initial=await p.evaluate(()=>JSON.stringify(qwDoc));
  await p.locator('.global-bar [data-target=studio]').click();await ms('new').waitFor();
  const library={};
  for(const key of ['mini','lecture','script','publication']){
   const file=path.join(temp,key+'.qmaterial');await fs.copyFile(path.join(fixtures,key+'.qmaterial'),file);const d=JSON.parse(await fs.readFile(file,'utf8'));library[key]=d;
   await p.locator('#material-file').setInputFiles(file);await p.waitForFunction(id=>materialSession.doc?.id===id&&!materialSession.busy,d.id);
   assert.deepEqual(await doc(),d);
  }
  const before=await doc();const fragment=p.locator('[data-ms-text]').first();
  await fragment.fill('Изменение для отмены');await ms('undo').click();assert.deepEqual((await doc()).blocks,before.blocks);
  await ms('redo').click();assert.equal((await doc()).blocks[0].items[0].source,'Изменение для отмены');await ms('undo').click();
  await p.evaluate(()=>materialFlush());
  await p.reload();await p.locator('.global-bar [data-target=studio]').click();await ms('new').waitFor();
  for(const d of Object.values(library)){await open(d);assert.deepEqual((await doc()).blocks,d.blocks);}
  await open(library.publication);assert.equal(await p.locator('[data-ms=body] img').count(),2);
  await p.waitForFunction(()=>[...document.querySelectorAll('[data-ms=body] img')].every(i=>i.complete&&i.naturalWidth));
  await ms('right').click();await ms('show-notes').uncheck();assert.equal(await p.locator('.ms-note-object').count(),0);
  await ms('show-notes').check();await ms('right').click();await capture('post');
  await p.locator('.ms-export summary').click();const md=await download(ms('md'),'publication.md');const markdown=await fs.readFile(md,'utf8');
  assert.match(markdown,/^# /);assert.match(markdown,/> При сложении/);assert.match(markdown,/\\frac/);assert.doesNotMatch(markdown,/При записи отдельно|data:image/);
  await ms('copy').click();assert.match(await p.evaluate(()=>navigator.clipboard.readText()),/знаменател/);
  await open(library.script);await capture('script');await p.locator('.ms-export summary').click();
  const txt=await download(ms('txt'),'script.txt');const text=await fs.readFile(txt,'utf8');assert.match(text,/00:00/);assert.doesNotMatch(text,/паузу/);
  await ms('export-mode').selectOption('full');await ms('voice').click();const voiced=await p.evaluate(()=>navigator.clipboard.readText());
  assert.match(voiced,/Две половины/);assert.doesNotMatch(voiced,/00:00|паузу/);
  await ms('copy').click();assert.match(await p.evaluate(()=>navigator.clipboard.readText()),/паузу/);
  await ms('read').click();await ms('next').click();await ms('zoom').selectOption('150');await capture('reading');await ms('back').click();
  await open(library.lecture);await p.setViewportSize({width:1920,height:1080});await capture('lecture');
  await p.locator('.ms-graph-object figure').click();await ms('object-properties').locator('[data-science=edit]').click();await capture('science');await p.locator('[data-qw-action=visual-cancel]').click();
  await p.locator('.ms-export summary').click();await ms('print').click();
  const frame=p.frames().find(f=>f.parentFrame()===p.mainFrame());await frame.waitForFunction(()=>window.__printInvoked===true);
  assert.equal(await frame.locator('svg').count(),2);assert.ok(await frame.locator('math').count()>=3);
  const print=await ctx.newPage();await print.setContent(await frame.content());await print.evaluate(()=>document.fonts.ready);
  await print.pdf({path:path.join(out,'lecture.pdf'),preferCSSPageSize:true,printBackground:true});await print.close();
  await open(library.mini);await ms('right').click();const available=()=>ms('body').evaluate(el=>el.parentElement.clientWidth);
  const narrow=await available();await ms('left').click();await ms('right').click();assert.ok(await available()>narrow+150);
  const view=p.locator('.ms-view summary'),beforeView=await doc(),wide=await ms('body').boundingBox();
  await view.click();await ms('page-width').selectOption('compact');assert.ok((await ms('body').boundingBox()).width<wide.width-100);
  await ms('editor-zoom').selectOption('125');await ms('page-width').selectOption('wide');await ms('editor-zoom').selectOption('100');
  await view.click();assert.deepEqual(await doc(),beforeView);
  const toolbar=p.locator('.ms-tools'),position=await toolbar.boundingBox();
  await p.locator('.ms-scroll').evaluate(el=>el.scrollTop=el.scrollHeight);
  assert.deepEqual(await toolbar.boundingBox(),position);
  await p.setViewportSize({width:950,height:760});await ms('title').fill('Как вывести формулу скорости и установить условия её применимости — подробное объяснение для обсуждения на занятии '.repeat(2).trim());
  assert.ok(await ms('title').evaluate(el=>el.scrollHeight<=el.clientHeight+2&&el.scrollWidth<=el.clientWidth+1));
  for(const width of [950,640]){await p.setViewportSize({width,height:760});assert.ok(await ms('body').evaluate(el=>el.scrollWidth<=el.clientWidth+1));}
  const editable=p.locator('[data-ms-text]').first();await editable.focus();await editable.press('Control+End');
  await ms('size').fill('15,5');await ms('size').press('Tab');await p.keyboard.type('xyz');
  const typed=await editable.locator('[data-qw-text-style]').filter({hasText:'xyz'}).count();
  assert.ok(typed>=1);assert.ok(!(await doc()).blocks[0].items[0].style);
  await p.evaluate(()=>materialFlush());assert.equal(await p.evaluate(()=>JSON.stringify(qwDoc)),initial);
  assert.deepEqual(errors,[]);
  console.log('PASS transferred 4 exact documents; text/Markdown/clipboard/narration/privacy; real A4 PDF, isolated science workspace, 1920/1600/950/640 layout');
 }finally{await browser.close();await fs.rm(temp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
