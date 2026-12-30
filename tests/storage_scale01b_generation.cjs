/* Real IndexedDB generation fence, two pages in the same disposable origin. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),{chromium}=require('playwright');
(async()=>{
 const html=await fs.readFile('Quantum-Office.html'),server=http.createServer((q,s)=>{s.setHeader('Content-Type','text/html; charset=utf-8');s.end(html);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();
 try{
  const c=await browser.newContext(),a=await c.newPage(),b=await c.newPage(),url='http://127.0.0.1:'+server.address().port;
  await Promise.all([a.goto(url),b.goto(url)]);
  const name='qo-scale-compact-'+crypto.randomUUID();
  const setup=async name=>{globalThis.testRepo=new BankRepository({dbName:name,experimentalCompactRecovery:true,normalize:qwBankNormalize,legacyStorage:{getItem(){return null;}}});await testRepo.open();};
  await a.evaluate(setup,name);await b.evaluate(setup,name);
  const add=async id=>{const task=qwTask('short');task.prompt='Synthetic generation '+id;return testRepo.createTask({id,subject:'physics',task});};
  await a.evaluate(add,'old');
  await a.evaluate(async()=>{globalThis.before=await testRepo._archiveStamp();globalThis.candidate=await testRepo._archiveCandidate();const task=qwTask('short');task.prompt='Synthetic candidate';await candidate.createTask({id:'new',subject:'physics',task});});
  await b.evaluate(add,'concurrent');
  assert.equal(await a.evaluate(async()=>testRepo._archivePublish(candidate,before).then(()=>false,e=>e.code==='RESTORE_CONFLICT')),true);
  assert.equal((await a.evaluate(()=>testRepo.getStatistics())).count,2);
  assert.equal(await a.evaluate(async()=>{const stamp=await testRepo._archiveStamp(),controller=new AbortController();controller.abort();return testRepo._archivePublish(candidate,stamp,{signal:controller.signal}).then(()=>false,e=>e.code==='CANCELLED');}),true);
  const result=await a.evaluate(async()=>testRepo._archivePublish(candidate,await testRepo._archiveStamp()));
  assert.equal(result.status,'committed-verified');
  assert.equal(await b.evaluate(async()=>testRepo.createTask({id:'stale',subject:'physics',task:qwTask('short')}).then(()=>false,e=>e.code==='RESTORE_CONFLICT')),true);
  assert.equal(await b.evaluate(async()=>testRepo.getStatistics().then(()=>false,e=>e.code==='RESTORE_CONFLICT')),true);
  await a.close(); // no dependency on the publishing tab after pointer commit
  await b.evaluate(async()=>{await testRepo.close();await testRepo.open();});
  assert.equal((await b.evaluate(()=>testRepo.getStatistics())).count,1);
  assert.equal((await b.evaluate(()=>testRepo.getTask('new'))).id,'new');
  assert.equal((await b.evaluate(add,'after')).bankNumber,3,'same-bank high water must survive');
  const retained=await b.evaluate(async name=>{const db=await bankRequest(indexedDB.open(name,6));try{return await bankRequest(db.transaction('tasks').objectStore('tasks').getAllKeys());}finally{db.close();}},name);
  assert.deepEqual(retained.sort(),['concurrent','old']);
  console.log('PASS real IndexedDB generation switch, conflict, cancellation, stale tab, reopen, retained prior bank');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
