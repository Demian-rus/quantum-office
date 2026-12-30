/* Real quota failures after preflight, bounded archive IO and file://. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path'),os=require('node:os'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
(async()=>{
 const html=await fs.readFile('Quantum-Office.html'),server=http.createServer((q,s)=>{s.setHeader('Content-Type','text/html; charset=utf-8');s.end(html);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const mode=process.argv.includes('--quota-export')?'export':process.argv.includes('--quota-restore')?'restore':'normal';
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'qo-archive-quota-')),origin='http://127.0.0.1:'+server.address().port;
 const launch=()=>chromium.launchPersistentContext(profile,{headless:true});
 let c,p,cdp;const quotaSize=mode==='normal'?2*1024**3:1024**3;
 async function open(){c=await launch();p=await c.newPage();await p.goto(origin);cdp=await c.newCDPSession(p);await cdp.send('Storage.overrideQuotaForOrigin',{origin,quotaSize});}
 try{
  await open();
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
   const make=name=>new BankRepository({dbName:name,experimentalCompactRecovery:true,normalize:qwBankNormalize,legacyStorage:{getItem(){return null;}}});
   globalThis.source=make('qo-scale-compact-quota-source');globalThis.target=make('qo-scale-compact-quota-target');await source.open();await target.open();
   const add=async(repo,id)=>{const task=qwTask('short');task.prompt='Synthetic archive load '+id;return repo.createTask({id,subject:'physics',task});};
   const live=await add(target,'live');let rawBytes=0;
   const session=await target.readInk(live.id),identity={bankId:session.bank,taskId:live.id,born:session.task.born,generation:session.task.generation};
   const record=await InkContract.attachment(identity,1,InkContract.condition(session.task.task),[{cssHash:'0'.repeat(64),markup:'synthetic quota draft',boxes:[],lines:[]}],{version:3,pages:[{id:'p',grid:true,strokes:[]}]});
   globalThis.draftToken=await target.writeInkRecovery(live.id,{version:1,candidate:live,baseRevision:live.revision,baseHash:await bankRecoveryBase(live),baseBank:null,updatedAt:new Date().toISOString(),inkDraft:{record,resources:[],previousHash:null}},null);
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
   const t=performance.now();globalThis.archive=await source.exportZip64();return {name:archive.name,bytes:archive.bytes,rawBytes,exportMs:performance.now()-t,draftToken};
  });
  assert.ok(result.bytes>100*1024**2,'substantial real archive required');console.log('PASS >100MiB actual OPFS archive export',JSON.stringify(result));
  if(mode==='normal'){
  const restored=await p.evaluate(async()=>{
   const t=performance.now(),plan=await target.verifyZip64(archive.file),verifyMs=performance.now()-t,start=performance.now(),out=await target.restoreZip64(archive.file,plan),restoreMs=performance.now()-start;
   const ink=await target.readInk('load-3');await archive.dispose();
   return {verified:out.verified,count:(await target.getStatistics()).count,resources:ink.resources.length,verifyMs,restoreMs};
  });
  assert.equal(restored.verified,true);assert.equal(restored.count,4);assert.equal(restored.resources,3);
  console.log('PASS >100MiB complete browser ZIP64 roundtrip',JSON.stringify({result,restored}));
  const file=await c.newPage();await file.goto(pathToFileURL(path.resolve('Quantum-Office-Archive-Trial.html')).href);
  const local=await file.evaluate(async()=>{
   try{await qwBankRepository.open();const t=qwTask('short');t.prompt='Synthetic file protocol';await qwBankRepository.createTask({id:'file-protocol',subject:'physics',task:t});const a=await qwBankRepository.exportZip64();const p=await qwBankRepository.verifyZip64(a.file);await a.dispose();return {supported:p.verified};}
   catch(e){return {supported:false,code:e.code,name:e.name,message:e.message};}
  });
  assert.ok(local.supported||local.message,'file protocol outcome must be explicit');console.log('FILE_PROTOCOL_RESULT',JSON.stringify(local));
   return;
  }
  // Each mode gets a fresh persistent profile. Release the successful
  // source export before faulting another export; for restore keep it.
  if(mode==='export')await p.evaluate(()=>archive.dispose());
  else await p.evaluate(async()=>{globalThis.inspection=await target.verifyZip64(archive.file);});
  const failed=await p.evaluate(async mode=>{
   let cut=null,returned=false;
   const onCheckpoint=async(stage,info)=>{
    // On the last OPFS raster the remaining write is immediately after
    // the real space guard. For IDB fill immediately before an asset put.
    if(!cut&&(mode==='export'?stage==='zip-raster-write'&&info.index===12:stage==='candidate-raster-write'))cut=await fillArchiveQuota();
   };
   try{
    if(mode==='export')await source.exportZip64({onCheckpoint});
    else await target.restoreZip64(archive.file,inspection,{onCheckpoint});
    returned=true;
   }catch(e){return {cut,name:e.name,code:e.code,message:e.message,writeStage:e.archiveWriteStage,cleanupError:e.archiveCleanupError};}
   return {cut,returned};
  },mode);
  console.log('ARCHIVE_QUOTA_FAILURE',JSON.stringify({mode,failed}));
  assert.equal(failed.cut?.error,'QuotaExceededError');assert.notEqual(failed.returned,true);
  assert.match(failed.writeStage||'',mode==='export'?/^opfs-/:/^idb-raster$/);
  assert.match(failed.name+' '+failed.message,/QuotaExceeded|quota|space|disk|места/i);
  const old=await p.evaluate(async()=>{
   await target.close();await target.open();
   return {live:!!await target.getTask('live'),count:(await target.getStatistics()).count,draft:(await target.readInkRecovery('live'))?.token,protective:(await target.listProtectiveSnapshots()).length,sourceCount:(await source.getStatistics()).count,temp:await source.listArchiveTemporaryFiles(),detached:await target.listDetachedArchiveCandidates()};
  });
  assert.equal(old.live,true);assert.equal(old.count,1);assert.equal(old.draft,result.draftToken);assert.equal(old.protective,0);assert.equal(old.sourceCount,4);
  await p.evaluate(()=>removeQuotaFiller());
  // Chromium may keep quota usage cached even after deleteDatabase ACK.
  // Restart the actual persistent profile, not a clean replacement.
  await c.close();c=null;await open();
  const recovered=await p.evaluate(async({mode,name})=>{
   const make=name=>new BankRepository({dbName:name,experimentalCompactRecovery:true,normalize:qwBankNormalize,legacyStorage:{getItem(){return null;}}});
   const source=make('qo-scale-compact-quota-source'),target=make('qo-scale-compact-quota-target');await source.open();await target.open();
   const before=await navigator.storage.estimate(),draft=(await target.readInkRecovery('live'))?.token;
   let final,restored;
   if(mode==='export'){const a=await source.exportZip64();final=a.bytes;await a.dispose();}
   else{
    const file=await source.openArchiveTemporaryFile(name),plan=await target.verifyZip64(file),out=await target.restoreZip64(file,plan);
    restored=out.verified;final=(await target.getStatistics()).count;
    const protections=await target.listProtectiveSnapshots(),d=await target.readProtectiveDraft(protections[0].name,'live');
    if(d.token!==draft)throw Error('protected draft changed');
    await source.removeArchiveTemporaryFile(name,{confirmed:true});
   }
   return {before,draft,final,restored,sourceCount:(await source.getStatistics()).count};
  },{mode,name:result.name});
  assert.equal(recovered.draft,result.draftToken);assert.equal(recovered.sourceCount,4);
  if(mode==='export')assert.equal(recovered.final,result.bytes);
  else{assert.equal(recovered.final,4);assert.equal(recovered.restored,true);}
  console.log('PASS actual archive write quota, preserved draft and same-profile retry',JSON.stringify({mode,old,recovered}));
 }finally{await c?.close();server.close();await fs.rm(profile,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
