/* Synthetic-only actual Chromium IndexedDB experiment. No production schema migration. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),{chromium}=require('playwright');
(async()=>{
 const html=await fs.readFile('Quantum-Office.html'),server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const browser=await chromium.launch();
 try{
  let context=await browser.newContext(),p=await context.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.text().startsWith('SCALE CHECKPOINT'))console.log(m.text());});
  const origin='http://127.0.0.1:'+server.address().port;await p.goto(origin);
  let cdp=await context.newCDPSession(p);await cdp.send('Performance.enable');
  const catalogue=await p.evaluate(async()=>{
   const dbName='qo-scale-catalogue-'+crypto.randomUUID(),repo=new BankRepository({dbName,normalize:qwBankNormalize,legacyStorage:{getItem(){return null;}}});
   const check=(test,msg)=>{if(!test)throw Error(msg);};
   const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
   const done=tx=>new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('transaction aborted'));});
   const timed=async fn=>{const t=performance.now(),value=await fn();return {ms:performance.now()-t,value};};
   await repo.open();const t=qwTask('short');t.prompt='Synthetic template';
   await repo.createTask({id:'scale-1',subject:'physics',topic:'Mechanics',task:t});
   const template=await req(repo._db().transaction('tasks').objectStore('tasks').get('scale-1')),runs=[];
   let prior=0;
   try{
    for(const n of [1000,5000,20000,100000]){
     const seed=performance.now();
     // Direct fixture population is deliberate: current allocator stops at
     // 99999. The 100000th row is never accepted by the production create API.
     // Minimal Ink meta below exercises readiness only, not attachment restore.
     for(let lo=prior+1;lo<=n;lo+=1000){
      const rows=await Promise.all(Array.from({length:Math.min(1000,n-lo+1)},async(_,j)=>{
       const i=lo+j,id='scale-'+i,task={...structuredClone(template.task),id:'task-'+i,prompt:'Synthetic velocity '+String(i).padStart(6,'0')};
       const row={...template,id,bankNumber:i,subject:i%3?'physics':'math',topic:i%4?'Other':'Mechanics',task};
       let meta=null;if(i%10<4){
        row.inkGeneration='generation-'+i;row.inkRevision=1;
        const hash=await InkContract.digest(InkContract.condition(task));
        meta={key:'ink:'+row.inkGeneration+':000000000001',value:{taskId:id,born:row.createdAt,generation:row.inkGeneration,revision:1,sourceHash:i%10<3?hash:'0'.repeat(64),ink:{pages:[{strokes:[1]}]}}};
       }
       return {row,meta};
      }));
      const tx=repo._db().transaction(['tasks','meta'],'readwrite'),finished=done(tx);for(const {row,meta} of rows){tx.objectStore('tasks').put(row);if(meta)tx.objectStore('meta').put(meta);}await finished;
     }
     const seedMs=performance.now()-seed;
     const list=await timed(()=>repo.listTasks({},{limit:30,includeImages:false}));check(list.value.total===n&&list.value.items.length===30,'list');
     const reverse=await timed(()=>repo.listTasks({},{limit:30,includeImages:false,descending:true}));check(reverse.value.items[0].bankNumber===n,'reverse');
     const deep=await timed(()=>repo.listTasks({},{offset:n-30,limit:30,includeImages:false}));check(deep.value.items[0].bankNumber===n-29,'deep page');
     const search=await timed(()=>repo.listTasks({search:String(n).padStart(6,'0')},{limit:30,includeImages:false}));check(search.value.total===1,'search');
     const filter=await timed(()=>repo.listTasks({topic:'Mechanics'},{limit:30,includeImages:false}));check(filter.value.total===n/4,'filter');
     const members=Array.from({length:Math.floor(n/7)},(_,i)=>'scale-'+((i+1)*7));
     const previous=await repo.organization();await repo.saveOrganization(previous,{favorites:[],recent:[],collections:[{id:'collection',name:'Synthetic collection',ids:members}]});
     const collection=await timed(async()=>{const targets=await repo.listYearTargets({}),valid=new Set(targets.map(x=>x.id)),ids=(await repo.organization()).collections[0].ids.filter(id=>valid.has(id));return {total:ids.length,items:await repo.summariesById(ids.slice(0,30))};});
     check(collection.value.total===members.length&&collection.value.items.length===30,'collection');
     const readiness=await timed(async()=>{
      const targets=await repo.listYearTargets({}),ids=targets.filter(t=>t.inkGeneration).map(t=>t.id),states=await repo.inkReadiness(ids);
      const ready=targets.filter(t=>states[t.id]==='ready');return {candidates:targets.length,checked:ids.length,ready:ready.length,review:Object.values(states).filter(s=>s==='review').length,items:await repo.summariesById(ready.slice(0,30).map(t=>t.id))};
     });
     check(readiness.value.ready===n*3/10&&readiness.value.review===n/10&&readiness.value.items.length===30,'readiness counts');
     const info=await repo.getStatistics();check(info.count===n,'count');
     runs.push({count:n,seedMs,listMs:list.ms,reverseMs:reverse.ms,deepMs:deep.ms,searchMs:search.ms,filterMs:filter.ms,collectionMs:collection.ms,readinessMs:readiness.ms,candidates:readiness.value.candidates,checkedInk:readiness.value.checked,originUsageBytes:info.estimatedBytes,jsHeapBytes:performance.memory?.usedJSHeapSize??null});prior=n;console.log('SCALE CHECKPOINT '+JSON.stringify(runs.at(-1)));
    }
    await repo.close();await repo.open();check((await repo.getStatistics()).count===100000,'reopen');
    let rejected=false;try{await repo.createTask({id:'overflow',subject:'physics',task:t});}catch(e){rejected=e.code==='BANK_NUMBERS_EXHAUSTED';}check(rejected,'allocator remains capped');
    return {runs,reopen:true,productionAllocatorUnchanged:true,directFixtureSeeding:true};
   }finally{await repo.close();await req(indexedDB.deleteDatabase(dbName));}
  });
  await fs.mkdir('evidence/storage-scale01',{recursive:true});await fs.writeFile('evidence/storage-scale01/indexeddb-catalogue.json',JSON.stringify(catalogue,null,2));console.log('PASS catalogue assertions',JSON.stringify(catalogue));
  // Clean isolated storage partition for the quota test. Prior catalogue
  // deletion may not immediately reduce the origin usage estimate.
  await context.close();context=await browser.newContext();p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin);cdp=await context.newCDPSession(p);await cdp.send('Performance.enable');
  // Set a real quota before opening the experimental DB, avoiding a cached
  // allowance from earlier writes in Chromium's quota manager.
  const quotaLimit=35*1024*1024;
  await cdp.send('Storage.overrideQuotaForOrigin',{origin,quotaSize:quotaLimit});
  const initialQuota=await cdp.send('Storage.getUsageAndQuota',{origin});
  assert.equal(initialQuota.overrideActive,true,'CDP quota override must be active');
  assert.equal(initialQuota.quota,quotaLimit,'CDP quota must report the requested limit');
  // Independent experimental store: demonstrates the intended transaction,
  // not a new persistent database shipped with Quantum Office.
  await p.evaluate(async()=>{
   const name='qo-scale-manifest-'+crypto.randomUUID(),req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
   const open=indexedDB.open(name,1);open.onupgradeneeded=()=>{for(const n of ['assets','heads','revisions'])open.result.createObjectStore(n);};
   const db=await req(open),check=(test,msg)=>{if(!test)throw Error(msg);};
   const txDone=tx=>new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new DOMException('Aborted','AbortError'));});
   const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await b.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('');
   async function commit(expected,manifest,refs,staged=[],interrupt=false){
    const assets=new Map();for(const f of staged){if(await hash(f.blob)!==f.hash)throw Error('CHECKSUM');assets.set(f.hash,f.blob);}
    const tx=db.transaction(['assets','heads','revisions'],'readwrite'),finished=txDone(tx);let failure=null,token=crypto.randomUUID(),written=0;
    try{
     const heads=tx.objectStore('heads'),store=tx.objectStore('assets'),old=await req(heads.get('draft'));
     if((old??null)!==expected)throw Error('CAS');
     for(const h of refs){
      if(await req(store.getKey(h))!==undefined)continue;
      if(!assets.has(h))throw Error('MISSING');const blob=assets.get(h);await req(store.add(blob,h));written+=blob.size;
     }
     await req(tx.objectStore('revisions').add({manifest,refs},token));
     if(interrupt)throw Error('INTERRUPTED');
     await req(heads.put(token,'draft'));
    }catch(e){failure=e;try{tx.abort();}catch{}}
    try{await finished;}catch(e){throw failure||e;}
    return {token,written};
   }
   const head=async()=>req(db.transaction('heads').objectStore('heads').get('draft'));
   const stats=async()=>({assets:await req(db.transaction('assets').objectStore('assets').count()),revisions:await req(db.transaction('revisions').objectStore('revisions').count())});
   const images=[];for(let i=0;i<3;i++){const c=document.createElement('canvas');c.width=3840;c.height=2160;const x=c.getContext('2d'),noise=x.createImageData(3840,720);let seed=1234567+i*1723;for(let j=0;j<noise.data.length;j+=4){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;noise.data[j]=seed>>>24;noise.data[j+1]=(seed>>>16)&255;noise.data[j+2]=(seed>>>8)&255;noise.data[j+3]=255;}x.putImageData(noise,0,i*720);const blob=await new Promise(r=>c.toBlob(r,'image/png'));c.width=c.height=1;images.push({blob,hash:await hash(blob)});}
   const refs=images.map(x=>x.hash);let start=performance.now();const first=await commit(null,{strokes:1},refs,images),firstMs=performance.now()-start;
   start=performance.now();const second=await commit(first.token,{strokes:2},refs),secondMs=performance.now()-start;
   check(second.written===0,'unchanged resource rewritten');check((await stats()).assets===3,'dedup');
   try{await commit(first.token,{strokes:3},refs);throw Error('stale accepted');}catch(e){check(e.message==='CAS','CAS');}
   try{await commit(second.token,{strokes:3},refs,[],true);throw Error('interrupt accepted');}catch(e){check(e.message==='INTERRUPTED','interrupt');}
   check(await head()===second.token&&(await stats()).revisions===2,'last checkpoint preserved');
   for(const f of images){const blob=await req(db.transaction('assets').objectStore('assets').get(f.hash));check(await hash(blob)===f.hash,'byte verification');}
   const random=new Uint8Array(16*1024*1024);for(let offset=0;offset<random.length;offset+=65536)crypto.getRandomValues(random.subarray(offset,offset+65536));const additional=new Blob([random]),extra={blob:additional,hash:await hash(additional)};
   window.__scaleExperiment={name,db,commit,head,stats,refs,extra,second,report:{firstMs,secondMs,firstBytes:first.written,strokeResourceBytes:second.written,manifestBytes:new TextEncoder().encode(JSON.stringify({manifest:{strokes:2},refs})).length,cas:true,interruption:true}};
  });
  const manifestBefore=await p.evaluate(()=>window.__scaleExperiment.report);await fs.writeFile('evidence/storage-scale01/indexeddb-manifest-before-quota.json',JSON.stringify(manifestBefore,null,2));console.log('PASS immutable Blob checkpoints',JSON.stringify(manifestBefore));
  const usage=await cdp.send('Storage.getUsageAndQuota',{origin});console.log('Quota preflight',JSON.stringify({usage,override:quotaLimit}));
  assert.equal(usage.overrideActive,true);assert.ok(usage.usage<quotaLimit&&usage.usage+16*1024*1024>quotaLimit,'fixture must exceed quota only on replacement');
  let manifest;
  try{manifest=await p.evaluate(async()=>{
   const e=window.__scaleExperiment;let failure;
   try{await e.commit(e.second.token,{strokes:4},[...e.refs,e.extra.hash],[e.extra]);}catch(error){failure=error.name;}
   if(failure!=='QuotaExceededError')throw Error('expected quota failure, got '+failure);
   const stats=await e.stats();if(await e.head()!==e.second.token||stats.assets!==3||stats.revisions!==2)throw Error('quota rollback');
   return {...e.report,quota:{failure,preserved:true},stats};
  });}finally{await cdp.send('Storage.overrideQuotaForOrigin',{origin});await p.evaluate(async()=>{const e=window.__scaleExperiment;e.db.close();await new Promise((resolve,reject)=>{const r=indexedDB.deleteDatabase(e.name);r.onsuccess=resolve;r.onerror=()=>reject(r.error);});delete window.__scaleExperiment;});}
  const metrics=await cdp.send('Performance.getMetrics');assert.deepEqual(errors,[]);
  const report={catalogue,manifest,heapBytes:metrics.metrics.find(x=>x.name==='JSHeapUsedSize')?.value};await fs.mkdir('evidence/storage-scale01',{recursive:true});await fs.writeFile('evidence/storage-scale01/indexeddb.json',JSON.stringify(report,null,2));console.log('PASS STORAGE-SCALE-01 IndexedDB',JSON.stringify(report));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
