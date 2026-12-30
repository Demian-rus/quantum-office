/* Actual existing bank stores, opt-in v6 in a disposable browser context. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),{chromium}=require('playwright');
(async()=>{
 const html=await fs.readFile('Quantum-Office.html'),server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const browser=await chromium.launch();
 try{
  const ctx=await browser.newContext(),p=await ctx.newPage();await p.goto('http://127.0.0.1:'+server.address().port);
  const cdp=await ctx.newCDPSession(p),origin=new URL(p.url()).origin,quotaSize=40*1024*1024;
  await cdp.send('Storage.overrideQuotaForOrigin',{origin,quotaSize});
  const quota=await cdp.send('Storage.getUsageAndQuota',{origin});assert.equal(quota.overrideActive,true);
  const report=await p.evaluate(async()=>{
   const check=(v,m)=>{if(!v)throw Error(m);};
   const options={dbName:'qo-scale-compact-'+crypto.randomUUID(),experimentalCompactRecovery:true,normalize:qwBankNormalize,legacyStorage:{getItem(){return null;}}};
   let repo=new BankRepository({...options,experimentalCompactRecovery:false});await repo.open();
   const task=qwTask('short');task.prompt='Synthetic compact checkpoint';const row=await repo.createTask({id:'compact',subject:'physics',task});
   const session=await repo.readInk(row.id),identity={bankId:session.bank,taskId:row.id,born:session.task.born,generation:session.task.generation};
   const source=InkContract.condition(session.task.task),layout=[{cssHash:'0'.repeat(64),markup:'synthetic only',boxes:[],lines:[]}],entries=[];
   async function images(start,count){const out=[];for(let j=start;j<start+count;j++){
    const c=document.createElement('canvas');c.width=3840;c.height=2160;
    const x=c.getContext('2d'),noise=x.createImageData(3840,720);let seed=1234567+j*1723;
    for(let i=0;i<noise.data.length;i+=4){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;noise.data[i]=seed>>>24;noise.data[i+1]=(seed>>>16)&255;noise.data[i+2]=(seed>>>8)&255;noise.data[i+3]=255;}
    x.fillStyle='white';x.fillRect(0,0,c.width,c.height);x.putImageData(noise,0,j%3*720);out.push(await inkStageRasterResource(await new Promise(r=>c.toBlob(r,'image/png'))));c.width=c.height=1;
   }return out;}
   entries.push(...await images(0,3));
   const objects=entries.map((e,i)=>({id:'image-'+i,tool:'image',resource:e.ref,x:10,y:15+i*70,width:100,height:56.25,rotation:0,crop:{left:0,top:0,right:1,bottom:1}}));
   const model={version:3,pages:[{id:'p',grid:true,strokes:objects}]};
   const data={version:1,candidate:row,baseRevision:row.revision,baseHash:await bankRecoveryBase(row),baseBank:null,updatedAt:new Date().toISOString(),inkDraft:{record:await InkContract.attachment(identity,1,source,layout,model),resources:entries,previousHash:null}};
   const legacyBytes=JSON.stringify(data).length;
   const oldModel={version:3,pages:[{...model.pages[0],strokes:[]}]};
   const legacy={...data,inkDraft:{...data.inkDraft,record:await InkContract.attachment(identity,1,source,layout,oldModel),resources:[]}};
   const legacyToken=await repo.writeInkRecovery(row.id,legacy,null);
   await repo.close();repo=new BankRepository(options);await repo.open();
   check(repo._db().version===6,'v5 to v6 migration');
   const migrated=await repo.readInkRecovery(row.id);check(migrated.token===legacyToken&&migrated.inkDraft.record.sha256===legacy.inkDraft.record.sha256,'inline checkpoint unchanged');
   const peer=new BankRepository(options);await peer.open();
   let t=performance.now(),first=await repo.writeInkRecovery(row.id,data,legacyToken),firstMs=performance.now()-t;
   const firstEnvelope=(await repo._meta('inkRecovery:'+row.id)).value;
   check(firstEnvelope.format==='refs-v1'&&firstEnvelope.body.length<legacyBytes/100,'compact manifest');
   const edited={...model,pages:[{...model.pages[0],strokes:[...objects,{id:'pen',tool:'pen',profile:'adaptive-pen-v1',color:'#000000',widthMm:.6,captureScale:1,points:[[15,20],[30,22]]}]}]};
   const next={...data,inkDraft:{...data.inkDraft,record:await InkContract.attachment(identity,1,source,layout,edited),resources:entries.map(e=>({ref:e.ref}))}};
   t=performance.now();const second=await repo.writeInkRecovery(row.id,next,first),secondMs=performance.now()-t;
   const conflict=await peer.writeInkRecovery(row.id,next,first).then(()=>false,()=>true);check(conflict,'stale window must lose CAS');
   const before=await repo.assetDiagnostics({clean:true});check(before.deleted===0&&before.count===3,'GC retains draft-only images');
   // Reopen without editor memory; actual durable bytes reconstructed from
   // the existing bank assets store and independently validated.
   await repo.close();repo=new BankRepository(options);await repo.open();
   t=performance.now();const restored=await repo.readInkRecovery(row.id),readMs=performance.now()-t;
   check(restored.token===second&&restored.inkDraft.record.sha256===next.inkDraft.record.sha256&&restored.inkDraft.resources.every(e=>entries.some(x=>x.ref.key===e.ref.key&&x.data===e.data)),'reopen mismatch');
   const extra=await images(3,2),all=[...entries,...extra];
   const large={...edited,pages:[{...edited.pages[0],strokes:[...edited.pages[0].strokes,...extra.map((e,i)=>({id:'extra-'+i,tool:'image',resource:e.ref,x:10,y:10,width:100,height:56.25,rotation:0,crop:{left:0,top:0,right:1,bottom:1}}))]}]};
   let error;try{await repo.writeInkRecovery(row.id,{...next,inkDraft:{...next.inkDraft,record:await InkContract.attachment(identity,1,source,layout,large),resources:[...entries.map(e=>({ref:e.ref})),...extra]}},second);}catch(e){error=e;}
   check(error?.name==='QuotaExceededError','actual quota rejection required: '+error?.name);
   check((await repo.readInkRecovery(row.id)).token===second,'quota preserves ACK');
   check((await repo.assetDiagnostics()).count===3,'quota rollback resources');
   // Replace the bank with a different verified archive, while retaining
   // protected resources and the exact compact checkpoint. Test abort first.
   const replacement=new BankRepository({dbName:'qo-scale-replacement-'+crypto.randomUUID(),normalize:qwBankNormalize,legacyStorage:{getItem(){return null;}}});
   await replacement.open();const other=qwTask('short');other.prompt='Replacement bank';await replacement.createTask({id:'replacement',subject:'physics',task:other});
   const archive=await replacement.createVerifiedBackup();await replacement.close();
   let plan=await repo.inspectRestore(archive);
   const rejected=await repo.restoreVerifiedBackup({token:plan.token,mode:'replace',_injectAfterWrites:1}).then(()=>false,()=>true);
   check(rejected&&await repo.getTask(row.id)&&(await repo.readInkRecovery(row.id)).token===second,'rollback preserves bank and draft');
   plan=await repo.inspectRestore(archive);await repo.restoreVerifiedBackup({token:plan.token,mode:'replace'});
   check(!(await repo.getTask(row.id))&&await repo.getTask('replacement'),'actual replacement');
   const afterRestore=await repo.readInkRecovery(row.id);
   check(afterRestore.token===second&&afterRestore.inkDraft.record.sha256===next.inkDraft.record.sha256&&afterRestore.inkDraft.resources.length===3,'restore preserves detached draft');
   const finalEnvelope=(await repo._meta('inkRecovery:'+row.id)).value;
   // Old v5 readers must be blocked by IDB version, not accidentally GC
   // compact assets which they do not recognize.
   const old=new BankRepository({...options,experimentalCompactRecovery:false});
   check(await old.open().then(()=>false,e=>e.name==='VersionError'),'legacy reader gate');
   await repo.discardInkRecovery(row.id,second);const cleaned=await repo.assetDiagnostics({clean:true});check(cleaned.deleted===3,'discard permits GC');
   await peer.close();await repo.close();await new Promise((resolve,reject)=>{const r=indexedDB.deleteDatabase(options.dbName);r.onsuccess=resolve;r.onerror=()=>reject(r.error);});
   return {firstMs,secondMs,readMs,legacyBytes,firstManifestBytes:new TextEncoder().encode(firstEnvelope.body).length,secondManifestBytes:new TextEncoder().encode(finalEnvelope.body).length,resourceBytes:entries.reduce((n,e)=>n+e.ref.size,0),secondResourceBytes:0,cas:conflict,reopen:true,quota:error.name,gcRetained:before.count,gcDeleted:cleaned.deleted,legacyReaderBlocked:true,migrationV5:true,inlineConversion:true,restorePreserved:true,restoreRollback:true,layoutSynthetic:true};
  });
  await fs.mkdir('evidence/storage-scale01a',{recursive:true});await fs.writeFile('evidence/storage-scale01a/compact.json',JSON.stringify(report,null,2));console.log('PASS compact actual bank stores',JSON.stringify(report));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
