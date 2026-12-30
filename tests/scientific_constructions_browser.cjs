/* Run against built HTML, with an isolated, offline browser context. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
(async()=>{
 const html=path.resolve(process.env.QO_TEST_HTML||'Quantum-Office.html'),out=path.resolve(process.env.QO_GEOMETRY_OUT||'../../VALIDATION/SCIENTIFIC-WORKSPACE-01/geometry');
 await fs.mkdir(out,{recursive:true});
 const browser=await chromium.launch(process.env.QO_BROWSER?{executablePath:process.env.QO_BROWSER}:{});const errors=[],checks=[];
 try{
  const c=await browser.newContext({viewport:{width:1600,height:1000},colorScheme:'light',offline:true,acceptDownloads:true});
  const p=await c.newPage();p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.accept());
  await p.goto(pathToFileURL(html).href);await p.locator('.global-bar [data-target=studio]').click();
  const open=async x=>{
   const title=JSON.parse(x).title;await p.locator('#material-file').setInputFiles({name:'sample.qmaterial',mimeType:'application/json',buffer:Buffer.from(x)});
   await p.waitForFunction(t=>materialSession.doc?.title===t,title);};
  const ms=k=>p.locator('[data-ms="'+k+'"]'),fig=()=>ms('body').locator('.ms-diagram-object figure'),props=ms('object-properties');
  const dialog=p.locator('dialog').filter({has:p.locator('#qw-visual-stage')});
  for(const name of ['01-geometry','02-mechanics','03-optics','04-electric']){
   const content=await fs.readFile(path.join('demos/scientific01/geometry',name+'.qmaterial'),'utf8'),doc=JSON.parse(content);await open(content);
   await fig().waitFor();await fig().click();await props.locator('select').selectOption('png');
   const dl=p.waitForEvent('download');await props.locator('[data-science=export]').click();await(await dl).saveAs(path.join(out,name+'.png'));
   const buf=await fs.readFile(path.join(out,name+'.png'));assert.equal(buf.readUInt32BE(16),1040);assert.ok(buf.length>3000);
   const html=await p.evaluate(async doc=>{const f=document.createElement('iframe');const loaded=new Promise(r=>f.onload=r);f.srcdoc=materialPrintHTML(materialValidate(doc),false);document.body.append(f);try{await loaded;await materialPreparePrintDocument(f.contentDocument);return '<!doctype html>'+f.contentDocument.documentElement.outerHTML}finally{f.remove()}},doc);
   const q=await c.newPage();await q.setContent(html);await q.evaluate(()=>document.fonts.ready);assert.ok(await q.locator('svg').count()>0);await q.pdf({path:path.join(out,name+'.pdf'),format:'A4',printBackground:true,preferCSSPageSize:true});await q.close();
   checks.push(name+': native import, offline PNG and A4 PDF via Studio publication layout');
  }
  await fig().click();await props.locator('[data-science=edit]').click();
  await dialog.locator('[data-science-panel] summary').click();await dialog.locator('#qw-science-kind').selectOption('lens');
  await dialog.locator('#qw-science-number').fill('2');await dialog.locator('#qw-science-apply').click();
  if(!await dialog.locator('.qw-objects-section').evaluate(el=>el.open))await dialog.locator('.qw-objects-section summary').click();await dialog.locator('[data-object-select="9"]').click();
  const tag=dialog.locator('#qw-object-label');await tag.fill('A-test');await tag.dispatchEvent('change');
  await dialog.locator('[data-qw-action=visual-apply]').click();
  let model=await p.evaluate(()=>materialSession.doc.blocks[0].items.find(o=>o.kind==='diagram').model);
  assert.equal(model.find(o=>o.id==='sci-object-label').label,'A-test');assert.equal(model.find(o=>o.id==='sci-object').x,122);
  const event=p.waitForEvent('download');await ms('export').click();const edited=await (await event).path();const round=await fs.readFile(edited,'utf8');
  assert.deepEqual(JSON.parse(round).blocks[0].items[1].model,model);
  const before=JSON.parse(round);before.title+=' · повторное открытие';await open(JSON.stringify(before));
  assert.deepEqual(await p.evaluate(()=>materialSession.doc.blocks[0].items[1].model),model);
  checks.push('Diagram UI: set 2F, edit label, export QMATERIAL, reopen; exact geometry and label round trip');
  // Exercise the same construction via an actual handwritten Studio material.
  const blank=await p.evaluate(()=>{const d=materialNew('handwriting');d.title='Тест учебного чертежа';return JSON.stringify(d)});await open(blank);
  const ink=p.frameLocator('iframe.ms-ink-frame');await ink.locator('#ink-insert').selectOption('geometry');
  await dialog.locator('[data-science-panel] summary').click();await dialog.locator('#qw-science-kind').selectOption('thales');
  await dialog.locator('#qw-science-number').fill('52');await dialog.locator('#qw-science-apply').click();
  await dialog.locator('[data-qw-action=visual-apply]').click();await ink.locator('#edit-model').waitFor();
  await ink.locator('#edit-model').click();assert.equal(await dialog.locator('[data-object-select]').count(),12);
  if(!await dialog.locator('.qw-objects-section').evaluate(el=>el.open))await dialog.locator('.qw-objects-section summary').click();await dialog.locator('[data-object-select="11"]').click();await dialog.locator('#qw-object-label').fill('52° ✓');
  await dialog.locator('#qw-object-label').dispatchEvent('change');await dialog.locator('[data-qw-action=visual-apply]').click();
  await p.waitForFunction(()=>JSON.stringify(materialSession.doc.blocks[0].items[0].resources).includes('52° ✓'));checks.push('Studio Ink: insert at 52°, reopen vector, edit native label; model and resource replaced');
  assert.deepEqual(errors,[]);await fs.writeFile(path.join(out,'browser.json'),JSON.stringify({html,checks,errors},null,2));console.log(checks.join('\n'));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
