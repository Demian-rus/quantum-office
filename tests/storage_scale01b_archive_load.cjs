/* Real quota failures after preflight, bounded archive IO and file://. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
(async()=>{
 const html=await fs.readFile('Quantum-Office.html'),server=http.createServer((q,s)=>{s.setHeader('Content-Type','text/html; charset=utf-8');s.end(html);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();
 try{
  const c=await browser.newContext(),p=await c.newPage(),origin='http://127.0.0.1:'+server.address().port;await p.goto(origin);
  const cdp=await c.newCDPSession(p),quota=async n=>cdp.send('Storage.overrideQuotaForOrigin',{origin,quotaSize:n});
  const quotaSize=process.argv.includes('--quota')?1024**3:2*1024**3;
  await quota(quotaSize);
  await p.exposeBinding('cutArchiveQuota',async()=>{
   const q=await cdp.send('Storage.getUsageAndQuota',{origin});
   assert.equal(q.overrideActive,true);assert.equal(q.quota,quotaSize);return {usage:q.usage,quotaSize};
  });
  // Set a fixed origin quota before creating the first database. Changing
  // a quota while a writer is open did not force a write error in Chromium.
  // Fill that quota only AFTER archive preflight; require a real IDB error.
  await p.evaluate(()=>{
   globalThis.fillArchiveQuota=async()=>{
    const cut=await cutArchiveQuota(),name='qo-quota-filler-'+crypto.randomUUID();
    const db=await new Promise((resolve,reject)=>{const q=indexedDB.open(name,1);q.onupgradeneeded=()=>q.result.createObjectStore('fill');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
    globalThis.quotaFiller=name;
    let written=0,error=null;
    try{for(let i=0;i<48;i++){
     const bytes=new Uint8Array(32*1024*1024);for(let n=0;n<bytes.length;n+=65536)crypto.getRandomValues(bytes.subarray(n,n+65536));
     try{await new Promise((resolve,reject)=>{const tx=db.transaction('fill','readwrite',{durability:'strict'});tx.objectStore('fill').put(bytes,i);tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});written+=bytes.length;}
     catch(e){error=e?.name;break;}
    }
    if(error==='QuotaExceededError')for(let i=0;i<40;i++){
     const bytes=new Uint8Array(1024*1024);for(let n=0;n<bytes.length;n+=65536)crypto.getRandomValues(bytes.subarray(n,n+65536));
     try{await new Promise((resolve,reject)=>{const tx=db.transaction('fill','readwrite',{durability:'strict'});tx.objectStore('fill').put(bytes,'tail-'+i);tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});written+=bytes.length;}
     catch(e){if(e?.name!=='QuotaExceededError')throw e;break;}
    }}finally{db.close();}
    if(error!=='QuotaExceededError')throw Error('real quota filler did not exhaust storage: '+error+' '+written+' '+JSON.stringify(cut));
    return {cut,written,error,estimate:await navigator.storage.estimate()};
   };
   globalThis.removeQuotaFiller=async()=>{if(!globalThis.quotaFiller)return;const name=quotaFiller;await new Promise((resolve,reject)=>{const q=indexedDB.deleteDatabase(name);q.onsuccess=resolve;q.onerror=()=>reject(q.error);});globalThis.quotaFiller=null;};
  });
  const result=await p.evaluate(async()=>{
   const make=()=>new BankRepository({dbName:'qo-scale-compact-'+crypto.randomUUID(),experimentalCompactRecovery:true,normalize:qwBankNormalize,legacyStorage:{getItem(){return null;}}});
   globalThis.source=make();globalThis.target=make();await source.open();await target.open();
   const add=async(repo,id)=>{const task=qwTask('short');task.prompt='Synthetic archive load '+id;return repo.createTask({id,subject:'physics',task});};
   await add(target,'live');let rawBytes=0;
   for(let j=0;j<4;j++){
    const row=await add(source,'load-'+j),session=await source.readInk(row.id),entries=[];
    for(let i=0;i<3;i++){
     const c=document.createElement('canvas');c.width=3840;c.height=2160;
     const ctx=c.getContext('2d'),noise=ctx.createImageData(3840,720);let seed=1234567+(j*3+i)*1723;
     for(let k=0;k<noise.data.length;k+=4){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;noise.data[k]=seed>>>24;noise.data[k+1]=(seed>>>16)&255;noise.data[k+2]=(seed>>>8)&255;noise.data[k+3]=255;}
     ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.putImageData(noise,0,i*720);
     const entry=await inkStageRasterResource(await new Promise(r=>c.toBlob(r,'image/png')));entries.push(entry);rawBytes+=entry.ref.size;c.width=c.height=1;
    }
    const model={version:3,pages:[{id:'p',grid:true,strokes:entries.map((e,i)=>({id:'img-'+i,tool:'image',resource:e.ref,x:10,y:15+i*70,width:100,height:56.25,rotation:0,crop:{left:0,top:0,right:1,bottom:1}}))}]};
    const identity={bankId:session.bank,taskId:row.id,born:session.task.born,generation:session.task.generation};
    const a=await InkContract.attachment(identity,1,InkContract.condition(session.task.task),[{cssHash:'0'.repeat(64),markup:'synthetic load witness',boxes:[],lines:[]}],model);
    await source.saveInk(a,row.revision,null,entries);
   }
   const t=performance.now();globalThis.archive=await source.exportZip64();return {bytes:archive.bytes,rawBytes,exportMs:performance.now()-t};
  });
  assert.ok(result.bytes>100*1024**2,'substantial real archive required');console.log('PASS >100MiB actual OPFS archive export',JSON.stringify(result));
  if(!process.argv.includes('--quota')){
  const restored=await p.evaluate(async()=>{
   const t=performance.now(),plan=await target.verifyZip64(archive.file),verifyMs=performance.now()-t,start=performance.now(),out=await target.restoreZip64(archive.file,plan),restoreMs=performance.now()-start;
   const ink=await target.readInk('load-3');await archive.dispose();
   return {verified:out.verified,count:(await target.getStatistics()).count,resources:ink.resources.length,verifyMs,restoreMs};
  });
  assert.equal(restored.verified,true);assert.equal(restored.count,4);assert.equal(restored.resources,3);
  console.log('PASS >100MiB complete browser ZIP64 roundtrip',JSON.stringify({result,restored}));
  const file=await browser.newPage();await file.goto(pathToFileURL(path.resolve('Quantum-Office-Archive-Trial.html')).href);
  const local=await file.evaluate(async()=>{
   try{await qwBankRepository.open();const t=qwTask('short');t.prompt='Synthetic file protocol';await qwBankRepository.createTask({id:'file-protocol',subject:'physics',task:t});const a=await qwBankRepository.exportZip64();const p=await qwBankRepository.verifyZip64(a.file);await a.dispose();return {supported:p.verified};}
   catch(e){return {supported:false,code:e.code,name:e.name,message:e.message};}
  });
  assert.ok(local.supported||local.message,'file protocol outcome must be explicit');console.log('FILE_PROTOCOL_RESULT',JSON.stringify(local));
   return;
  }
  const failExport=await p.evaluate(async()=>{
   let cut;try{const a=await source.exportZip64({onCheckpoint:async stage=>{if(stage==='zip-writing')cut=await fillArchiveQuota();}});await a.dispose();throw Error('unexpected success');}
   catch(e){return {cut,name:e.name,code:e.code,message:e.message,count:(await source.getStatistics()).count};}
  });
  console.log('ARCHIVE_QUOTA_EXPORT',JSON.stringify(failExport));
  assert.ok(failExport.cut,'quota filler must run after writer has started');assert.equal(failExport.cut.error,'QuotaExceededError');assert.match(failExport.name+' '+failExport.message,/QuotaExceeded|quota|space|места/i);assert.equal(failExport.count,4);
  await p.evaluate(()=>removeQuotaFiller());
  await p.waitForFunction(async()=>{const {quota,usage}=await navigator.storage.estimate();return quota-usage>500*1024**2;});
  const failedRestore=await p.evaluate(async()=>{
   globalThis.inspection=await target.verifyZip64(archive.file);
   let cut;try{await target.restoreZip64(archive.file,inspection,{onCheckpoint:async stage=>{if(stage==='candidate-writing')cut=await fillArchiveQuota();}});throw Error('unexpected success');}
   catch(e){return {cut,name:e.name,code:e.code,message:e.message,count:(await target.getStatistics()).count,live:!!await target.getTask('live'),protections:(await target.listProtectiveSnapshots()).length};}
  });
  console.log('ARCHIVE_QUOTA_RESTORE',JSON.stringify(failedRestore));
  assert.ok(failedRestore.cut);assert.equal(failedRestore.cut.error,'QuotaExceededError');assert.match(failedRestore.name+' '+failedRestore.message,/QuotaExceeded|quota|space|места/i);assert.equal(failedRestore.count,1);assert.equal(failedRestore.live,true);assert.equal(failedRestore.protections,0);
  await p.evaluate(()=>removeQuotaFiller());
  await p.evaluate(()=>archive.dispose());
  console.log('PASS actual quota exhaustion during archive operations',JSON.stringify({failExport,failedRestore}));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
