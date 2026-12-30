/* SR01 synthetic load: actual IndexedDB stores/repositories; clone cold 0.4.21 profile, exact same HTML location. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{performance}=require('node:perf_hooks'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const [baseFile,candidateFile,fixtureDir,work]=process.argv.slice(2).map(x=>path.resolve(x));
const tasks=JSON.parse(fs.readFileSync(path.join(fixtureDir,'tasks-1500.json'),'utf8')),materials=JSON.parse(fs.readFileSync(path.join(fixtureDir,'studio-300.json'),'utf8'));
assert.equal(tasks.length,1500);assert.equal(materials.length,300);
assert.ok(!fs.existsSync(work),'New test dir only');fs.mkdirSync(work,{recursive:true});
const artifact=path.join(work,'Quantum-Office.html'),oldProfile=path.join(work,'profile-base'),newProfile=path.join(work,'profile-candidate'),destProfile=path.join(work,'profile-restore');
const result={method:'Windows Edge headless, isolated synthetic persistent profiles; 0.4.21 closed and cloned before comparison; startup wall includes page navigation, not process creation. Repository reads/writes timed in JS; 21 samples each, cold launch 3 times; restore one run. No physical pen.',fixture:{tasks:tasks.length,images:tasks.filter(q=>q.task.image).length,materials:materials.length,ink:materials.filter(d=>d.type==='handwriting').length,nonemptyInk:materials.filter(d=>d.type==='handwriting'&&d.blocks[0].items[0].model.pages.some(p=>p.strokes.length)).length,formulaText:materials.filter(d=>d.blocks.some(b=>b.items.some(i=>typeof i.source==='string'&&i.source.includes('\\(')))).length},results:[],errors:[],network:[]};
let c;
const hash=x=>crypto.createHash('sha256').update(fs.readFileSync(x)).digest('hex');
const launch=async p=>{c=await chromium.launchPersistentContext(p,{headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',viewport:{width:1366,height:768},acceptDownloads:true,offline:true,serviceWorkers:'block'});const page=c.pages()[0];page.on('pageerror',e=>result.errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))result.network.push(r.url())});return page};
const go=async p=>{const t=performance.now();await p.goto(pathToFileURL(artifact).href);await p.waitForFunction(()=>document.querySelector('.d06-home')&&typeof materialStore==='function'&&typeof qwBankRepository!=='undefined');return performance.now()-t};
const close=async()=>{if(c){await c.close();c=null}};
const summary=a=>({n:a.length,median:([...a].sort((a,b)=>a-b))[Math.floor(a.length/2)],...(a.length>=20?{p95:([...a].sort((a,b)=>a-b))[Math.ceil(.95*a.length)-1]}:{}),samples:a});
(async()=>{try{
 fs.copyFileSync(baseFile,artifact);let p=await launch(oldProfile);await go(p);
 result.seed=await p.evaluate(async({tasks,materials})=>{
  const started=performance.now();await qwBankRepository.open();const r=await qwBankRepository.importBank({format:'quantum-work-bank',version:2,schema:1,count:tasks.length,items:tasks,checksum:bankHash(JSON.stringify(tasks))});
  const m=await materialStore('restore',{documents:materials});const assets=await new Promise((ok,fail)=>{const a=qwBankRepository._db().transaction('assets').objectStore('assets').count();a.onsuccess=()=>ok(a.result);a.onerror=()=>fail(a.error)});
  return {r,m,assets,bank:(await qwBankRepository.getStatistics()).count,records:(await materialStore('list',{scope:'all'})).length,studio:(await materialStore('list')).length,ms:performance.now()-started,schema:qwBankRepository._db().version};
 },{tasks,materials});
 assert.equal(result.seed.bank,1500);assert.equal(result.seed.assets,125);assert.equal(result.seed.records,300);await close();
 // Only the just-created synthetic profile, after process closure. No real user/browser files read.
 fs.cpSync(oldProfile,newProfile,{recursive:true,errorOnExist:true});
 for(const [phase,file,profile] of [['baseline',baseFile,oldProfile],['candidate',candidateFile,newProfile]]){
  fs.copyFileSync(file,artifact);const timings=[];for(let i=0;i<3;i++){p=await launch(profile);timings.push(await go(p));await close();}
  p=await launch(profile);await go(p);
  const r=await p.evaluate(async()=>{
   await qwBankRepository.open();const sample=await qwBankRepository.getTask('E-task-12'),mat=await materialStore('get',{id:'E-mat-204'});
   if(!sample||!mat)throw Error('Cold data missing');
   const timed=async(fn,n=21)=>{const a=[];let value;for(let i=0;i<n;i++){const t=performance.now();value=await fn(i);a.push(performance.now()-t);}return {a,value}};
   const search=await timed(()=>qwBankRepository.listTasks({topic:'График',examYear:'2027'},{limit:30,includeImages:false}));
   const task=await timed(()=>qwBankRepository.getTask('E-task-12'));
   const catalogue=await timed(()=>materialStore('list',{scope:'all'}));
   const open=await timed(()=>materialStore('get',{id:'E-mat-204'}));
   const change=await timed(async i=>{const rec=await qwBankRepository.getTask('E-task-12');const next={...rec,task:{...rec.task,comment:'SR01 synthetic '+i}};return qwBankRepository.updateTask(rec.id,next,rec.revision);});
   const matWrite=await timed(async i=>{const rec=await materialStore('get',{id:'E-mat-204'});const d=structuredClone(rec.doc);d.title='SR01 synthetic '+i;d.updatedAt=new Date().toISOString();return materialStore('put',{id:d.id,revision:rec.revision,doc:d});});
   const archive=await timed(()=>qwBankRepository.createVerifiedBackup(),1);
   return {bank:(await qwBankRepository.getStatistics()).count,schema:qwBankRepository._db().version,matDocs:catalogue.value.length,filter:search.value.total,taskBefore:sample,matBefore:mat,taskAfter:await qwBankRepository.getTask('E-task-12'),matAfter:await materialStore('get',{id:'E-mat-204'}),times:{search:search.a,taskOpen:task.a,studioList:catalogue.a,studioOpen:open.a,bankWrite:change.a,studioWrite:matWrite.a,backup:archive.a},archive:archive.value};
  });
  assert.equal(r.bank,1500);assert.equal(r.matDocs,300);assert.equal(r.filter,750);assert.equal(r.taskAfter.task.comment,'SR01 synthetic 20');assert.equal(r.matAfter.doc.title,'SR01 synthetic 20');
  const archivePath=path.join(work,phase+'-bank.qwbank');fs.writeFileSync(archivePath,JSON.stringify(r.archive));delete r.archive;
  const before=r.taskBefore.task.image;assert.ok(before&&before.startsWith('data:image/png;'));
  const check=await p.evaluate(async()=>({task:await qwBankRepository.getTask('E-task-12'),mat:await materialStore('get',{id:'E-mat-204'})}));
  await close();p=await launch(profile);await go(p);await p.evaluate(()=>qwBankRepository.open());
  const cold=await p.evaluate(async()=>({task:await qwBankRepository.getTask('E-task-12'),mat:await materialStore('get',{id:'E-mat-204'})}));assert.deepEqual(cold,check);await close();
  result.results.push({phase,sha:hash(file),startup:summary(timings),schema:r.schema,bank:r.bank,studio:r.matDocs,filter:r.filter,archiveSize:fs.statSync(archivePath).size,archiveSha:hash(archivePath),taskBefore:r.taskBefore,matBefore:r.matBefore,cold:true,timing:Object.fromEntries(Object.entries(r.times).map(([k,a])=>[k,summary(a)]))});
 }
 assert.deepEqual(result.results[0].taskBefore,result.results[1].taskBefore);assert.deepEqual(result.results[0].matBefore,result.results[1].matBefore);assert.equal(result.results[0].schema,result.results[1].schema);
 p=await launch(destProfile);await go(p);const archive=JSON.parse(fs.readFileSync(path.join(work,'candidate-bank.qwbank'),'utf8'));
 result.restore=await p.evaluate(async a=>{await qwBankRepository.open();const t=performance.now();const checked=await qwBankRepository.inspectRestore(a);const verified=performance.now();await qwBankRepository.restoreVerifiedBackup({token:checked.token,mode:'empty'});return {count:(await qwBankRepository.getStatistics()).count,verifyMs:verified-t,restoreMs:performance.now()-verified};},archive);assert.equal(result.restore.count,1500);
 await close();p=await launch(destProfile);await go(p);await p.evaluate(()=>qwBankRepository.open());assert.equal(await p.evaluate(async()=>(await qwBankRepository.getStatistics()).count),1500);result.restore.cold=true;
 assert.deepEqual(result.errors,[]);assert.deepEqual(result.network,[]);result.pass=true;
}catch(e){result.error=String(e.stack||e);process.exitCode=1;}finally{await close();fs.writeFileSync(path.join(work,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({pass:!!result.pass,error:result.error,fixture:result.fixture,results:result.results.map(({phase,bank,studio,schema,timing,startup})=>({phase,bank,studio,schema,startup:startup.median,median:Object.fromEntries(Object.entries(timing).map(([k,o])=>[k,o.median]))})),restore:result.restore}));}})();
