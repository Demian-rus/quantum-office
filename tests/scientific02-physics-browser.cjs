/* Run against the assembled artifact, offline, using a fresh headless context. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const html=process.env.QO_TEST_HTML,out=process.env.QO_PHYSICS_OUT;
 if(!out)throw Error('Set QO_PHYSICS_OUT to an isolated validation folder');
 await fs.mkdir(out,{recursive:true});
 const {qwDiagramSVG}=await import('../src/core/work-content.js'),{qwScientificConstruction}=await import('../src/core/scientific-constructions.js'),{QW_PHYSICS_PRESETS}=await import('../src/core/scientific-physics.js');
 const browser=await chromium.launch({executablePath:process.env.QO_BROWSER||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
 const issues=[],assertions=[];
 try{
  const c=await browser.newContext({viewport:{width:1600,height:1000},colorScheme:'light',offline:true,acceptDownloads:true});
  const p=await c.newPage();await p.setContent('<style>*{box-sizing:border-box}body{display:grid;grid-template-columns:repeat(3,520px);gap:10px;background:#d7e0e4;margin:8px}article svg{width:520px;display:block}</style>'+Object.keys(QW_PHYSICS_PRESETS).map(k=>'<article data-card="'+k+'">'+qwDiagramSVG(qwScientificConstruction(k))+'</article>').join(''));
  await p.screenshot({path:path.join(out,'physics-contact.png'),fullPage:true});
  if(!html){console.log('Native vector contact sheet only.');return;}
  p.setDefaultTimeout(7500);p.on('pageerror',err=>issues.push(String(err)));p.on('dialog',d=>d.accept());await p.goto(pathToFileURL(path.resolve(html)).href);
  await p.locator('.global-bar [data-target="studio"]').click();
  const ms=k=>p.locator('[data-ms="'+k+'"]'),fig=()=>ms('body').locator('.ms-diagram-object figure'),props=ms('object-properties');
  const dialog=p.locator('dialog').filter({has:p.locator('#qw-visual-stage')});
  for(const k of Object.keys(QW_PHYSICS_PRESETS)){
   const content=await fs.readFile(path.join('demos','scientific02','physics',k+'.qmaterial'),'utf8'),doc=JSON.parse(content);
   await p.locator('#material-file').setInputFiles({name:k+'.qmaterial',mimeType:'application/json',buffer:Buffer.from(content)});
   await p.waitForFunction(t=>materialSession.doc?.title===t,doc.title);
   assert.deepEqual(await p.evaluate(()=>materialSession.doc.blocks[0].items.find(o=>o.kind==='diagram').model),doc.blocks[0].items[1].model);
   await fig().click();await props.locator('select').selectOption('png');const dl=p.waitForEvent('download');await props.locator('[data-science=export]').click();await (await dl).saveAs(path.join(out,k+'.png'));
   const buf=await fs.readFile(path.join(out,k+'.png'));assert.equal(buf.readUInt32BE(16),1040);assert.ok(buf.length>3000);
   assertions.push(k+': exact native import and actual PNG '+buf.length+' bytes');
   if(k==='opticalBoundary'){
    await props.locator('[data-science=edit]').click();
    const details=dialog.locator('[data-science-panel]');if(!await details.evaluate(el=>el.open))await details.locator('summary').click();
    assert.equal(await dialog.locator('#qw-science-kind').inputValue(),k);assert.equal(await dialog.locator('#qw-science-number').inputValue(),'30');
    await dialog.locator('#qw-science-number').fill('50');await dialog.locator('#qw-science-apply').click();await dialog.locator('[data-qw-action=visual-apply]').click();
    const model=await p.evaluate(()=>materialSession.doc.blocks[0].items.find(o=>o.kind==='diagram').model);
    assert.deepEqual(model,qwScientificConstruction(k,50));assert.ok(!model.some(o=>o.id.endsWith('-transmitted')));
    const ev=p.waitForEvent('download');await ms('export').click();const edited=JSON.parse(await fs.readFile(await(await ev).path(),'utf8'));
    edited.title+=' · повторное открытие';await p.locator('#material-file').setInputFiles({name:'edited.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(edited))});
    await p.waitForFunction(t=>materialSession.doc?.title===t,edited.title);await fig().click();await props.locator('[data-science=edit]').click();
    const d2=dialog.locator('[data-science-panel]');if(!await d2.evaluate(el=>el.open))await d2.locator('summary').click();
    assert.equal(await dialog.locator('#qw-science-kind').inputValue(),k);assert.equal(await dialog.locator('#qw-science-number').inputValue(),'50');
    await dialog.locator('[data-qw-action=visual-cancel]').click();assertions.push('Real editor changed angle 30→50°, removed transmitted ray, exported QMATERIAL and restored 50° after import');
   }
  }
  assert.deepEqual(issues,[]);await fs.writeFile(path.join(out,'physics-browser.json'),JSON.stringify({html,assertions,issues},null,2));console.log(assertions.join('\n'));
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
