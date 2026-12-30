/* Prove an expression is a mutable Ink vector, through the real bank UI. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const file=path.resolve(process.argv[2]||'Quantum-Office.html'),launch={headless:true};if(process.env.QO_TEST_CHROMIUM)launch.executablePath=process.env.QO_TEST_CHROMIUM;
 const b=await chromium.launch(launch);try{
 const ctx=await b.newContext({viewport:{width:1500,height:960},offline:true}),p=await ctx.newPage(),errors=[];p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(e.message));
 await p.goto(pathToFileURL(file).href);await p.evaluate(async()=>{await qwBankRepository.open();const t=qwTask('short');t.prompt='Синтетическая проверка графика';await qwBankRepository.createTask({id:'sci01graph',task:t,subject:'mathematics'});await qwOpenInk({id:'sci01graph'});});
 const shell=p.frameLocator('.qw-ink-dialog iframe'),sheet=shell.frameLocator('#publication'),images=sheet.locator('[data-ink-image]');
 await shell.locator('#ink-bank-science').click();await shell.locator('[data-science=graph]').click();await p.locator('[data-qg-panel] summary').click();await p.locator('[data-qg-input]').fill('1/(x-2)\nx');await p.locator('[data-qg-x]').fill('3');await p.locator('[data-qg-tangent]').check();await p.locator('[data-qw-action=visual-apply]').click();
 await images.first().waitFor();await shell.locator('#ink-bank-edit-science').click();await p.locator('[data-qg-panel] summary').click();assert.equal(await p.locator('[data-qg-input]').inputValue(),'1/(x-2)\nx');
 await p.locator('[data-qg-input]').fill('1/(x-2)\nx+1');await p.locator('[data-qw-action=visual-apply]').click();await shell.locator('#save').click();await shell.getByText('Сохранена редакция 1',{exact:true}).waitFor();
 const read=()=>p.evaluate(async()=>{const r=await qwBankRepository.readInk('sci01graph'),o=r.ink.ink.pages[0].strokes.filter(o=>o.tool==='image');return {objects:o.length,id:o[0].id,functions:JSON.parse(r.resources.find(e=>e.ref.key===o[0].resource.key).data).model.study.functions};});
 const saved=await read();assert.equal(saved.objects,1);assert.deepEqual(saved.functions.map(f=>f.expr),['1/(x-2)','x+1']);
 await shell.locator('#back').click();await p.locator('.qw-ink-dialog').waitFor({state:'detached'});await p.reload();await p.evaluate(()=>qwOpenInk({id:'sci01graph'}));
 await images.first().waitFor();assert.deepEqual(await read(),saved);await shell.locator('#select').click();await images.first().click({force:true});await shell.locator('#ink-bank-edit-science').click();await p.locator('[data-qg-panel] summary').click();assert.equal(await p.locator('[data-qg-input]').inputValue(),'1/(x-2)\nx+1');await p.locator('[data-qw-action=visual-cancel]').click();
 assert.deepEqual(errors,[]);const result={sha:require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:await b.version(),offline:true,saved,ui:['bank insert','select and edit same graph','save','reload','select/reopen same editable graph','cancel'],errors};
 if(process.argv[3])fs.writeFileSync(path.resolve(process.argv[3]),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
