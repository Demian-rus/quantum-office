/* Actual catalogue UI on 100k synthetic records in a disposable browser profile. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),{chromium}=require('playwright');
(async()=>{
 const html=await fs.readFile('Quantum-Office.html'),server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const browser=await chromium.launch();
 const out='evidence/storage-scale01b';await fs.mkdir(out,{recursive:true});
 try{
  const context=await browser.newContext({viewport:{width:1440,height:960}}),p=await context.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(120000);
  await p.goto('http://127.0.0.1:'+server.address().port);
  const seed=await p.evaluate(async()=>{
   // The existing application repository is used by the UI. The test only
   // changes its connection to a new explicitly named synthetic database.
   const repo=qwBankRepository;await repo.close();repo.dbName='qo-scale-compact-'+crypto.randomUUID();
   repo.experimentalCompactRecovery=true;repo.indexedInkCatalogue=true;repo.legacyStorage={getItem(){return null;}};
   await repo.open();const t=qwTask('short');t.prompt='Synthetic catalogue fixture';
   await repo.createTask({id:'s1',subject:'physics',topic:'Mechanics',task:t});
   const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
   const template=await req(repo._db().transaction('tasks').objectStore('tasks').get('s1'));
   const started=performance.now();
   // Batch fixture seeding is not a measurement of task creation/import.
   // Use real stored rows and the same projection writer; no fake ready pins.
   for(let lo=2;lo<=100000;lo+=1000){
    await new Promise((resolve,reject)=>{
     const tx=repo._db().transaction(['tasks','meta','inkCatalogue'],'readwrite');
     tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);const tasks=tx.objectStore('tasks');
     for(let i=lo;i<=Math.min(lo+999,100000);i++){
      const row={...template,id:'s'+i,bankNumber:i===100000?999999999:i,topic:i%2?'Mechanics':'Electricity',task:{...template.task,id:'t'+i,prompt:'Synthetic velocity '+String(i).padStart(6,'0')}};
      tasks.add(row);bankCatalogueWrite(tx,row);
     }
     if(lo+999>=100000)tx.objectStore('meta').put({key:'sequence',value:999999999});
    });
   }
   const seedMs=performance.now()-started;
   const layout=[{cssHash:'0'.repeat(64),markup:'synthetic only',boxes:[],lines:[]}],model={version:3,pages:[{id:'p',grid:true,strokes:[{id:'pen',tool:'pen',profile:'adaptive-pen-v1',color:'#000000',widthMm:.6,captureScale:1,points:[[15,20],[30,22]]}]}]};
   for(let i=1;i<=20;i++){
    const row=await repo.getTask('s'+i),session=await repo.readInk(row.id);
    const pin=await InkContract.attachment({bankId:session.bank,taskId:row.id,born:session.task.born,generation:session.task.generation},1,InkContract.condition(session.task.task),layout,model);
    await repo.saveInk(pin,row.revision,null,[]);
    if(i>10){const current=await repo.getTask(row.id);await repo.updateTask(row.id,{...current,task:{...current.task,prompt:current.task.prompt+' changed'}},current.revision);}
   }
   const org=await repo.organization();await repo.saveOrganization(org,{...org,collections:[{id:'scale',name:'Synthetic collection',ids:['s31','s100000']}]});
   return {seedMs,count:(await repo.getStatistics()).count,schema:repo._db().version,validAttachmentCount:20};
  });
  assert.equal(seed.count,100000);assert.equal(seed.schema,6);
  const l=s=>p.locator(s),view=i=>l('[data-bank-view="s'+i+'"]');
  const ready=async(i,total)=>{await view(i).waitFor();await l('.qw-bank-catalogue-results[aria-busy=false]').waitFor();assert.equal(await l('#qw-bank-count').innerText(),'Найдено: '+total+' / 100000');assert.ok(await l('#qw-bank-list [data-bank-entry]').count()<=30);};
  const measures={};
  // Separate repository and rendered UI measurements (the latter includes
  // the existing 180 ms input debounce and Playwright observation latency).
  const exact=await p.evaluate(async()=>{
   const r=qwBankRepository,ms=[];
   for(let i=0;i<5;i++){const start=performance.now(),x=await r.listTasks({exactNumber:999999999},{limit:30,includeImages:false});if(x.total!==1||x.items[0].id!=='s100000')throw Error('exact index');ms.push(performance.now()-start);}
   const miss=await r.listTasks({exactNumber:999999998},{limit:30,includeImages:false});if(miss.total!==0)throw Error('exact miss');
   const targets=await r.listYearTargets({exactNumber:999999999,inkReady:'missing'});if(targets.length!==1||targets[0].id!=='s100000')throw Error('exact selected');
   const review=await r.listTasks({exactNumber:11,inkReady:'review'},{limit:30,includeImages:false});if(review.total!==1)throw Error('exact readiness');
   const text=await r.listTasks({search:'Synthetic velocity 000031'},{limit:30,includeImages:false});if(text.total!==1||text.items[0].id!=='s31')throw Error('ordinary text');
   return ms;
  });
  measures.exactRepository=exact;
  async function measure(name,action,i,total,first=true){
   const start=performance.now();await action();await ready(i,total);
   if(first)assert.equal(await l('[data-bank-view]').first().getAttribute('data-bank-view'),'s'+i);
   (measures[name]??=[]).push(Math.round(performance.now()-start));
  }
  await measure('catalogueOpen',()=>l('.global-bar [data-target=bank]').click(),1,100000);
  await measure('page',()=>l('[data-bank-page=next]').click(),31,100000);
  for(let trial=0;trial<3;trial++){
   await measure('sortDescending',()=>l('#qw-bank-sort').selectOption('reverse'),100000,100000);
   assert.match(await view(100000).innerText(),/999999999/);
   await measure('searchPermanentNumber',()=>l('#qw-bank-search').fill('999999999'),100000,1);
   await measure('searchExplicitNumber',()=>l('#qw-bank-search').fill('№ 999999999'),100000,1);
   await measure('clearSearch',()=>l('#qw-bank-search').fill(''),100000,100000);
   await measure('readyFilter',()=>l('#qw-bank-inkReady').selectOption('ready'),10,10);
   await measure('reviewFilter',()=>l('#qw-bank-inkReady').selectOption('review'),20,10);
   await measure('missingFilter',()=>l('#qw-bank-inkReady').selectOption('missing'),100000,99980);
   await measure('allFilter',()=>l('#qw-bank-inkReady').selectOption('all'),100000,100000);
   await measure('sortAscending',()=>l('#qw-bank-sort').selectOption('forward'),1,100000);
   const start=performance.now();await view(30).click();await l('[data-bank-edit="s30"]').waitFor();(measures.openCard??=[]).push(Math.round(performance.now()-start));
  }
  await measure('collection',()=>l('[data-scope=scale]').click(),31,2);
  await l('[data-bank-select="s31"]').check();assert.equal(await l('[data-qw-action=bank-solve-selection]').isEnabled(),true);
  // A real unresolved task must open the existing Ink editor from selection.
  await l('[data-qw-action=bank-solve-selection]').click();
  await p.frameLocator('.qw-ink-embedded iframe').frameLocator('#publication').locator('.ink-layer').first().waitFor();
  await l('[data-qw-action=bank-edit-back]').click();await l('#qw-bank-list').waitFor();
  assert.deepEqual(errors,[]);
  const report={...seed,measures,domPageLimit:30,selectionOpensInk:true,fixtureLayout:'synthetic contract-valid pins; not publication proof',timing:'real UI action through rendered catalogue, three repeated trials; search includes debounce'};
  await fs.writeFile(out+'/catalogue-ui-100k.json',JSON.stringify(report,null,2));console.log('PASS 100k catalogue UI',JSON.stringify(report));
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
