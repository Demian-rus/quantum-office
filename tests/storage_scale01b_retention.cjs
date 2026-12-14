/* Actual OPFS retention and generation traversal beyond the former cutoff. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),{chromium}=require('playwright');
(async()=>{
 const html=await fs.readFile('Quantum-Office.html'),server=http.createServer((q,s)=>{s.setHeader('Content-Type','text/html; charset=utf-8');s.end(html);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();
 try{
  const c=await browser.newContext(),p=await c.newPage();await p.goto('http://127.0.0.1:'+server.address().port);
  const lifecycle=await p.evaluate(async()=>{
   const make=name=>new BankRepository({dbName:'qo-scale-compact-'+name,experimentalCompactRecovery:true,normalize:qwBankNormalize,legacyStorage:{getItem(){return null;}}});
   const a=make('lifecycle-a'),b=make('lifecycle-b');await a.open();await b.open();
   const task=qwTask('short');task.prompt='Synthetic lifecycle';await a.createTask({id:'protected',subject:'physics',task});
   const archive=await a.exportZip64(),url=await archive.downloadURL(),name=archive.name;
   const check=(v,m)=>{if(!v)throw Error(m);};
   check((await a.listArchiveTemporaryFiles()).some(x=>x.name===name&&x.state==='download-pending'),'pending');
   check(!(await b.listArchiveTemporaryFiles()).some(x=>x.name===name),'foreign inventory');
   check(await b.openArchiveTemporaryFile(name).then(()=>false,()=>true),'foreign read');
   check(await b.removeArchiveTemporaryFile(name,{confirmed:true}).then(()=>false,()=>true),'foreign delete');
   check(await a.removeArchiveTemporaryFile(name).then(()=>false,()=>true),'unconfirmed delete');
   check(await fetch(url).then(r=>r.ok),'URL valid before remove');
   const root=await navigator.storage.getDirectory(),orphan=(await bzTempPrefix(a))+crypto.randomUUID()+'.qbank.zip';
   const handle=await root.getFileHandle(orphan,{create:true}),sink=await handle.createWritable();await sink.write(new Uint8Array(1024*1024));await sink.close();
   check((await a.listArchiveTemporaryFiles()).some(x=>x.name===orphan&&x.state==='unclassified'),'orphan discovery');
   check(!(await b.listArchiveTemporaryFiles()).some(x=>x.name===orphan),'orphan isolation');
   await a.removeArchiveTemporaryFile(orphan,{confirmed:true});
   check((await a.listArchiveTemporaryFiles()).some(x=>x.name===name),'sole verified copy preserved');
   const file=await a.openArchiveTemporaryFile(name),plan=await a.verifyZip64(file),restored=await a.restoreZip64(file,plan);
   check(restored.verified,'restore');
   check((await a.listProtectiveSnapshots()).length===1,'old bank retained');
   check(!(await a.listDetachedArchiveCandidates()).some(x=>x.name===restored.generation||x.name===restored.protectiveSnapshot),'protected not detached');
   await archive.dispose();check(await fetch(url).then(()=>false,()=>true),'URL revoked');
   check(!(await a.listArchiveTemporaryFiles()).some(x=>x.name===name),'explicit deletion');
   const again=await a.exportZip64();await again.dispose();
   return {isolated:true,orphanRemoved:true,verifiedPreserved:true,urlRevoked:true,reused:true};
  });
  console.log('PASS OPFS lifecycle',JSON.stringify(lifecycle));
  const chain=await p.evaluate(async()=>{
   const r=new BankRepository({dbName:'qo-scale-compact-long-chain',experimentalCompactRecovery:true,normalize:qwBankNormalize,legacyStorage:{getItem(){return null;}}});await r.open();
   const t=qwTask('short');t.prompt='First protected generation';await r.createTask({id:'old',subject:'physics',task:t});
   const start=performance.now();let last;
   for(let i=0;i<1025;i++){
    const c=await r._archiveCandidate();
    if(i===1024){const t=qwTask('short');t.prompt='Final generation';await c.createTask({id:'final',subject:'physics',task:t});}
    last=await r._archivePublish(c,await r._archiveStamp());if(!last.verified)throw Error('switch '+i);
   }
   const seedMs=performance.now()-start;await r.close();
   let now=performance.now();await r.open();const openMs=performance.now()-now;
   now=performance.now();const previous=await r.listProtectiveSnapshots(),listMs=performance.now()-now;
   if(previous.length!==1025||!(await r.getTask('final'))||await r.getTask('old'))throw Error('chain');
   const earliest=await r._archiveProtected(r.dbName);
   try{if(!(await earliest.repo.getTask('old')))throw Error('root lost');if(!await earliest.repo.createTask({id:'forbidden',subject:'physics',task:qwTask('short')}).then(()=>false,e=>e.code==='ARCHIVE_READONLY'))throw Error('protective bank writable');}finally{await earliest.repo.close();}
   return {generations:previous.length+1,seedMs,openMs,listMs,final:last.generation};
  });
  assert.equal(chain.generations,1026);console.log('PASS long generation chain',JSON.stringify(chain));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
