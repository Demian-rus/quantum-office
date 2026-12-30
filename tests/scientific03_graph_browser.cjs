/* node tests/scientific03_graph_browser.cjs <HTML> <evidence directory>. Synthetic isolated offline profile. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto'),{chromium}=require('playwright');
(async()=>{
 const file=path.resolve(process.argv[2]),dir=path.resolve(process.argv[3]),samples=path.join(__dirname,'../demos/scientific03/graph');fs.mkdirSync(dir,{recursive:true});
 const b=await chromium.launch({headless:true,...(process.env.QO_TEST_CHROMIUM?{executablePath:process.env.QO_TEST_CHROMIUM}:{})});
 try{
 const ctx=await b.newContext({offline:true,viewport:{width:Number(process.env.QO_GRAPH_WIDTH)||1500,height:Number(process.env.QO_GRAPH_HEIGHT)||960},acceptDownloads:true}),p=await ctx.newPage(),errors=[],passes=[];
 p.on('pageerror',e=>errors.push(String(e.message)));p.on('dialog',d=>d.accept());p.setDefaultTimeout(7500);await p.goto(pathToFileURL(file).href);
 await p.locator('.global-bar [data-target=studio]').click();await p.locator('[data-ms=list]').waitFor();
 for(const fname of fs.readdirSync(samples).filter(f=>f.endsWith('.qmaterial'))){
  const f=path.join(samples,fname),m=JSON.parse(fs.readFileSync(f,'utf8'));await p.locator('#material-file').setInputFiles(f);
  await p.waitForFunction(t=>materialSession.doc?.title===t,m.title);
  const old=await p.evaluate(()=>structuredClone(materialSession.doc.blocks[0].items.find(o=>o.kind==='graph').model));
  const spec=m.blocks[0].items.find(o=>o.kind==='graph').model;assert.deepEqual(old.study, spec.study);
  const fig=p.locator('figure.ms-scientific,.ms-scientific figure').first(),study=fig.locator('[data-qg-study=pro]');await study.waitFor();assert.equal(await study.locator('[data-qg-function]').count(),old.study.functions.length);
  const png=path.join(dir,fname.replace('.qmaterial','.png')),down=p.waitForEvent('download');await p.evaluate(()=>materialScienceExport(materialSession.doc.blocks[0].items.find(o=>o.kind==='graph'),'png'));await(await down).saveAs(png);
  assert.ok(fs.readFileSync(png).readUInt32BE(16)>=1000);
  const print=await ctx.newPage();await print.setContent(await p.evaluate(()=>materialPrintHTML(materialSession.doc,false)));assert.equal(await print.locator('[data-qg-study=pro]').count(),1);
  await print.pdf({path:path.join(dir,fname.replace('.qmaterial','.pdf')),format:'A4',printBackground:true});await print.close();
  passes.push(fname+': Studio import → editable model, PNG, PDF');
 }
 await p.evaluate(async()=>{await qwBankRepository.open();const t=qwTask('short');t.prompt='Исследуйте волну.';await qwBankRepository.createTask({id:'sci03graphqa',task:t,subject:'mathematics'});await qwOpenInk({id:'sci03graphqa'});});
 const shell=p.frameLocator('.qw-ink-dialog iframe'),images=shell.frameLocator('#publication').locator('[data-ink-image]');
 await shell.locator('#ink-bank-science').click();await shell.locator('[data-science=graph]').click();const pnl=p.locator('[data-qg-panel]'),stage=p.locator('#qw-visual-stage'),curve=stage.locator('[data-qg-function="0"]');
 if(!await pnl.evaluate(el=>el.open))await pnl.locator('> summary').click();assert.ok(await pnl.evaluate(el=>el.open),'Real graph investigation inspector is expanded');await pnl.locator('[data-qg-preset=sine03]').click();
 const pane=(k)=>pnl.locator('[data-qg-'+k+']'),s0=await curve.getAttribute('d');
 await pane('b-slider').focus();await pane('b-slider').press('End');assert.equal(await pane('b-value').inputValue(),'3');const s1=await curve.getAttribute('d');assert.notEqual(s0,s1);await p.locator('#qw-visual-undo').click();assert.equal(await curve.getAttribute('d'),s0);await p.locator('#qw-visual-redo').click();assert.equal(await curve.getAttribute('d'),s1);
 await pane('seconds').fill('2');await pane('play').click();await p.waitForFunction(()=>Number(document.querySelector('[data-qg-c-value]').value)>.1);await pane('play').click();const phase=await pane('c-value').inputValue();assert.notEqual(phase,'0');await p.waitForTimeout(100);assert.equal(await pane('c-value').inputValue(),phase);
 await stage.screenshot({path:path.join(dir,'bank-sine.png')});await p.locator('[data-qw-action=visual-apply]').click();await images.first().waitFor();await shell.locator('#save').click();await shell.getByText('Сохранена редакция 1',{exact:true}).waitFor();
 const state=()=>p.evaluate(async()=>{const r=await qwBankRepository.readInk('sci03graphqa'),o=r.ink.ink.pages[0].strokes.filter(o=>o.tool==='image');const v=r.resources.find(e=>e.ref.key===o[0].resource.key);return {id:o[0].id,n:o.length,model:JSON.parse(v.data).model};});
 const saved=await state();assert.equal(saved.n,1);assert.equal(saved.model.study.pro.lab.params.b.value,3);assert.equal(saved.model.study.pro.lab.animation.seconds,2);assert.equal(saved.model.study.pro.lab.params.c.value,+phase);
 await shell.locator('#back').click();await p.locator('.qw-ink-dialog').waitFor({state:'detached'});await p.reload();await p.evaluate(()=>qwOpenInk({id:'sci03graphqa'}));await images.first().waitFor();assert.deepEqual(await state(),saved);
 await shell.locator('#select').click();await images.first().click({force:true});await shell.locator('#ink-bank-edit-science').click();if(!await pnl.evaluate(el=>el.open))await pnl.locator('> summary').click();assert.ok(await pnl.evaluate(el=>el.open),'Real graph investigation inspector is expanded');assert.equal(await pane('b-value').inputValue(),'3');
 await pane('input').fill('y = a·sin(bx + c) + d');await pane('build').click();assert.match(await pane('info').innerText(),/f1/);
 const m=stage.locator('[data-qg-drag]').first(),r=await m.boundingBox();if(!r)throw Error('Interactive moving marker missing');
 const x0=+(await pane('x').inputValue());await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.mouse.down();await p.mouse.move(r.x+r.width/2+17,r.y+r.height/2,{steps:5});await p.mouse.up();assert.notEqual(+(await pane('x').inputValue()),x0);
 await pnl.locator('[data-qg-preset=area03]').click();await stage.locator('[data-qg-integral-area]').waitFor();assert.match(await pane('info').innerText(),/геометрическая площадь ≈ 4/);
 await pane('input').fill('1/x');await pane('build').click();assert.equal(await stage.locator('[data-qg-integral-area]').count(),0);assert.match(await pane('info').innerText(),/не определялся/);
 await p.locator('[data-qw-action=visual-cancel]').click();assert.deepEqual(await state(),saved);passes.push('Bank Ink: independent b slider, Undo/Redo, phase animation speed/stop, edit + save + cold reopen with exact source and ID, freehand drag of constrained point, integral and pole, cancel unchanged.');
 assert.deepEqual(errors,[]);const report={sha:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:await b.version(),passes,errors};fs.writeFileSync(path.join(dir,'graph03-evidence.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
