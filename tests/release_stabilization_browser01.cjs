/* Actual released autonomous 0.4.16 HTML (IDB v4) -> production candidate. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),{chromium}=require('playwright');
(async()=>{
 const old=await fs.readFile('released/Quantum-Office.html'),next=await fs.readFile('Quantum-Office-Storage-Integration.html');
 const server=http.createServer((q,s)=>{s.setHeader('Content-Type','text/html; charset=utf-8');s.end(q.url==='/old'?old:next);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch();
 try{
  const c=await browser.newContext({viewport:{width:1450,height:1000}}),p=await c.newPage();p.setDefaultTimeout(30000);
  const snapshot=()=>p.evaluate(async()=>{const r=await qwBankOpen(),a=await r.getTask('released-browser'),i=await r.readInk(a.id);return {id:a.id,number:a.bankNumber,born:a.createdAt,revision:a.revision,prompt:a.task.prompt,graph:a.task.graph,ink:i.ink,organization:await r.organization()};});
  await p.goto(origin+'/old');await p.evaluate(async()=>{
   const r=await qwBankOpen();const t=qwTask('graph');t.prompt='Исторический график скорости.';t.graph={...t.graph,xlabel:'t, с',ylabel:'v, м/с',points:[{x:0,y:0},{x:4,y:6}]};await r.createTask({id:'released-browser',subject:'physics',task:t});await r.saveOrganization(await r.organization(),{favorites:['released-browser'],recent:[],collections:[]});await qwOpenInk({id:'released-browser'});
  });
  assert.equal(await p.evaluate(()=>qwBankRepository._db().version),4);
  const editor=p.frameLocator('dialog.qw-ink-dialog iframe');await editor.locator('body:not([inert])').waitFor();await editor.locator('#zoom').selectOption('0.75');await editor.locator('#pen').click();
  const layer=editor.frameLocator('#publication').locator('.ink-layer').first();const b=await layer.boundingBox();assert.ok(b);
  await p.mouse.move(b.x+b.width*25/210,b.y+b.height*120/297);await p.mouse.down();await p.mouse.move(b.x+b.width*65/210,b.y+b.height*124/297,{steps:10});await p.mouse.up();
  await editor.locator('#save').click();await editor.locator('#message').filter({hasText:'Сохранена редакция 1'}).waitFor();await editor.locator('#back').click();
  const before=await snapshot();assert.equal(before.ink.ink.pages[0].strokes.length,1);await p.evaluate(()=>qwBankRepository.close());
  await p.goto(origin+'/new');await p.evaluate(()=>qwBankOpen());assert.equal(await p.evaluate(()=>qwBankRepository._db().version),6);
  assert.deepEqual(await snapshot(),before);await p.reload();assert.deepEqual(await snapshot(),before);
  await p.evaluate(()=>qwOpenInk({id:'released-browser'}));await editor.frameLocator('#publication').locator('[data-stroke]').first().waitFor();await editor.locator('#back').click();
  const oldTab=await c.newPage();await oldTab.goto(origin+'/old');assert.equal(await oldTab.evaluate(()=>qwBankRepository.open().then(()=>false,()=>true)),true);
  await oldTab.close();await c.close();console.log('PASS actual released IDB v4 -> normal v5 -> protected v6, historical Ink exact, restart, old reader refused');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
