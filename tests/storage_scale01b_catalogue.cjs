/* Synthetic-only actual v5->v6 IndexedDB catalogue, real UI and write paths. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),{chromium}=require('playwright');
(async()=>{
 const html=await fs.readFile('Quantum-Office.html'),server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const browser=await chromium.launch();
 try{
  const ctx=await browser.newContext(),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:'+server.address().port);
  const report=await p.evaluate(async()=>{
   const check=(v,m)=>{if(!v)throw Error(m);};
   const options={dbName:'qo-scale-compact-'+crypto.randomUUID(),normalize:qwBankNormalize,legacyStorage:{getItem(){return null;}}};
   const legacy=new BankRepository(options);
   await legacy.open();
   const task=qwTask('short');task.prompt='Synthetic catalogue condition';
   const first=await legacy.createTask({id:'pinned',subject:'physics',topic:'Mechanics',task});
   const empty=await legacy.createTask({id:'empty',subject:'physics',topic:'Other',task:{...task,id:'empty-task',prompt:'Synthetic empty condition'}});
   const session=await legacy.readInk(first.id),identity={bankId:session.bank,taskId:first.id,born:session.task.born,generation:session.task.generation};
   const layout=[{cssHash:'0'.repeat(64),markup:'synthetic only',boxes:[],lines:[]}];
   const model={version:3,pages:[{id:'p',grid:true,strokes:[{id:'pen',tool:'pen',profile:'adaptive-pen-v1',color:'#000000',widthMm:.6,captureScale:1,points:[[15,20],[30,22]]}]}]};
   const pinned=await InkContract.attachment(identity,1,InkContract.condition(session.task.task),layout,model);
   await legacy.saveInk(pinned,first.revision,null,[]);
   await new Promise((resolve,reject)=>{const tx=legacy._db().transaction('meta','readwrite');tx.objectStore('meta').put({key:'sequence',value:99999});tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});
   check(await legacy.createTask({id:'legacy-overflow',subject:'physics',task}).then(()=>false,e=>e.code==='BANK_NUMBERS_EXHAUSTED'),'old allocation cap');
   await legacy.close();
   const repo=new BankRepository({...options,experimentalCompactRecovery:true}),peer=new BankRepository({...options,experimentalCompactRecovery:true});
   const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
   const projection=id=>req(repo._db().transaction('inkCatalogue').objectStore('inkCatalogue').get(id));
   const page=(state,extra={},opts={})=>repo.listTasks({inkReady:state,...extra},{limit:30,includeImages:false,...opts});
   try{
    await repo.open();await peer.open();
    check(repo._db().version===6&&(await projection(first.id)).state==='unknown'&&(await projection(empty.id)).state==='missing','v5->v6 projection initialization');
    check((await page('ready')).items[0]?.id===first.id&&(await projection(first.id)).state==='ready','exact backfill');
    check((await page('missing')).items[0]?.id===empty.id,'missing filter');
    check((await page('ready',{topic:'Mechanics',search:'catalogue'})).total===1,'combined filter');
    check((await page('ready',{topic:'Other'})).total===0,'combined filter negative');
    check((await repo.listYearTargets({inkReady:'ready'})).map(t=>t.id).join()===first.id,'filter-wide selection');
    let row=await repo.getTask(first.id);
    // Pause outside the read transaction; invalidate from a separate connection
    // before the CAS write. A stale snapshot must not publish readiness.
    const realSnapshot=repo._catalogueSnapshot.bind(repo);
    row=await peer.updateTask(row.id,{...row,task:{...row.task,prompt:'Synthetic changed condition'}},row.revision);
    let injected=false;
    repo._catalogueSnapshot=async id=>{const snap=await realSnapshot(id);if(!injected&&snap.entry){injected=true;row=await peer.updateTask(row.id,{...row,task:{...row.task,prompt:'Synthetic second condition'}},row.revision);}return snap;};
    check((await repo.inkReadiness([first.id]))[first.id]==='unknown'&&injected&&(await projection(first.id)).state==='unknown','CAS rejects stale backfill');
    repo._catalogueSnapshot=realSnapshot;
    check((await page('ready')).total===0&&(await page('review')).items[0]?.id===first.id,'condition edit invalidates readiness');
    const next=await InkContract.attachment(identity,2,InkContract.condition(row.task),layout,model);
    row=await repo.updateTask(row.id,row,row.revision,{inkDraft:{record:next,previousHash:pinned.sha256,resources:[]}});
    check((await projection(row.id)).state==='ready','unified save projects in same transaction');
    const stale=await peer.updateTask(row.id,{...row,task:{...row.task,prompt:'Must not commit'}},row.revision-1).then(()=>false,()=>true);
    check(stale&&(await projection(row.id)).state==='ready','rejected update cannot alter projection');
    check((await page('ready')).total===1,'ready after exact re-anchor');
    // Portable archive excludes the derived projection. Restore rebuilds it
    // from original task and attachment rather than accepting a ready flag.
    const archive=await repo.createVerifiedBackup();check(!archive.records.some(x=>'inkCatalogue' in x||'stateNumber' in x),'projection not portable');
    let plan=await repo.inspectRestore(archive);
    check(await repo.restoreVerifiedBackup({token:plan.token,mode:'replace',_injectAfterWrites:1}).then(()=>false,()=>true),'restore injection');
    check((await projection(row.id)).state==='ready','restore rollback retains projection');
    plan=await repo.inspectRestore(archive);await repo.restoreVerifiedBackup({token:plan.token,mode:'replace'});
    check((await projection(row.id)).state==='unknown'&&(await page('ready')).total===1,'restored projection rebuilt');
    await repo.deleteTask(row.id,(await repo.getTask(row.id)).revision);
    check(!(await projection(row.id))&&(await page('ready')).total===0,'delete cascades projection');
    await repo.close();await repo.open();
    check((await page('missing')).total===1,'reopen projection');
    const high=await repo.createTask({id:'wide-number',subject:'physics',task:{...task,prompt:'Wide number fixture'}});
    check(high.bankNumber===100000,'wide allocation after migration');
    check((await repo.getTask(empty.id)).bankNumber===empty.bankNumber,'old number preserved');
    check(await repo.exportBank().then(()=>false,e=>e.code==='LEGACY_NUMBER_LIMIT'),'legacy export refuses wide number');
    check(await repo.createVerifiedBackup().then(()=>false,e=>e.code==='LEGACY_NUMBER_LIMIT'),'legacy backup refuses wide number');
    await repo.deleteTask(high.id,high.revision);
    const nextNumber=await repo.createTask({id:'wide-number-next',subject:'physics',task:{...task,prompt:'Next wide number fixture'}});
    check(nextNumber.bankNumber===100001,'deleted number not reused');
    await new Promise((resolve,reject)=>{const tx=repo._db().transaction('meta','readwrite');tx.objectStore('meta').put({key:'sequence',value:999999998});tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});
    const last=await repo.createTask({id:'wide-number-last',subject:'physics',task:{...task,prompt:'Last wide number fixture'}});
    check(last.bankNumber===999999999,'maximum number');
    check(await repo.createTask({id:'wide-number-overflow',subject:'physics',task}).then(()=>false,e=>e.code==='BANK_NUMBERS_EXHAUSTED'),'maximum rejects overflow');
    const old=new BankRepository(options);
    check(await old.open().then(()=>false,e=>e.name==='VersionError'),'v5 reader gate');
    return {numberRange:true,legacyExportRefusal:true,migration:true,exactBackfill:true,combinedFilters:true,selection:true,cas:true,unifiedSave:true,restoreRollback:true,restoreRebuild:true,delete:true,reopen:true};
   }finally{
    await peer.close();await repo.close();await req(indexedDB.deleteDatabase(options.dbName));
   }
  });
  assert.deepEqual(errors,[]);
  await fs.mkdir('evidence/storage-scale01a',{recursive:true});await fs.writeFile('evidence/storage-scale01a/catalogue-v6.json',JSON.stringify(report,null,2));
  console.log('PASS actual IndexedDB v6 catalogue',JSON.stringify(report));
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
