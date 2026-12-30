/* Addressed native Ink memory profile. Only disposable Windows CI. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),{execFileSync}=require('node:child_process');
(async()=>{
 if(process.platform!=='win32'||process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_ENVIRONMENT!=='github-hosted'||!process.env.QO_NATIVE_PID)throw Error('Disposable native CI only');
 const prepare=process.argv.includes('--prepare'),{browser,page:p}=await require('./task1664_cdp.cjs').connectNative(prepare?'storage-scale01b-memory-seed':'storage-scale01b-memory');
 p.setDefaultTimeout(60000);const out='evidence/storage-scale01b';
 try{
  await p.waitForFunction(()=>typeof qwOpenInk==='function'&&typeof qwBankRepository!=='undefined'&&qoNativeDesktop);
  if(prepare){
   const fixture=await p.evaluate(async()=>{
    await qwBankRepository.open();const binary=qwBankRepository.binaryInk===true;
    const t=qwTask('short');t.prompt='Second synthetic 4K memory fixture';
    const row=await qwBankRepository.createTask({id:'memory-second',subject:'physics',task:t});
    const entries=[];
    for(let j=0;j<3;j++){
     const c=document.createElement('canvas');c.width=3840;c.height=2160;
     const x=c.getContext('2d'),noise=x.createImageData(3840,720);let seed=87654321+j*1733;
     for(let i=0;i<noise.data.length;i+=4){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;noise.data[i]=seed>>>24;noise.data[i+1]=(seed>>>16)&255;noise.data[i+2]=(seed>>>8)&255;noise.data[i+3]=255;}
     x.fillStyle=['#ffffff','#dbeafe','#fef3c7'][j];x.fillRect(0,0,c.width,c.height);x.putImageData(noise,0,j*720);
     const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));const e=await inkStageRasterResource(blob,{binary});
     if(e.ref.width!==3840||e.ref.height!==2160||e.ref.size<=4500000)throw Error('Invalid full-size memory fixture');
     entries.push(e);c.width=c.height=1;
    }
    await qwOpenInk({id:row.id});const frame=document.querySelector('.qw-ink-dialog iframe');
    const wait=async test=>{for(let i=0;i<300;i++){if(test())return;await new Promise(r=>setTimeout(r,50));}throw Error('Seed editor timeout');};
    await wait(()=>frame.contentDocument?.querySelector('#publication')?.contentDocument?.querySelector('.ink-layer'));
    frame.contentDocument.querySelector('#save').click();
    await wait(()=>frame.contentDocument?.querySelector('#message')?.textContent==='Сохранена редакция 1');
    const session=await qwBankRepository.readInk(row.id);
    const model={version:3,pages:[{id:session.ink.ink.pages[0].id,grid:true,strokes:entries.map((e,i)=>({id:'memory-image-'+i,tool:'image',resource:e.ref,x:10,y:15+i*70,width:100,height:56.25,rotation:0,crop:{left:0,top:0,right:1,bottom:1}}))}]};
    const attachment=await InkContract.attachment({bankId:session.bank,taskId:row.id,born:session.task.born,generation:session.task.generation},2,InkContract.condition(session.task.task),session.ink.layout,model);
    QuantumOfficeInkHost.close();await qwBankRepository.saveInk(attachment,session.task.revision,session.ink.sha256,entries);
    return {binary,resources:entries.map(e=>({sha256:e.ref.sha256,width:e.ref.width,height:e.ref.height,bytes:e.ref.size}))};
   });
   await fs.mkdir(out,{recursive:true});await fs.writeFile(out+'/memory-fixture.json',JSON.stringify(fixture,null,2));console.log('MEMORY_FIXTURE',JSON.stringify(fixture));return;
  }
  assert.notEqual(process.env.QO_NATIVE_PID,process.env.QO_PRIOR_NATIVE_PID,'fresh native process must have a different PID');
  const cdp=await p.context().newCDPSession(p);await cdp.send('Performance.enable');
  const sleep=ms=>new Promise(r=>setTimeout(r,ms)),samples=[],cycles=[];
  const rss=()=>Number(execFileSync('powershell.exe',['-NoProfile','-Command','(Get-Process quantum-office,msedgewebview2 -ErrorAction SilentlyContinue | Measure-Object WorkingSet64 -Sum).Sum'],{encoding:'utf8'}).trim())||0;
  let phase='startup',interval=setInterval(()=>samples.push({phase,at:Date.now(),rssBytes:rss(),sample:'interval'}),1000);
  const optional=async(method)=>{try{return await cdp.send(method);}catch{return null;}};
  async function snapshot(label){
   phase=label;
   const perf=await cdp.send('Performance.getMetrics'),heap=await optional('Runtime.getHeapUsage'),dom=await optional('Memory.getDOMCounters');
   const row={phase:label,at:Date.now(),rssBytes:rss(),jsHeapUsedBytes:perf.metrics.find(m=>m.name==='JSHeapUsedSize')?.value??null,heap,dom};
   samples.push(row);return row;
  }
  const f=p.frameLocator('dialog.qw-ink-dialog iframe'),sheet=f.frameLocator('#publication'),images=sheet.locator('[data-ink-image]');
  const binary=await p.evaluate(async()=>{await qwBankRepository.open();return qwBankRepository.binaryInk===true;});
  assert.equal(binary,process.env.QO_BANK_BINARY_EXPECT==='1');
  async function cycle(id,label,history=false){
   const before=await snapshot(label+'-before'),start=performance.now();phase=label+'-opening';
   await p.evaluate(id=>qwOpenInk({id}),id);
   await images.first().waitFor({state:'attached'});assert.equal(await images.count(),3);
   await images.first().evaluate(async el=>{await el.ownerDocument.fonts.ready;await new Promise(r=>el.ownerDocument.defaultView.requestAnimationFrame(()=>el.ownerDocument.defaultView.requestAnimationFrame(r)));});
   const opened=await snapshot(label+'-open'),openMs=performance.now()-start;
   const urls=await images.locator('image').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')));
   if(binary)assert.ok(urls.length===3&&urls.every(v=>v.startsWith('blob:')));
   let historyResult=null;
   if(history){
    const layer=sheet.locator('.ink-layer').first(),b=await layer.boundingBox();
    await f.locator('#marker').click();await p.mouse.move(b.x+b.width*.12,b.y+b.height*.25);await p.mouse.down();await p.mouse.move(b.x+b.width*.22,b.y+b.height*.28,{steps:6});await p.mouse.up();
    const drawn=await snapshot(label+'-history-draw');
    await f.locator('#undo').click();assert.equal(await images.count(),3);const undone=await snapshot(label+'-history-undo');
    await f.locator('#redo').click();assert.equal(await images.count(),3);const redone=await snapshot(label+'-history-redo');
    await f.locator('#undo').click();historyResult={drawn,undone,redone};
   }
   phase=label+'-closing';await p.evaluate(()=>QuantumOfficeInkHost.close());await p.locator('.qw-ink-dialog').waitFor({state:'detached'});
   const closed=await snapshot(label+'-closed');
   if(binary)assert.ok(await p.evaluate(async urls=>(await Promise.all(urls.map(url=>fetch(url).then(()=>false,()=>true)))).every(Boolean),urls),'object URLs revoked');
   await sleep(1200);const settled=await snapshot(label+'-settled');
   await optional('HeapProfiler.collectGarbage');const afterGC=await snapshot(label+'-after-explicit-gc');
   cycles.push({id,label,openMs,before,opened,closed,settled,afterGC,history:historyResult,objectUrlsRevoked:binary?true:null});
  }
  try{
   await snapshot('fresh-process-baseline');
   for(let i=0;i<12;i++)await cycle('load4k','same-'+i,i===1||i===11);
   for(let i=0;i<12;i++)await cycle(i%2?'load4k':'memory-second','alternating-'+i,i===11);
   await snapshot('before-backup-restore');phase='backup-restore';
   const archive=await p.evaluate(async()=>{
    const archive=await qwBankRepository.createVerifiedBackup();const plan=await qwBankRepository.inspectRestore(archive);
    await qwBankRepository.restoreVerifiedBackup({token:plan.token,mode:'replace'});return {bytes:archive.manifest.bytes,count:archive.count};
   });
   await snapshot('after-backup-restore');await cycle('load4k','after-backup-restore');
   const diagnostics={
    heap:await optional('Runtime.getHeapUsage'),
    dom:await optional('Memory.getDOMCounters'),
    detachedNodes:await optional('DOM.getDetachedDomNodes'),
    parent:await p.evaluate(()=>({inkDialogs:document.querySelectorAll('.qw-ink-dialog').length,inkFrames:document.querySelectorAll('.qw-ink-dialog iframe').length}))
   };
   let zip=null;
   // Exercise the new adapter/IPC path and the actual editor after restore.
   // The existing legacy roundtrip above is intentionally retained.
   if(binary){
    zip=await p.evaluate(async()=>{
     const repo=qwBankRepository,now=()=>performance.now(),timings={};
     const row=await repo.getTask('load4k'),main=await repo.readInk(row.id,{binaryResources:true});
     const identity={bankId:main.bank,taskId:row.id,born:main.task.born,generation:main.task.generation};
     const record=await InkContract.attachment(identity,main.ink.revision+1,main.ink.source,main.ink.layout,main.ink.ink);
     const data={version:1,candidate:row,baseRevision:row.revision,baseHash:await bankRecoveryBase(row),baseBank:main.bank,updatedAt:new Date().toISOString(),inkDraft:{record,resources:main.resources,previousHash:main.ink.sha256}};
     const existing=await repo.readInkRecovery(row.id,{binaryResources:true});
     if(existing)throw Error('Unexpected existing synthetic recovery draft');
     const token=await repo.writeInkRecovery(row.id,data,null);
     const name='native-webview2.qbank.zip';
     const stale=new SQLiteBankRepository({normalize:qwBankNormalize});await stale.open();
     try{
      let start=now();const exported=await repo.exportZip64(name);timings.exportMs=now()-start;
      if(!exported.verified||!exported.bytes)throw Error('ZIP export was not verified');
      if(await repo.exportZip64(name).then(()=>true,()=>false))throw Error('ZIP overwrite accepted');
      await repo.discardInkRecovery(row.id,token);
      const add=async id=>{const task=qwTask('short');task.prompt='Synthetic post archive '+id;return repo.createTask({id,subject:'physics',task});};
      await add('zip-live-only');
      start=now();let inspection=await repo.verifyZip64(name);timings.verifyMs=now()-start;
      if(!inspection.verified)throw Error('ZIP inspection not verified');
      await add('zip-conflict');
      if(await repo.restoreZip64(name,inspection).then(()=>true,()=>false))throw Error('Stale inspection accepted');
      if(!(await repo.getTask('zip-conflict')))throw Error('Failed restore changed live bank');
      inspection=await repo.verifyZip64(name);start=now();const restored=await repo.restoreZip64(name,inspection);timings.restoreMs=now()-start;
      if(!restored.restored||!restored.protectiveSnapshot)throw Error('Missing protective snapshot');
      if(await repo.getTask('zip-live-only')||await repo.getTask('zip-conflict'))throw Error('Restored bank includes post archive changes');
      if(await stale.getTask(row.id).then(()=>true,()=>false))throw Error('Stale repository epoch accepted');
      const finalRow=await repo.getTask(row.id),finalInk=await repo.readInk(row.id,{binaryResources:true}),finalDraft=await repo.readInkRecovery(row.id,{binaryResources:true});
      if(finalRow.bankNumber!==row.bankNumber||finalInk.ink.sha256!==main.ink.sha256||finalDraft?.token!==token||finalDraft.inkDraft.record.sha256!==record.sha256)throw Error('ZIP roundtrip identity mismatch');
      if(finalInk.resources.length!==3||!finalInk.resources.every(e=>inkIsBlob(e.data))||finalDraft.inkDraft.resources.length!==3)throw Error('Restored resource set mismatch');
      const before=main.resources.map(e=>e.ref.sha256).sort().join(','),after=finalInk.resources.map(e=>e.ref.sha256).sort().join(',');
      if(before!==after)throw Error('Restored resource hashes differ');
      await repo.discardInkRecovery(row.id,token);
      return {bytes:exported.bytes,manifest:exported.manifest,timings,protectiveSnapshot:restored.protectiveSnapshot,conflictRejected:true,staleEpochRejected:true,draftRestored:true,resourceHashes:after.split(',')};
     }finally{await stale.close();}
    });
    await cycle('load4k','after-zip64-restore');
    zip.editorReopened=true;
    await fs.writeFile(out+'/native-zip64.json',JSON.stringify(zip,null,2));console.log('PASS native WebView2 ZIP64',JSON.stringify(zip));
   }
   const fixture=JSON.parse(await fs.readFile(out+'/memory-fixture.json','utf8')),report={binary,nativePid:process.env.QO_NATIVE_PID,priorNativePid:process.env.QO_PRIOR_NATIVE_PID,fixture,archive,zip,diagnostics,cycles,samples,method:'Whole runner application/WebView2 working-set sum; CDP renderer heap/backingStorageSize where supported, DOM counters. Explicit GC separated from natural settling; no forced image downsampling.'};
   await fs.writeFile(out+'/native-memory.json',JSON.stringify(report,null,2));
   console.log('PASS addressed native Ink memory',JSON.stringify({binary,cycles:cycles.map(c=>({id:c.id,label:c.label,openMs:c.openMs,before:c.before.rssBytes,opened:c.opened.rssBytes,settled:c.settled.rssBytes,afterGC:c.afterGC.rssBytes,objectUrlsRevoked:c.objectUrlsRevoked})),archive}));
  }finally{clearInterval(interval);}
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
