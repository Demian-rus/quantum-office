// Run npm run build and node scripts/studio-07b-demo.mjs first.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch();
 try{
  const ctx=await b.newContext({offline:true,viewport:{width:1600,height:1000}});
  await ctx.addInitScript(()=>{window.print=()=>{}});
  const p=await ctx.newPage(),errors=[];
  p.setDefaultTimeout(10000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto(pathToFileURL(path.resolve('dist/Quantum-Office-STUDIO-07B.html')).href);
  const ink=p.frameLocator('.ms-ink-frame'),sheet=ink.frameLocator('#publication');
  const out=process.env.QO_PROOF||'evidence/studio07b';fs.mkdirSync(out,{recursive:true});
  for(const [name,title] of [['Mechanics','Силы и движение'],['Geometry','Теорема Пифагора'],['Circuit','Закон Ома']]){
   const open=async()=>{await p.locator('[data-material-id]').filter({hasText:title}).click();await sheet.locator('.ink-layer').first().waitFor()};
   await open();const read=()=>p.evaluate(()=>structuredClone(materialSession.doc.blocks[0].items[0]));
   const item=await read();assert.equal(await sheet.locator('[data-stroke]').count(),item.model.pages[0].strokes.length);
   await ink.locator('#paper-guide').selectOption('grid');await ink.locator('#undo').click();
   await p.waitForFunction(()=>!materialSession.pending&&!materialSession.dirty);
   await ink.locator('#back').click();await open();assert.deepEqual(await read(),item);
   await p.screenshot({path:path.join(out,name+'-workspace.png')});
   await ink.locator('#ink-export').selectOption('pdf');
   await ink.frameLocator('#measure').locator('svg.ink-layer').first().waitFor({state:'attached'});
   const pr=await ink.locator('#measure').evaluate(el=>el.contentDocument.documentElement.outerHTML);
   const pdf=await ctx.newPage();await pdf.setContent(pr);
   await pdf.pdf({path:path.join(out,name+'.pdf'),preferCSSPageSize:true,printBackground:true});await pdf.close();
   const [dl]=await Promise.all([p.waitForEvent('download'),ink.locator('#ink-export').selectOption('png')]);
   const file=path.join(out,name+'.png');await dl.saveAs(file);
   const bytes=fs.readFileSync(file);
   assert.equal(bytes.readUInt32BE(16),3508);assert.equal(bytes.readUInt32BE(20),2480);
   await ink.locator('#back').click();
  }
  const archive=await p.evaluate(async()=>{
   const raw=await materialMakeArchive(),a=await materialReadArchive(new Blob([raw]));
   if(a.documents.length!==3)throw Error('Missing document');
   return raw;
  });
  fs.writeFileSync(path.join(out,'Quantum-Ink-07B.qmcatalog'),archive);
  assert.deepEqual(errors,[]);console.log('PASS three editable materials, reopened pages, catalog, print and 300 dpi PNG');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
