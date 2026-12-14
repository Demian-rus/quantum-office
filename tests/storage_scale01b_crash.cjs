/* Linux CI: kill actual Chromium process group, not a page or a mocked tx. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path'),os=require('node:os'),{spawn}=require('node:child_process'),{once}=require('node:events'),{chromium}=require('playwright');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const html=await fs.readFile('Quantum-Office.html'),server=http.createServer((q,s)=>{s.setHeader('Content-Type','text/html; charset=utf-8');s.end(html);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port,tmp=await fs.mkdtemp(path.join(os.tmpdir(),'qo-hard-crash-')),profile=path.join(tmp,'profile');await fs.mkdir(profile);
 let proc,browser,page;
 async function launch(){
  await fs.rm(path.join(profile,'DevToolsActivePort'),{force:true});
  proc=spawn(chromium.executablePath(),['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{detached:true,stdio:'ignore'});
  let port;for(let i=0;i<200;i++){if(proc.exitCode!==null)throw Error('Chromium exited '+proc.exitCode);try{port=(await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];break;}catch{await delay(50);}}
  assert.ok(port,'Chromium CDP startup');browser=await chromium.connectOverCDP('http://127.0.0.1:'+port);page=await browser.contexts()[0].newPage();await page.goto(url);
 }
 async function kill(){
  const pid=proc.pid,exit=once(proc,'exit');process.kill(-pid,'SIGKILL');const [code,signal]=await exit;
  assert.equal(signal,'SIGKILL');assert.equal(code,null);await browser.close().catch(()=>{});proc=null;browser=null;page=null;return pid;
 }
 const open=async name=>{globalThis.r=new BankRepository({dbName:name,experimentalCompactRecovery:true,normalize:qwBankNormalize,legacyStorage:{getItem(){return null;}}});await r.open();};
 const seed=async id=>{
  const task=qwTask('short');task.prompt='Synthetic hard crash '+id;const row=await r.createTask({id,subject:'physics',task});
  const session=await r.readInk(id),identity={bankId:session.bank,taskId:id,born:session.task.born,generation:session.task.generation};
  const ink={version:3,pages:[{id:'p',grid:true,strokes:[{id:'pen',tool:'pen',profile:'adaptive-pen-v1',color:'#000000',widthMm:.6,captureScale:1,points:[[15,20],[30,22]]}]}]};
  const record=await InkContract.attachment(identity,1,InkContract.condition(session.task.task),[{cssHash:'0'.repeat(64),markup:'synthetic crash witness',boxes:[],lines:[]}],ink);
  const token=await r.writeInkRecovery(id,{version:1,candidate:row,baseRevision:row.revision,baseHash:await bankRecoveryBase(row),baseBank:null,updatedAt:new Date().toISOString(),inkDraft:{record,resources:[],previousHash:null}},null);
  return {token,hash:record.sha256};
 };
 const check=async ({id,expected})=>{
  const task=await r.getTask(id),d=await r.readInkRecovery(id);
  if(!task||d?.token!==expected.token||d.inkDraft.record.sha256!==expected.hash||(await r.getStatistics()).count!==1)throw Error('authoritative bank/draft mismatch');
  return {generation:r._db().name,protective:await r.listProtectiveSnapshots(),detached:await r.listDetachedArchiveCandidates(),temporary:await r.listArchiveTemporaryFiles()};
 };
 try{
  await launch();const source='qo-scale-compact-crash-source';await page.evaluate(open,source);const archived=await page.evaluate(seed,'archived');
  // Small immutable test fixture. No full-archive RAM path in production.
  const data=await page.evaluate(async()=>{const a=await r.exportZip64(),data=Array.from(new Uint8Array(await a.file.arrayBuffer()));await a.dispose();return data;});
  const fixture=path.join(tmp,'source.qbank.zip');await fs.writeFile(fixture,Buffer.from(data));
  for(const [index,stage] of ['zip-writing','candidate-writing','candidate-verified','parent-written','before-pointer','pointer-committed'].entries()){
   const name='qo-scale-compact-crash-'+index;await page.evaluate(open,name);const live=await page.evaluate(seed,'live');
   if(stage!=='zip-writing'){
    await page.evaluate(()=>{const input=document.createElement('input');input.type='file';input.id='fixture';document.body.append(input);});
    await page.locator('#fixture').setInputFiles(fixture);
    await page.evaluate(async()=>{globalThis.file=document.querySelector('#fixture').files[0];globalThis.plan=await r.verifyZip64(file);});
   }
   const ready=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('checkpoint not reached: '+stage)),30000);
    page.on('console',m=>{if(m.text()==='CRASH_READY '+stage){clearTimeout(timer);resolve();}});
   });
   const operation=page.evaluate(async stage=>{
    const onCheckpoint=async s=>{if(s===stage){console.log('CRASH_READY '+s);await new Promise(()=>{});}};
    return stage==='zip-writing'?r.exportZip64({onCheckpoint}):r.restoreZip64(file,plan,{onCheckpoint});
   },stage).then(()=>{throw Error('operation returned before hard kill');},()=>{});
   await ready;const killed=await kill();await operation;await launch();assert.notEqual(proc.pid,killed);
   await page.evaluate(open,name);const committed=stage==='pointer-committed',observed=await page.evaluate(check,{id:committed?'archived':'live',expected:committed?archived:live});
   assert.equal(observed.protective.length,committed?1:0);
   if(committed){
    const protectedDraft=await page.evaluate(async name=>r.readProtectiveDraft(name,'live'),observed.protective[0].name);
    assert.equal(protectedDraft.token,live.token);assert.equal(protectedDraft.inkDraft.record.sha256,live.hash);
   }else if(stage!=='zip-writing')assert.ok(observed.detached.length>=1,'unlinked candidate discoverable');
   if(stage==='zip-writing'){
    const orphan=observed.temporary.find(f=>f.state==='writing'||f.state==='unclassified');assert.ok(orphan,'interrupted stage discoverable');
    const cleanup=await page.evaluate(async name=>{
     const verified=await r.exportZip64();
     if(!await r.removeArchiveTemporaryFile(name).then(()=>false,()=>true))throw Error('unconfirmed deletion accepted');
     await r.removeArchiveTemporaryFile(name,{confirmed:true});
     const files=await r.listArchiveTemporaryFiles();if(files.some(f=>f.name===name)||!files.some(f=>f.name===verified.name&&f.state==='verified'))throw Error('wrong archive removed');
     const check=await r.verifyZip64(verified.file);await verified.dispose();
     return {verified:check.verified,token:(await r.readInkRecovery('live')).token};
    },orphan.name);
    assert.equal(cleanup.verified,true);assert.equal(cleanup.token,live.token);console.log('PASS crash orphan explicit cleanup, verified archive retained and retry');
   }
   console.log('PASS hard Chromium SIGKILL',JSON.stringify({stage,killedPid:killed,restartedPid:proc.pid,committed,protective:observed.protective.length,detached:observed.detached.length,temporary:observed.temporary.length}));
  }
 }finally{
  if(proc)await kill().catch(()=>{});server.close();await fs.rm(tmp,{recursive:true,force:true});
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
