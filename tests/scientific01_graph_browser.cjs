/* Run against built HTML, with fresh offline browser context. Example:
   node tests/scientific01_graph_browser.cjs <html> <evidence-directory> */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const root=path.resolve(__dirname,'..'),file=path.resolve(process.argv[2]||path.join(root,'Quantum-Office.html')),out=path.resolve(process.argv[3]||path.join(os.tmpdir(),'QX-science01-graph'));
 fs.mkdirSync(out,{recursive:true});const fixture=path.join(root,'demos/scientific01/graph/Function-study.qmaterial'),doc=JSON.parse(fs.readFileSync(fixture,'utf8'));
 const launch={headless:true};if(process.env.QO_TEST_CHROMIUM)launch.executablePath=process.env.QO_TEST_CHROMIUM;
 const browser=await chromium.launch(launch);try{
 const ctx=await browser.newContext({viewport:{width:1440,height:920},offline:true,acceptDownloads:true}),p=await ctx.newPage(),errors=[];
 p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(String(e.message)));p.on('dialog',d=>d.accept());
 await p.goto(pathToFileURL(file).href);await p.locator('.global-bar [data-target=studio]').click();await p.locator('[data-ms=list]').waitFor();
 await p.locator('#material-file').setInputFiles(fixture);await p.waitForFunction(title=>materialSession.doc?.title===title,doc.title);
 const f=p.locator('.ms-scientific figure,figure.ms-scientific').first();await f.waitFor();assert.equal(await f.locator('[data-qg-function]').count(),2);
 const model=()=>p.evaluate(()=>structuredClone(materialSession.doc.blocks[0].items.find(o=>o.kind==='graph').model));
 const original=await model(),pngWait=p.waitForEvent('download');await p.evaluate(()=>materialScienceExport(materialSession.doc.blocks[0].items.find(o=>o.kind==='graph'),'png'));
 const png=path.join(out,'Function-study.png');await(await pngWait).saveAs(png);
 assert.deepEqual([...fs.readFileSync(png).subarray(0,8)],[137,80,78,71,13,10,26,10]);
 const print=await ctx.newPage(),html=await p.evaluate(()=>materialPrintHTML(materialSession.doc,false));await print.setContent(html);await print.evaluate(()=>document.fonts.ready);
 assert.equal(await print.locator('[data-qg-function]').count(),2);await print.pdf({path:path.join(out,'Function-study.pdf'),format:'A4',printBackground:true,preferCSSPageSize:true});await print.close();
 const open=async()=>{await f.dblclick();await p.locator('[data-qg-panel]').waitFor();await p.locator('[data-qg-panel] summary').click();};
 const apply=()=>p.locator('[data-qw-action=visual-apply]').click(),cancel=()=>p.locator('[data-qw-action=visual-cancel]').click(),txt=p.locator('[data-qg-input]');
 await open();assert.match(await txt.inputValue(),/1\/x/);await txt.fill('sqrt(');await apply();assert.match(await p.locator('[data-qg-info]').innerText(),/Строка 1/);await cancel();assert.deepEqual(await model(),original);
 await open();await txt.fill('x^2-1; -2; 2\nx');await p.locator('[data-qg-x]').fill('2');await p.locator('[data-qg-build]').click();assert.match(await p.locator('[data-qg-info]').innerText(),/f1\(2\) ≈ 3/);
 await p.locator('#qw-visual-undo').click();assert.match(await txt.inputValue(),/1\/x/);await p.locator('#qw-visual-redo').click();assert.match(await txt.inputValue(),/x\^2-1/);
 await p.locator('[data-qg-panel]').screenshot({path:path.join(out,'editor-controls.png')});await p.locator('#qw-visual-stage').screenshot({path:path.join(out,'edited-graph.png')});
 await apply();await p.evaluate(()=>materialFlush());const updated=await model();assert.equal(updated.study.functions[0].to,2);
 // Canonical resource round-trip, not just a bitmap that looks like the input.
 const ink=await p.evaluate(async g=>{const entry=await inkStageVector('graph',g);await inkVerifyResource(entry);
 const pl=JSON.parse(entry.data);return {model:pl.model,sha:entry.ref.sha256,witness:pl.witness};},updated);assert.deepEqual(ink.model,updated);assert.match(ink.sha,/^[0-9a-f]{64}$/i);
 await p.reload();await p.locator('.global-bar [data-target=studio]').click();if(!await p.locator('[data-ms=list]').count())await p.locator('[data-ms=to-catalog]').click();await p.locator('[data-ms=list]').waitFor();
 await p.locator('[data-material-id="'+doc.id+'"]').click();await f.waitFor();assert.deepEqual(await model(),updated);await open();assert.equal(await p.locator('[data-qg-x]').inputValue(),'2');await cancel();
 assert.deepEqual(errors,[]);const report={html:path.basename(file),sha:require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:await browser.version(),offline:true,passed:['QMATERIAL import into Studio','two valid functions','Studio native PNG','printed PDF, two vector functions','invalid edit prevented; cancel unchanged','function and domain editing','Undo / Redo','save and cold page reload','re-edit saved source','Ink canonical vector stage + resource validation'],errors};fs.writeFileSync(path.join(out,'graph-report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));}
 finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
