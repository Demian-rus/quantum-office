/* Real headless Edge: native material import, pointer edit, export, fresh-profile reload. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const html=path.resolve(process.env.QO_TEST_HTML),out=path.resolve(process.env.QO_GEOMETRY_OUT);await fs.mkdir(out,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.QO_BROWSER,headless:true}),errors=[];
 const start=async()=>{const ctx=await browser.newContext({offline:true,viewport:{width:1440,height:940},acceptDownloads:true});const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.accept());p.setDefaultTimeout(7500);await p.goto(pathToFileURL(html).href);await p.locator('.global-bar [data-target=studio]').click();return {ctx,p};};
 const load=async(p,m)=>{await p.locator('#material-file').setInputFiles({name:'inscribed.qmaterial',mimeType:'application/json',buffer:Buffer.from(m)});await p.waitForFunction(t=>materialSession.doc?.title===t,JSON.parse(m).title);};
 const model=p=>p.evaluate(()=>structuredClone(materialSession.doc.blocks[0].items.find(o=>o.kind==='diagram').model)),fig=p=>p.locator('[data-ms="body"] .ms-diagram-object figure'),props=p=>p.locator('[data-ms="object-properties"]'),dialog=p=>p.locator('dialog').filter({has:p.locator('#qw-visual-stage')});
 try{const source=await fs.readFile('demos/scientific03/geometry/01-inscribed-triangle.qmaterial','utf8');let {ctx,p}=await start();await load(p,source);
  await fig(p).click();await props(p).locator('[data-science=edit]').click();const d=dialog(p);await d.waitFor();const before=await model(p),oi=id=>before.findIndex(o=>o.id===id),first=before[oi('B')];
  const canvas=d.locator('#qw-visual-stage svg').first(),at=async point=>canvas.evaluate((s,q)=>{const a=new DOMPoint(q.x,q.y).matrixTransform(s.getScreenCTM());return {x:a.x,y:a.y};},point);
  const a=await at(first),b=await at({x:first.x+35,y:first.y+30});await p.mouse.move(a.x,a.y);await p.mouse.down();await p.mouse.move(b.x,b.y,{steps:10});await p.mouse.up();
  await d.locator('#qw-visual-undo').click();await d.locator('#qw-visual-redo').click();await d.locator('[data-qw-action=visual-apply]').click();
  const after=await model(p);const B=after[oi('B')],O=after[oi('O')],circle=after[oi('circ')],tri=after[oi('tri')];assert.ok(Math.abs(B.construction.t-first.construction.t)>.05,'drag changed t');assert.ok(Math.abs(Math.hypot(B.x-O.x,B.y-O.y)-circle.construction.radius)<1e-8);assert.ok(Math.hypot(tri.vertices[1].x-B.x,tri.vertices[1].y-B.y)<1e-8);
  const dl=p.waitForEvent('download');await p.locator('[data-ms="export"]').click();const exported=await fs.readFile(await(await dl).path(),'utf8');assert.equal(JSON.parse(exported).blocks[0].items[1].model[oi('B')].construction.t,B.construction.t);
  await ctx.close();({ctx,p}=await start());await load(p,exported);assert.deepEqual(await model(p),after);await fig(p).click();await props(p).locator('select').selectOption('png');const png=p.waitForEvent('download');await props(p).locator('[data-science=export]').click();await (await png).saveAs(path.join(out,'inscribed-pointer-cold.png'));
  const bytes=await fs.readFile(path.join(out,'inscribed-pointer-cold.png'));assert.equal(bytes.readUInt32BE(16),1040);
  const printable=await p.evaluate(async()=>{const f=document.createElement('iframe'),ready=new Promise(done=>f.onload=done);f.srcdoc=materialPrintHTML(materialValidate(materialSession.doc),false);document.body.append(f);try{await ready;await materialPreparePrintDocument(f.contentDocument);return '<!doctype html>'+f.contentDocument.documentElement.outerHTML;}finally{f.remove();}});
  const q=await ctx.newPage();await q.setContent(printable);await q.pdf({path:path.join(out,'inscribed-pointer-cold.pdf'),format:'A4',printBackground:true,preferCSSPageSize:true});await q.close();assert.deepEqual(errors,[]);
  const report={html,originalT:first.construction.t,movedT:B.construction.t,radius:circle.construction.radius,vertex:B.id,changedByRealPointer:true,undoRedo:true,coldImport:true,png:[bytes.readUInt32BE(16),bytes.readUInt32BE(20)],pdfBytes:(await fs.stat(path.join(out,'inscribed-pointer-cold.pdf'))).size,pageErrors:errors};await fs.writeFile(path.join(out,'geometry-proof.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
