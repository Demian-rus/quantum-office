/* Actual browser restart with one durable repository, not a localStorage mock. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),{chromium}=require('playwright');
(async()=>{
 const html=await fs.readFile('Quantum-Office.html'),server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const browser=await chromium.launch();
 try{
  const ctx=await browser.newContext({viewport:{width:1600,height:1000}}),errors=[],dialogs=[],url='http://127.0.0.1:'+server.address().port;
  const out='evidence/product-quality01';await fs.mkdir(out,{recursive:true});
  async function fresh(){const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>{dialogs.push(d.message());d.accept();});await p.goto(url);return p;}
  let p=await fresh();
  await p.evaluate(async()=>{
   route('work');await qwBankRepository.open();const t=qwTask('graph');t.prompt='По графику x(t) определите скорость. ';t.graph={...t.graph,xlabel:'t, с',ylabel:'x, м',points:[{x:0,y:0},{x:2,y:4},{x:4,y:8}]};t.answer='2 м/с';
   await qwBankRepository.createTask({id:'recover-a',subject:'physics',task:t});await qwBankEdit('recover-a',null,{},null,'comment');
  });
  const ink=()=>p.frameLocator('.qw-ink-embedded iframe'),sheet=()=>ink().frameLocator('#publication'),layer=()=>sheet().locator('.ink-layer').first(),objects=()=>sheet().locator('[data-stroke]');
  async function drag(x,y,u,v){const r=await layer().boundingBox();await p.mouse.move(r.x+r.width*x,r.y+r.height*y);await p.mouse.down();await p.mouse.move(r.x+r.width*u,r.y+r.height*v,{steps:8});await p.mouse.up();}
  async function protectedDraft(){await p.waitForFunction(()=>document.querySelector('[data-ink-recovery-state]')?.textContent==='Черновик защищён',null,{timeout:30000});}
  await layer().waitFor();await ink().locator('#zoom').selectOption('0.75');await drag(.15,.31,.3,.34);
  await ink().locator('#shape').click();await ink().locator('[data-kind=rectangle]').click();await drag(.15,.36,.25,.40);
  await ink().locator('#select').click();await ink().locator('#image-copy').click();await sheet().locator('[data-ink-image]').first().waitFor({state:'attached'});
  // A real raster attachment, kept independent of the bank GC.
  const b64=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=64;c.height=32;const x=c.getContext('2d');x.fillStyle='#135399';x.fillRect(0,0,64,32);return c.toDataURL('image/png').split(',')[1];});
  await ink().locator('#image-picker').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(b64,'base64')});await sheet().locator('[data-ink-image]').nth(1).waitFor({state:'attached'});
  await protectedDraft();
  const first=await p.evaluate(async()=>{const r=await qwBankRepository.readInkRecovery('recover-a');return {r,main:await qwBankRepository.readInk('recover-a')};});
  assert.equal(first.main.task.revision,1);assert.equal(first.main.ink,null);assert.equal(first.r.inkDraft.resources.length,2);
  assert.equal(first.r.inkDraft.record.ink.pages[0].strokes.length,4);
  await assert.rejects(p.evaluate(async()=>{const r=await qwBankRepository.readInkRecovery('recover-a');await qwBankRepository.writeInkRecovery('recover-a',r,'wrong-token');}),/другом окне/);
  // Abort a real IDB write transaction after the body request has been
  // queued and before both body/index writes can commit. This is not a mock repository.
  const interrupted=await p.evaluate(async()=>{
   const before=await qwBankRepository.readInkRecovery('recover-a'),proto=IDBObjectStore.prototype,put=proto.put;
   let reached=false,error='';
   proto.put=function(value,...args){
    const req=put.call(this,value,...args);
    if(this.name==='meta'&&value.key==='inkRecoveryInfo:recover-a'){reached=true;this.transaction.abort();}
    return req;
   };
   try{await qwBankRepository.writeInkRecovery('recover-a',{...before,updatedAt:new Date().toISOString()},before.token);}catch(e){error=e.message;}finally{proto.put=put;}
   const after=await qwBankRepository.readInkRecovery('recover-a'),info=(await qwBankRepository.listInkRecoveries()).find(r=>r.id==='recover-a');
   return {reached,error,old:before.token,new:after.token,index:info.token};
  });
  assert.equal(interrupted.reached,true);assert.ok(interrupted.error);assert.equal(interrupted.old,interrupted.new);assert.equal(interrupted.old,interrupted.index);
  await p.screenshot({path:out+'/protected-draft.png'});
  await p.close({runBeforeUnload:false});p=await fresh();
  await p.evaluate(()=>{route('work');return qwBankEdit('recover-a',null,{},null,'comment');});await objects().first().waitFor({state:'attached'});
  assert.equal(await objects().count(),4);assert.equal(await sheet().locator('[data-ink-image]').count(),2);assert.ok(dialogs.some(s=>s.includes('Восстановить несохранённое решение')));
  await p.locator('[data-qw-action=bank-edit-save]').click();await p.locator('#qw-bank-list [data-bank-entry="recover-a"]').waitFor();
  const saved=await p.evaluate(async()=>({main:await qwBankRepository.readInk('recover-a'),draft:await qwBankRepository.readInkRecovery('recover-a')}));
  assert.equal(saved.main.task.revision,2);assert.equal(saved.main.resources.length,2);assert.deepEqual(saved.main.ink.ink,first.r.inkDraft.record.ink);assert.equal(saved.draft,null);
  // New task: no empty main record, but checkpoint discoverable after restart.
  await p.locator('[data-qw-action=bank-new]').click();await p.locator('[data-bank-source]').click();await p.locator('[data-bank-task-field=prompt]').fill('Новый черновик: найдите сопротивление.');
  await p.locator('[data-bank-tab=comment]').click();await layer().waitFor();await ink().locator('#zoom').selectOption('0.75');await ink().locator('#pen').click();await drag(.15,.31,.3,.34);await protectedDraft();
  const newId=await p.evaluate(async()=>{const all=await qwBankRepository.listInkRecoveries();return all.find(r=>r.baseRevision===0).id;});
  assert.equal(await p.evaluate(async()=> (await qwBankRepository.getStatistics()).count),1);
  await p.close({runBeforeUnload:false});p=await fresh();
  await p.evaluate(()=>{route('work');return qwBank();});await p.locator('.qw-recovery-menu summary').click();await p.screenshot({path:out+'/recovery-menu.png'});await p.locator('[data-recovery-open="'+newId+'"]').click();await objects().first().waitFor({state:'attached'});
  assert.equal(await objects().count(),1);await p.locator('[data-qw-action=bank-edit-back]').click();await p.locator('#qw-bank-list [data-bank-entry="recover-a"]').waitFor();
  assert.equal(await p.evaluate(async id=>await qwBankRepository.readInkRecovery(id),newId),null);assert.equal(await p.evaluate(async()=> (await qwBankRepository.getStatistics()).count),1);
  // Conflict: a change in the main record cannot silently rebase a recovered manuscript.
  await p.locator('[data-bank-view="recover-a"]').click();await p.locator('[data-bank-ink="recover-a"]').click();await layer().waitFor();await ink().locator('#zoom').selectOption('0.75');await ink().locator('#pen').click();await drag(.15,.43,.3,.46);await protectedDraft();
  const token=await p.evaluate(async()=>{const d=await qwBankRepository.readInkRecovery('recover-a'),r=await qwBankRepository.getTask('recover-a');await qwBankRepository.updateTask(r.id,{...r,topic:'Изменено в другом окне'},r.revision);return d.token;});
  await p.close({runBeforeUnload:false});p=await fresh();
  await p.evaluate(()=>{route('work');return qwBankEdit('recover-a',null,{},null,'comment');});
  assert.equal(await p.locator('.qw-bank-edit-dialog[open]').count(),0);
  assert.equal(await p.evaluate(async()=> (await qwBankRepository.readInkRecovery('recover-a')).token),token);
  assert.equal(await p.evaluate(async()=> (await qwBankRepository.getTask('recover-a')).revision),3);
  assert.deepEqual(errors,[]);await fs.writeFile(out+'/recovery.json',JSON.stringify({result:'PASS',resources:2,newTaskRecovered:true,conflictProtected:true,interruptedTransaction:interrupted},null,2));
  console.log('PASS product quality 01C: durable checkpoints, restart, raster/vector/shape recovery, new task cancellation, conflict');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
