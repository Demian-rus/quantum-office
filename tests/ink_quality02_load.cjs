/* 3 distinct full-size 4K PNGs; browser process RSS and serialized native adapter payload. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),{execFileSync}=require('node:child_process'),{chromium}=require('playwright');
(async()=>{
 const html=await fs.readFile('Quantum-Office.html'),server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const nativeMode=process.env.QO_NATIVE_TEST==='1';let browser,nativePage;
 if(nativeMode){
  if(process.platform!=='win32'||process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_ENVIRONMENT!=='github-hosted'||!process.env.QO_NATIVE_PID)throw Error('Native stress test must run on disposable Windows CI');
  try{const connected=await require('./task1664_cdp.cjs').connectNative('ink-quality023');browser=connected.browser;nativePage=connected.page;}catch(e){server.close();throw e;}
 }else browser=await chromium.launch();
 let interval;const samples=[];
 const rss=()=>{try{if(nativeMode){return Number(execFileSync('powershell.exe',['-NoProfile','-Command','(Get-Process quantum-office,msedgewebview2 -ErrorAction SilentlyContinue | Measure-Object WorkingSet64 -Sum).Sum'],{encoding:'utf8'}).trim())||0;}return execFileSync('ps',['-eo','pid,ppid,rss,args'],{encoding:'utf8'}).split('\n').filter(l=>/\/(?:chrome|headless_shell|chrome-headless-shell)(?: |$)/.test(l)).reduce((n,l)=>n+Number(l.trim().split(/\s+/)[2]||0),0)*1024;}catch{return null;}};
 try{
  const p=nativeMode?nativePage:await browser.newPage({viewport:{width:1450,height:1000}});
  if(nativeMode){await p.waitForFunction(()=>typeof qwOpenInk==='function'&&typeof qwBankRepository!=='undefined'&&qoNativeDesktop&&!!globalThis.__TAURI__?.core?.invoke,{},{timeout:60000});assert.equal(await p.evaluate(()=>qwBankRepository instanceof SQLiteBankRepository),true);}else await p.goto('http://127.0.0.1:'+server.address().port);
  const cdp=await p.context().newCDPSession(p);await cdp.send('Performance.enable');
  let phase='baseline';interval=setInterval(()=>samples.push({phase,rss:rss()}),nativeMode?1500:500);
  const snap=async label=>{const m=await cdp.send('Performance.getMetrics');samples.push({phase:label,rss:rss(),jsHeap:m.metrics.find(m=>m.name==='JSHeapUsedSize')?.value});};
  await snap('baseline');
  await p.exposeFunction('qoScalePhase',async name=>{phase=name;await snap(name);});
  const result=await p.evaluate(async nativeMode=>{
   await qwBankRepository.open();const binary=qwBankRepository.binaryInk===true;
   if(nativeMode&&globalThis.__TAURI__&&binary)await globalThis.__TAURI__.core.invoke('bank_binary_stage',{operation:'stats',payload:{}});
   const t=qwTask('short');t.prompt='4K synthetic benchmark';const row=await qwBankRepository.createTask({id:'load4k',subject:'physics',task:t});
   const timings={},now=()=>performance.now();await qoScalePhase('stage');let start=now();
   const entries=[];
   for(let j=0;j<3;j++){
    const c=document.createElement('canvas');c.width=3840;c.height=2160;
    const x=c.getContext('2d'),noise=x.createImageData(3840,720);let seed=1234567+j*1723;
    for(let i=0;i<noise.data.length;i+=4){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;noise.data[i]=seed>>>24;noise.data[i+1]=(seed>>>16)&255;noise.data[i+2]=(seed>>>8)&255;noise.data[i+3]=255;}
    x.fillStyle=['#ffffff','#dbeafe','#fef3c7'][j];x.fillRect(0,0,c.width,c.height);x.putImageData(noise,0,j*720);x.fillStyle='#111111';x.font='80px sans-serif';x.fillText('4K '+j,100,1800);
    const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));const e=await inkStageRasterResource(blob,{binary});
    if(e.ref.width!==3840||e.ref.height!==2160)throw Error('4K size changed');if(e.ref.size<=4500000)throw Error('4K fixture too compressible: '+e.ref.size);entries.push(e);c.width=c.height=1;
   }
   timings.stageMs=now()-start;
   let session=await qwBankRepository.readInk(row.id);const source=InkContract.condition(session.task.task);
   const objects=entries.map((e,i)=>({id:'image-'+i,tool:'image',resource:e.ref,x:10,y:15+i*70,width:100,height:56.25,rotation:0,crop:{left:0,top:0,right:1,bottom:1}}));
   const model={version:3,pages:[{id:'p',grid:true,strokes:objects}]};
   // Use actual publisher layout from the host rather than a synthetic attachment.
   await qwOpenInk({id:row.id});const frame=document.querySelector('.qw-ink-dialog iframe');
   await new Promise((resolve,reject)=>{let n=0;const timer=setInterval(()=>{if(frame.contentDocument?.querySelector('#publication')?.contentDocument?.querySelector('.ink-layer')){clearInterval(timer);resolve();}else if(++n>300){clearInterval(timer);reject(Error('Ink open timeout'));}},50);});
   frame.contentDocument.querySelector('#save').click();
   await new Promise((resolve,reject)=>{let n=0;const timer=setInterval(()=>{const msg=frame.contentDocument?.querySelector('#message')?.textContent;if(msg==='Сохранена редакция 1'){clearInterval(timer);resolve();}else if(++n>300){clearInterval(timer);reject(Error('Blank save timeout: '+msg));}},50);});
   session=await qwBankRepository.readInk(row.id);
   model.pages[0].id=session.ink.ink.pages[0].id;
   const record=await InkContract.attachment({bankId:session.bank,taskId:row.id,born:session.task.born,generation:session.task.generation},2,source,session.ink.layout,model);
   QuantumOfficeInkHost.close();
   if(binary)qwBankRepository.transportMetrics={written:0,read:0,frames:0,reused:0};
   await qoScalePhase('save');start=now();await qwBankRepository.saveInk(record,session.task.revision,session.ink.sha256,entries);timings.saveMs=now()-start;
   await qoScalePhase('read');start=now();let loaded=await qwBankRepository.readInk(row.id,{binaryResources:binary});timings.readMs=now()-start;
   const transport=binary?{...qwBankRepository.transportMetrics}:null;
   if(binary&&!loaded.resources.every(e=>inkIsBlob(e.data)))throw Error('binary editor resources required');
   if(loaded.resources.length!==3||loaded.ink.sha256!==record.sha256)throw Error('read mismatch');
   // No need to retain the decoded readback during archive operations.
   loaded=null;
   await qoScalePhase('wire-comparison');
   // Exercise the real SQLite adapter up to the Tauri invoke boundary. Transport
   // is deliberately simulated by serialization, not claimed as WebView2 IPC.
   let wireBytes=0,wireMs=0;
   if(!nativeMode){const old=globalThis.__TAURI__;
   globalThis.__TAURI__={core:{invoke:async(command,args)=>{
    if(args.operation==='open')return {storage:'SQLite'};
    if(command!=='bank_command'||args.operation!=='ink_save')throw Error('unexpected IPC');
    const begin=now(),serialized=JSON.stringify(args),decoded=JSON.parse(serialized);
    wireBytes=new TextEncoder().encode(serialized).length;wireMs=now()-begin;
    if(decoded.payload.resources.length!==3||decoded.payload.sha256!==record.sha256)throw Error('IPC payload mismatch');
    return 2;
   }}};
   try{const native=new SQLiteBankRepository();start=now();await native.saveInk(record,session.task.revision,session.ink.sha256,entries);timings.adapterMs=now()-start;}finally{globalThis.__TAURI__=old;}}
   else if(binary){wireBytes=transport.written;wireMs=null;}else{const begin=now(),serialized=JSON.stringify({operation:'ink_save',payload:{resources:entries,canonical:InkContract.canonical(record),sha256:record.sha256,revision:session.task.revision},requestId:'load4k'});wireBytes=new TextEncoder().encode(serialized).length;wireMs=now()-begin;}
   const resourceSummary=entries.map(e=>({width:e.ref.width,height:e.ref.height,bytes:e.ref.size,sha256:e.ref.sha256}));entries.length=0;
   await qoScalePhase('backup');start=now();const archive=await qwBankRepository.createVerifiedBackup();timings.backupMs=now()-start;
   const target=nativeMode?qwBankRepository:new BankRepository({dbName:'load4k-restore',normalize:qwBankNormalize,legacyStorage:{getItem(){return null;}}});
   await qoScalePhase('restore');start=now();const plan=await target.inspectRestore(archive);await target.restoreVerifiedBackup({token:plan.token,mode:nativeMode?'replace':'empty'});timings.restoreMs=now()-start;
   const restored=await target.readInk(row.id,{binaryResources:binary});if(restored.ink.sha256!==record.sha256||restored.resources.length!==3)throw Error('restore mismatch');if(!nativeMode)await target.close();
   return {nativeMode,binary,resources:resourceSummary,timings,wireBytes,wireMs,transport,archiveBytes:archive.manifest.bytes};
  },nativeMode);
  if(nativeMode&&process.env.QO_BANK_BINARY_EXPECT!==undefined)assert.equal(result.binary,process.env.QO_BANK_BINARY_EXPECT==='1','selected real transport');
  // Separate checkpoint measurement after releasing the prior backup/restore
  // working set. Uses the actual repository, including WebView2 IPC in native CI.
  phase='protected-checkpoint';await snap('protected-checkpoint-start');
  const checkpoint=await p.evaluate(async()=>{
   const row=await qwBankRepository.getTask('load4k'),main=await qwBankRepository.readInk(row.id,{binaryResources:!!qwBankRepository.compactRecovery});
   const id={bankId:main.bank,taskId:row.id,born:main.task.born,generation:main.task.generation};
   const record=await InkContract.attachment(id,main.ink.revision+1,main.ink.source,main.ink.layout,main.ink.ink);
   const data={version:1,candidate:row,baseRevision:row.revision,baseHash:await bankRecoveryBase(row),baseBank:main.bank,updatedAt:new Date().toISOString(),inkDraft:{record,resources:main.resources,previousHash:main.ink.sha256}};
   await qoScalePhase('checkpoint-write');let begin=performance.now();const token=await qwBankRepository.writeInkRecovery(row.id,data,null),writeMs=performance.now()-begin;
   await qoScalePhase('checkpoint-read');begin=performance.now();const restored=await qwBankRepository.readInkRecovery(row.id,{binaryResources:!!qwBankRepository.compactRecovery}),readMs=performance.now()-begin;
   if(restored.token!==token||restored.inkDraft.record.sha256!==record.sha256||restored.inkDraft.resources.length!==3)throw Error('4K checkpoint mismatch');
   const unchanged=await qwBankRepository.getTask(row.id);
   if(unchanged.revision!==row.revision)throw Error('checkpoint changed main record');
   let compact=null,finalToken=token;
   if(qwBankRepository.compactRecovery){
    const raw=await qwBankRepository._binaryCall('ink_recovery_read_parts',{id:row.id});
    if(raw.envelope.format!=='refs-v1')throw Error('expected compact native checkpoint');
    const next={...data,inkDraft:{...data.inkDraft,resources:main.resources.map(e=>({ref:e.ref}))}};
    const beforeBytes=qwBankRepository.transportMetrics.written;
    await qoScalePhase('checkpoint-repeat');begin=performance.now();finalToken=await qwBankRepository.writeInkRecovery(row.id,next,token);const repeatMs=performance.now()-begin;
    if(qwBankRepository.transportMetrics.written!==beforeBytes)throw Error('unchanged resource retransmitted');
    if(await qwBankRepository.writeInkRecovery(row.id,next,token).then(()=>true,()=>false))throw Error('stale compact CAS accepted');
    const verified=await qwBankRepository.readInkRecovery(row.id,{binaryResources:true});
    if(verified.token!==finalToken||verified.inkDraft.record.sha256!==record.sha256)throw Error('compact reread mismatch');
    compact={repeatMs,manifestBytes:new TextEncoder().encode(raw.envelope.body).length,repeatResourceBytes:0,cas:true};
   }
   await qwBankRepository.discardInkRecovery(row.id,finalToken);
   if(await qwBankRepository.readInkRecovery(row.id)!==null)throw Error('checkpoint discard');
   return {writeMs,readMs,resources:3,bytes:compact?compact.manifestBytes:JSON.stringify(data).length,mainRevision:row.revision,compact};
  });
  result.checkpoint=checkpoint;await snap('protected-checkpoint-complete');
  if(!nativeMode){
   phase='quota';const quotaContext=await browser.newContext(),q=await quotaContext.newPage();
   try{
    await q.goto('http://127.0.0.1:'+server.address().port);
    const qc=await quotaContext.newCDPSession(q),origin=new URL(q.url()).origin,limit=16*1024*1024;
    await qc.send('Storage.overrideQuotaForOrigin',{origin,quotaSize:limit});
    const usage=await qc.send('Storage.getUsageAndQuota',{origin});
    assert.equal(usage.overrideActive,true);assert.equal(usage.quota,limit);
    const small=await q.evaluate(async()=>{
     await qwBankRepository.open();const t=qwTask('short');t.prompt='quota fixture';const row=await qwBankRepository.createTask({id:'quota-fixture',subject:'physics',task:t});
     const main=await qwBankRepository.readInk(row.id),identity={bankId:main.bank,taskId:row.id,born:main.task.born,generation:main.task.generation};
     await qwOpenInk({id:row.id});const frame=document.querySelector('.qw-ink-dialog iframe');
     for(let i=0;i<300&&!frame.contentDocument?.querySelector('#publication')?.contentDocument?.querySelector('.ink-layer');i++)await new Promise(r=>setTimeout(r,50));
     frame.contentDocument.querySelector('#save').click();
     for(let i=0;i<300&&frame.contentDocument?.querySelector('#message')?.textContent!=='Сохранена редакция 1';i++)await new Promise(r=>setTimeout(r,50));
     const saved=await qwBankRepository.readInk(row.id);QuantumOfficeInkHost.close();
     const record=await InkContract.attachment({bankId:saved.bank,taskId:row.id,born:saved.task.born,generation:saved.task.generation},2,saved.ink.source,saved.ink.layout,saved.ink.ink);
     const current=await qwBankRepository.getTask(row.id),data={version:1,candidate:current,baseRevision:current.revision,baseHash:await bankRecoveryBase(current),baseBank:saved.bank,updatedAt:new Date().toISOString(),inkDraft:{record,resources:[],previousHash:saved.ink.sha256}};
     return {token:await qwBankRepository.writeInkRecovery(row.id,data,null),revision:current.revision};
    });
    const quota=await q.evaluate(async({token})=>{
     const old=await qwBankRepository.readInkRecovery('quota-fixture'),main=await qwBankRepository.readInk('quota-fixture'),entries=[];
     // Original 4K PNG fixture: three distinct incompressible resources,
     // new assets exist only in the proposed checkpoint, not the bank.
     for(let j=0;j<3;j++){
      const c=document.createElement('canvas');c.width=3840;c.height=2160;
      const x=c.getContext('2d'),noise=x.createImageData(3840,720);let seed=1234567+j*1723;
      for(let i=0;i<noise.data.length;i+=4){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;noise.data[i]=seed>>>24;noise.data[i+1]=(seed>>>16)&255;noise.data[i+2]=(seed>>>8)&255;noise.data[i+3]=255;}
      x.fillStyle=['#ffffff','#dbeafe','#fef3c7'][j];x.fillRect(0,0,c.width,c.height);x.putImageData(noise,0,j*720);x.fillStyle='#111111';x.font='80px sans-serif';x.fillText('4K '+j,100,1800);
      entries.push(await inkStageRasterResource(await new Promise(resolve=>c.toBlob(resolve,'image/png'))));c.width=c.height=1;
     }
     const model={version:3,pages:[{...main.ink.ink.pages[0],strokes:entries.map((e,i)=>({id:'quota-img-'+i,tool:'image',resource:e.ref,x:10,y:15+i*70,width:100,height:56.25,rotation:0,crop:{left:0,top:0,right:1,bottom:1}}))}]};
     const identity={bankId:main.bank,taskId:main.task.id,born:main.task.born,generation:main.task.generation};
     const record=await InkContract.attachment(identity,main.ink.revision+1,main.ink.source,main.ink.layout,model);
     try{await qwBankRepository.writeInkRecovery('quota-fixture',{...old,inkDraft:{record,resources:entries,previousHash:main.ink.sha256}},token);return {accepted:true};}
     catch(e){return {accepted:false,name:e.name,message:e.message};}
    },small);
    assert.equal(quota.accepted,false,'origin quota must reject large replacement');assert.match(quota.name+' '+quota.message,/quota/i);
    const preserved=await q.evaluate(async()=>{const r=await qwBankRepository.readInkRecovery('quota-fixture'),info=(await qwBankRepository.listInkRecoveries()).find(x=>x.id==='quota-fixture');return {token:r.token,index:info.token,resources:r.inkDraft.resources.length,revision:(await qwBankRepository.getTask('quota-fixture')).revision};});
    assert.equal(preserved.token,small.token);assert.equal(preserved.index,small.token);assert.equal(preserved.resources,0);assert.equal(preserved.revision,small.revision);
    result.quota={...quota,limit,usageBefore:usage.usage,preserved:true};
   }finally{await quotaContext.close();}
  }
  if(nativeMode){
   phase='editor-open';await snap(phase);
   await p.evaluate(()=>qwOpenInk({id:'load4k'}));const f=p.frameLocator('dialog.qw-ink-dialog iframe'),images=f.frameLocator('#publication').locator('[data-ink-image]');
   await images.first().waitFor({state:'attached',timeout:60000});assert.equal(await images.count(),3);
   const urls=await images.locator('image').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')));
   if(result.binary)assert.ok(urls.length===3&&urls.every(v=>v.startsWith('blob:')),'actual editor must render immutable Blob URLs');
   await f.locator('#select').click();await f.locator('#image-file').waitFor({state:'visible'}).catch(async e=>{console.error('Native Ink properties',await f.locator('body').evaluate(b=>({width:innerWidth,tool:b.querySelector('#select')?.getAttribute('aria-pressed'),folded:b.querySelector('#properties')?.className,optionsHidden:b.querySelector('#options')?.hidden,insertHidden:b.querySelector('#image-insert')?.hidden,hostImages:!!parent.QuantumOfficeInkHost?.images})));throw e;});await f.locator('#zoom').selectOption('4');
   await f.locator('#back').click();await p.locator('.qw-ink-dialog').waitFor({state:'detached'});
   if(result.binary){
    const released=await p.evaluate(async urls=>(await Promise.all(urls.map(url=>fetch(url).then(()=>false,()=>true)))).every(Boolean),urls);
    assert.ok(released,'editor object URLs must be released on close');
    result.blobEditor={images:3,objectUrlsReleased:true};
   }
   // Real native editor and atomic task+ink create through WebView2, not mocked IPC.
   await p.evaluate(()=>{route('work');return qwBankEdit(null);});
   await p.locator('[data-bank-source]').click();await p.locator('[data-bank-task-field=prompt]').fill('Native unified Ink draft');
   await p.locator('[data-bank-tab=comment]').click();
   const embedded=p.frameLocator('.qw-ink-embedded iframe'),layer=embedded.frameLocator('#publication').locator('.ink-layer').first();
   await layer.waitFor({timeout:60000});assert.equal(await embedded.locator('#save').isVisible(),false);
   await embedded.locator('#zoom').selectOption('0.75');
   const b=await layer.boundingBox();await p.mouse.move(b.x+b.width*.12,b.y+b.height*.25);await p.mouse.down();await p.mouse.move(b.x+b.width*.22,b.y+b.height*.28,{steps:6});await p.mouse.up();
   assert.equal(await embedded.frameLocator('#publication').locator('[data-stroke]').count(),1);
   assert.equal(await p.evaluate(async()=> (await qwBankRepository.getStatistics()).count),1);
   await p.locator('[data-bank-tab=answer]').click();await p.locator('[data-bank-task-field=answer]').fill('Native answer retained');
   // Capture the exact pending ID and model before save, not the asynchronous
   // metadata cache (which can still contain the old catalogue after close).
   const pending=await p.evaluate(()=>QuantumOfficeInkHost.captureRecovery());
   assert.ok(pending?.record?.taskId);
   await p.locator('[data-qw-action=bank-edit-save]').click();
   await p.locator('.qw-ink-embedded iframe').waitFor({state:'detached'});
   const persisted=await p.evaluate(async id=>{
    const row=await qwBankRepository.getTask(id),stats=await qwBankRepository.getStatistics();
    if(!row)return {row:null,count:stats.count};
    return {row,count:stats.count,unified:await qwBankRepository.readInk(id)};
   },pending.record.taskId);
   assert.ok(persisted.row,'SQLite must contain the exact newly created task');
   assert.equal(persisted.count,2);const unified=persisted.unified;
   assert.equal(unified.task.task.prompt,'Native unified Ink draft');assert.equal(unified.task.task.answer,'Native answer retained');assert.equal(unified.task.revision,1);assert.equal(unified.ink.revision,1);assert.equal(unified.ink.ink.pages[0].strokes.length,1);
   assert.equal(unified.ink.sha256,pending.record.sha256);assert.deepEqual(unified.ink.ink,pending.record.ink);
   // Reopen via the real native editor and ensure the manuscript is present.
   await p.waitForSelector('#qw-bank-list');
   await p.evaluate(id=>qwBankEdit(id,null,{},null,'comment'),pending.record.taskId);
   await layer.waitFor({timeout:60000});
   assert.equal(await embedded.frameLocator('#publication').locator('[data-stroke]').count(),1);
   await p.locator('[data-qw-action=bank-edit-back]').click();await p.locator('.qw-ink-embedded iframe').waitFor({state:'detached'});
   result.unifiedNativeSave=true;
  }
  phase='complete';await snap('complete');
  const phasePeaks={};for(const s of samples)phasePeaks[s.phase]=Math.max(phasePeaks[s.phase]||0,s.rss||0);
  result.memory={samples,phasePeaks,peakBrowserRssBytes:Math.max(...samples.map(s=>s.rss||0)),baselineRssBytes:samples[0].rss};
  assert.equal(result.resources.length,3);assert.ok(result.resources.every(r=>r.bytes>4_500_000));
  await fs.mkdir('evidence/ink-quality02',{recursive:true});await fs.writeFile('evidence/ink-quality02/'+(nativeMode?'native-load.json':'load.json'),JSON.stringify(result,null,2));console.log(nativeMode?'PASS actual WebView2 IPC and SQLite 4K':'PASS 4K browser and serialized adapter payload',JSON.stringify({...result,memory:{peakBrowserRssBytes:result.memory.peakBrowserRssBytes,baselineRssBytes:result.memory.baselineRssBytes,phasePeaks:result.memory.phasePeaks}}));
 }finally{clearInterval(interval);await browser.close().catch(()=>{});server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
