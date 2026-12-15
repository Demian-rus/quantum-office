const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path'),os=require('node:os'),{spawn}=require('node:child_process'),{chromium}=require('playwright'),{seed,snapshot}=require('./storage_integration_fixture.cjs');
const {pathToFileURL}=require('node:url');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const old=await fs.readFile(process.env.QO_ACCEPTED_HTML),modern=await fs.readFile('Quantum-Office-Storage-Integration.html');
 const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(req.url.startsWith('/old')?old:modern);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,out='evidence/storage-integration';await fs.mkdir(out,{recursive:true});
 const report={};
 const browser=await chromium.launch();
 try{
  const c=await browser.newContext({viewport:{width:1450,height:1000}}),p=await c.newPage();await p.goto(origin+'/old');const before=await seed(p);
  assert.equal(await p.evaluate(()=>qwBankRepository._db().version),5);
  await p.evaluate(()=>qwBankRepository.close());
  // A genuinely open old connection cannot be upgraded by another tab.
  const held=await c.newPage();await held.goto(origin+'/old');await held.evaluate(async()=>{globalThis.held=await new Promise((resolve,reject)=>{const q=indexedDB.open('quantum-office-bank',5);q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});});
  await p.goto(origin+'/new');assert.equal(await p.evaluate(()=>qwBankRepository.open().then(()=>false,e=>e.code==='MIGRATION_BUSY')),true);
  await held.evaluate(()=>held.close());await held.close();await delay(200);
  assert.equal(await p.evaluate(async()=>{const x=await bmProbe(indexedDB,BM_ROOT);const version=x.version;x.close();return version;}),5,'blocked upgrade never commits later');
  // Real browser quota estimate with a reduced origin quota. Existing v5 remains readable.
  const cdp=await c.newCDPSession(p);await cdp.send('Storage.overrideQuotaForOrigin',{origin,quotaSize:32*1024*1024});
  await p.reload();await p.evaluate(()=>qwBankRepository.open());assert.equal(await p.evaluate(()=>qwBankRepository._db().version),5);assert.deepEqual(await snapshot(p),before);
  assert.match(await p.evaluate(()=>qwBankRepository.migrationWarning),/места|квот/);
  await cdp.send('Storage.overrideQuotaForOrigin',{origin,quotaSize:1024*1024*1024});
  await p.reload();await p.evaluate(()=>qwBankRepository.open());assert.equal(await p.evaluate(()=>qwBankRepository._db().version),6);
  assert.deepEqual(await snapshot(p),before);await p.reload();assert.deepEqual(await snapshot(p),before);
  const proof=await p.evaluate(async()=>{
   const r=qwBankRepository,j=await bmOpenJournal(indexedDB),entry=await bmGet(j,'attempts','current');j.close();
   const copy=await bmProbe(indexedDB,entry.backup);try{
    const proof=await bmFingerprint(copy);await bmValidate(r,copy);
    const recovered=BM_ROOT+'-migration-recovered-'+crypto.randomUUID();await bmCreateCopy(indexedDB,copy,recovered);
    const restored=await bmProbe(indexedDB,recovered);try{return {state:entry.state,digest:proof.digest,expected:entry.digest,recovered:(await bmFingerprint(restored)).digest};}finally{restored.close();}
   }finally{copy.close();}
  });
  assert.equal(proof.state,'complete');assert.equal(proof.digest,proof.expected);assert.equal(proof.recovered,proof.digest);
  // A previous app build must receive VersionError, not recreate or downgrade.
  const oldTab=await c.newPage();await oldTab.goto(origin+'/old');assert.equal(await oldTab.evaluate(()=>qwBankRepository.open().then(()=>false,()=>true)),true);await oldTab.close();
  // Actual production-generation ZIP restore after migration, including inline draft.
  const archive=await p.evaluate(async()=>{
   const r=qwBankRepository,a=await r.exportZip64(),checked=await r.verifyZip64(a.file);const t=qwTask('short');t.prompt='После миграции';await r.createTask({id:'after',subject:'physics',task:t});
   const restored=await r.restoreZip64(a.file,await r.verifyZip64(a.file));await a.dispose();return {verified:restored.verified,history:checked.history,drafts:checked.drafts,protective:(await r.listProtectiveSnapshots()).length,removed:!(await r.getTask('after'))};
  });
  assert.ok(archive.verified&&archive.history===2&&archive.drafts===1&&archive.protective>=1&&archive.removed);
  await p.reload();const afterRestore=await snapshot(p);assert.deepEqual(afterRestore.history,before.history);assert.deepEqual(afterRestore.draft,before.draft);
  // OPFS unavailable: v6 still opens existing generation, archive controls fall back.
  await p.addInitScript(()=>Object.defineProperty(navigator.storage,'getDirectory',{value:undefined,configurable:true}));
  await p.reload();await p.evaluate(()=>qwBankRepository.open());assert.equal(await p.evaluate(()=>qwBankRepository._db().version),6);assert.equal(await p.evaluate(()=>qwBankRepository.archiveEnabled),false);assert.deepEqual((await snapshot(p)).draft,before.draft);
  report.normal={proof,archive,quotaFallback:true,blockedLateUpgrade:true,noDowngrade:true,opfsFallback:true};await c.close();
  // Actual file:// origin with the identical path before and after the
  // transition. OPFS disabled intentionally; no move to localhost.
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'qo-migration-file-')),file=path.join(temp,'Quantum-Office.html');
  const fc=await browser.newContext({viewport:{width:1450,height:1000}}),fp=await fc.newPage();
  try{
   await fs.writeFile(file,old);await fp.goto(pathToFileURL(file).href);const initial=await seed(fp);await fp.evaluate(()=>qwBankRepository.close());
   await fp.addInitScript(()=>Object.defineProperty(navigator.storage,'getDirectory',{value:undefined,configurable:true}));
   await fs.writeFile(file,modern);await fp.reload();await fp.evaluate(()=>qwBankRepository.open());
   assert.deepEqual(await snapshot(fp),initial);assert.equal(await fp.evaluate(()=>qwBankRepository.archiveEnabled),false);
   report.fileOrigin={version:await fp.evaluate(()=>qwBankRepository._db().version),exact:true,archiveUnavailable:true};
  }finally{await fc.close();await fs.rm(temp,{recursive:true,force:true});}
  const fresh=await browser.newContext(),freshPage=await fresh.newPage();await freshPage.goto(origin+'/new');await freshPage.evaluate(()=>qwBankRepository.open());assert.equal(await freshPage.evaluate(()=>qwBankRepository._db().version),6,'fresh profile completes migration without restart');await fresh.close();
  console.log('PASS production IDB v5 -> v6, old writer conflict, quota, reopen, exact history/draft, protective copy, archive restore and OPFS fallback');
 }finally{await browser.close();}
 // Real Chromium process kill at migration transaction boundaries, separate
 // persistent profiles seeded by the previous app. No production profile.
 for(const phase of ['before','after']){
  const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'qo-production-migration-')),profile=path.join(tmp,'profile');await fs.mkdir(profile);
  let proc,cdpBrowser,p;
  async function launch(){
   await fs.rm(path.join(profile,'DevToolsActivePort'),{force:true});
   proc=spawn(chromium.executablePath(),['--headless=new','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{detached:true,stdio:'ignore'});
   let port;for(let i=0;i<200;i++){if(proc.exitCode!==null)throw Error('Chromium exited');try{port=(await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];break;}catch{await delay(50);}}
   assert.ok(port);cdpBrowser=await chromium.connectOverCDP('http://127.0.0.1:'+port);p=await cdpBrowser.contexts()[0].newPage();
  }
  async function kill(){if(proc?.exitCode===null){try{process.kill(-proc.pid,'SIGKILL');}catch{}await new Promise(r=>{if(proc.exitCode!==null||proc.signalCode)r();else proc.once('exit',r);});}await cdpBrowser?.close().catch(()=>{});}
  try{
   await launch();await p.goto(origin+'/old');const before=await seed(p);await p.evaluate(()=>qwBankRepository.close());await p.close();
   p=await cdpBrowser.contexts()[0].newPage();
   await p.addInitScript(phase=>{
    const stop=()=>{console.log('PRODUCTION_MIGRATION_CRASH_'+phase);const until=Date.now()+60000;while(Date.now()<until){}};
    if(phase==='before'){const old=IDBObjectStore.prototype.add;IDBObjectStore.prototype.add=function(value,...args){const result=old.call(this,value,...args);if(this.name==='meta'&&value?.key==='__qoStorageMigration')stop();return result;};}
    else{const old=IDBFactory.prototype.open;IDBFactory.prototype.open=function(name,version){const req=old.call(this,name,version);if(name==='quantum-office-bank'&&version===6)req.addEventListener('success',stop,{once:true});return req;};}
   },phase);
   const reached=p.waitForEvent('console',{predicate:m=>m.text()==='PRODUCTION_MIGRATION_CRASH_'+phase,timeout:60000});
   await p.goto(origin+'/new');void p.evaluate(()=>qwBankRepository.open()).catch(()=>{});await reached;await kill();
   await launch();await p.goto(origin+'/new');
   const observed=await p.evaluate(async()=>{const db=await bmProbe(indexedDB,BM_ROOT);const v=db.version;db.close();return v;});
   assert.equal(observed,phase==='before'?5:6);
   await p.evaluate(()=>qwBankRepository.open());assert.deepEqual(await snapshot(p),before);report[phase]={observed,recovered:true};console.log('PASS real Chromium kill '+phase+' schema commit and recover');
  }finally{await kill();await fs.rm(tmp,{recursive:true,force:true});}
 }
 await fs.writeFile(out+'/browser.json',JSON.stringify(report,null,2));server.close();
})().catch(e=>{console.error(e);process.exit(1);});
