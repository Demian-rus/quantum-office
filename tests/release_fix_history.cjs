// Pass a freshly built b9002e7 HTML file. Same isolated origin across reloads.
const {chromium}=require('playwright'),{readFileSync}=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch();
 try{
 const p=await b.newPage({viewport:{width:1450,height:950}});p.setDefaultTimeout(7500);
 await p.route('http://127.0.0.1:4333/**',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:readFileSync(r.request().url().endsWith('old')?process.argv[2]:'Quantum-Office.html')}));
 await p.goto('http://127.0.0.1:4333/old');
 const ink=p.frameLocator('.qw-ink-dialog iframe'),layer=ink.frameLocator('#publication').locator('.ink-layer').first();
 await p.evaluate(async()=>{
  await qwBankRepository.open();
  const task=qwTask('short');task.prompt='Test '+qwEquationSource('\\sqrt[3]{x}+\\sqrt{1+\\sqrt{y}}',{size:100,mode:'inline',version:3});
  await qwBankRepository.createTask({id:'historic',subject:'physics',task});await qwOpenInk({id:'historic'});
 });
 await layer.waitFor();await ink.locator('#ink-equation').click();const eq=p.locator('.qw-equation-editor');
 await eq.locator('summary').click();await eq.locator('textarea').fill('\\sqrt[3]{\\frac{x}{\\sqrt{y}}}');await eq.locator('summary').click();
 await eq.locator('[data-eq-apply]').click();await layer.locator('[data-ink-equation]').waitFor();await ink.locator('#save').click();await ink.locator('#message').filter({hasText:'Сохранена редакция'}).waitFor();
 const read=()=>p.evaluate(async()=>{await qwBankRepository.open();return await qwBankRepository.readInk('historic')});
 const old=await read();
 await p.goto('http://127.0.0.1:4333/new');assert.deepEqual(await read(),old);await p.evaluate(()=>qwOpenInk({id:'historic'}));
 await layer.waitFor().catch(async e=>{console.error(await ink.locator('#message').innerText());throw e});
 await layer.locator('path[data-qw-radical]').first().waitFor();
 assert.equal(await ink.locator('#confirm-condition').isVisible(),false);
 await ink.locator('#pen').click(); const box=await layer.boundingBox();await p.mouse.click(box.x+155,box.y+245);
 await ink.locator('#save').click();await ink.locator('#message').filter({hasText:'Сохранена редакция'}).waitFor();
 const next=await read();
 assert.equal(next.ink.revision,old.ink.revision+1);
 assert.deepEqual(next.ink.layout[0].lines,old.ink.layout[0].lines);
 assert.deepEqual(next.ink.layout[0].boxes,old.ink.layout[0].boxes);
 assert.equal(next.ink.ink.pages[0].strokes.length,2);
 assert.deepEqual(next.ink.ink.pages[0].strokes[0],old.ink.ink.pages[0].strokes[0]);assert.deepEqual(next.resources,old.resources);
 console.log('PASS saved b9002e7 model and resources');
 }finally{await b.close()}
})()
