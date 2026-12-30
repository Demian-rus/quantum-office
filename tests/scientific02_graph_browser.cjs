/* node tests/scientific02_graph_browser.cjs <HTML> <workspace evidence dir> */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto'),{chromium}=require('playwright');
(async()=>{
 const file=path.resolve(process.argv[2]),dir=path.resolve(process.argv[3]),samples=path.join(__dirname,'../demos/scientific02/graph');fs.mkdirSync(dir,{recursive:true});
 const b=await chromium.launch({headless:true,...(process.env.QO_TEST_CHROMIUM?{executablePath:process.env.QO_TEST_CHROMIUM}:{})});try{
 const ctx=await b.newContext({offline:true,viewport:{width:1500,height:960},acceptDownloads:true}),p=await ctx.newPage(),errors=[],passes=[];
 p.on('pageerror',e=>errors.push(String(e.message)));p.on('dialog',d=>d.accept());p.setDefaultTimeout(7500);
 await p.goto(pathToFileURL(file).href);await p.locator('.global-bar [data-target=studio]').click();await p.locator('[data-ms=list]').waitFor();
 const model=()=>p.evaluate(()=>structuredClone(materialSession.doc.blocks[0].items.find(o=>o.kind==='graph').model));
 for(const name of ['01-family','02-step','03-ellipse']){
  const fname=path.join(samples,name+'.qmaterial'),m=JSON.parse(fs.readFileSync(fname,'utf8'));await p.locator('#material-file').setInputFiles(fname);await p.waitForFunction(t=>materialSession.doc?.title===t,m.title);
  const old=await model();assert.equal(old.study.pro.a,m.blocks[0].items[1].model.study.pro.a);const fig=p.locator('figure.ms-scientific,.ms-scientific figure').first();await fig.waitFor();
  const rendered=fig.locator('[data-qg-study=pro]');await rendered.waitFor();assert.equal(await rendered.locator('[data-qg-function]').count(),old.study.functions.length);
  const down=p.waitForEvent('download');await p.evaluate(()=>materialScienceExport(materialSession.doc.blocks[0].items.find(o=>o.kind==='graph'),'png'));const png=path.join(dir,name+'.png');await(await down).saveAs(png);const bytes=fs.readFileSync(png);assert.equal(bytes.subarray(1,4).toString(),'PNG');assert.ok(bytes.readUInt32BE(16)>=1000);
  const print=await ctx.newPage();await print.setContent(await p.evaluate(()=>materialPrintHTML(materialSession.doc,false)));await print.evaluate(()=>document.fonts.ready);assert.equal(await print.locator('[data-qg-study=pro]').count(),1);await print.pdf({path:path.join(dir,name+'.pdf'),format:'A4',printBackground:true,preferCSSPageSize:true});await print.close();
  passes.push(name+': imported, rendered, PNG + PDF');
 }
 await p.evaluate(async()=>{await qwBankRepository.open();const t=qwTask('short');t.prompt='Проверка графика с параметром.';await qwBankRepository.createTask({id:'sci02graphqa',task:t,subject:'mathematics'});await qwOpenInk({id:'sci02graphqa'});});
 const shell=p.frameLocator('.qw-ink-dialog iframe'),sheet=shell.frameLocator('#publication'),images=sheet.locator('[data-ink-image]');
 await shell.locator('#ink-bank-science').click();await shell.locator('[data-science=graph]').click();const pnl=p.locator('[data-qg-panel]');await pnl.locator('> summary').click();await pnl.locator('[data-qg-preset=family]').click();
 const stage=p.locator('#qw-visual-stage [data-qg-study=pro]'),curve=stage.locator('[data-qg-function="0"]');const before=await curve.getAttribute('d');
 await pnl.locator('[data-qg-slider]').focus();await pnl.locator('[data-qg-slider]').press('End');assert.equal(await pnl.locator('[data-qg-a]').inputValue(),'3');assert.notEqual(await curve.getAttribute('d'),before);
 await p.locator('#qw-visual-undo').click();assert.equal(await pnl.locator('[data-qg-a]').inputValue(),'1');assert.equal(await curve.getAttribute('d'),before);await p.locator('#qw-visual-redo').click();assert.equal(await pnl.locator('[data-qg-a]').inputValue(),'3');
 await p.locator('#qw-visual-stage').screenshot({path:path.join(dir,'bank-slider-committed.png')});await p.locator('[data-qw-action=visual-apply]').click();await images.first().waitFor();await shell.locator('#ink-bank-edit-science').click();await pnl.locator('> summary').click();assert.equal(await pnl.locator('[data-qg-a]').inputValue(),'3');
 await pnl.locator('[data-qg-input]').fill('x < a ? -1 : 1');await pnl.locator('[data-qg-x]').fill('3');await pnl.locator('[data-qg-build]').click();await p.waitForFunction(()=>document.querySelectorAll('#qw-visual-stage [data-qg-mark=endpoint]').length>=1);assert.match(await pnl.locator('[data-qg-info]').innerText(),/f1\(3\) ≈ 1/);
 await p.locator('[data-qw-action=visual-apply]').click();await shell.locator('#save').click();await shell.getByText('Сохранена редакция 1',{exact:true}).waitFor();const get=()=>p.evaluate(async()=>{const r=await qwBankRepository.readInk('sci02graphqa');const o=r.ink.ink.pages[0].strokes.filter(o=>o.tool==='image');const v=r.resources.find(e=>e.ref.key===o[0].resource.key);return {id:o[0].id,n:o.length,model:JSON.parse(v.data).model};});
 const saved=await get();assert.equal(saved.n,1);assert.equal(saved.model.study.functions[0].expr,'x < a ? -1 : 1');assert.equal(saved.model.study.pro.a,3);
 await shell.locator('#back').click();await p.locator('.qw-ink-dialog').waitFor({state:'detached'});await p.reload();await p.evaluate(()=>qwOpenInk({id:'sci02graphqa'}));await images.first().waitFor();assert.deepEqual(await get(),saved);await shell.locator('#select').click();await images.first().click({force:true});await shell.locator('#ink-bank-edit-science').click();await pnl.locator('> summary').click();assert.equal(await pnl.locator('[data-qg-input]').inputValue(),'x < a ? -1 : 1');
 await pnl.locator('[data-qg-input]').fill('cos(t) | sin(t)');await p.locator('[data-qw-action=visual-apply]').click();assert.match(await pnl.locator('[data-qg-info]').innerText(),/Строка 1/);await p.locator('[data-qw-action=visual-cancel]').click();assert.deepEqual(await get(),saved);
 passes.push('Bank Ink: new graph; slider via keyboard; Undo / Redo; selected graph edited; piecewise branch; save; exact model after reload; correction of invalid parametric draft prevented');assert.deepEqual(errors,[]);
 const report={sha:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:await b.version(),passes,errors};fs.writeFileSync(path.join(dir,'graph02-evidence.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
