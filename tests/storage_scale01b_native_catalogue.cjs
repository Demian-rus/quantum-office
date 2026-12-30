/* Real native WebView2 catalogue; seed clones a real saved Ink witness offline. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises');
(async()=>{
 if(process.platform!=='win32'||process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_ENVIRONMENT!=='github-hosted'||process.env.QO_NATIVE_CATALOGUE_TEST!=='1')throw Error('Disposable native CI only');
 const {browser,page:p}=await require('./task1664_cdp.cjs').connectNative('storage-scale01b-native-catalogue');
 p.setDefaultTimeout(900000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.waitForFunction(()=>typeof qwBankRepository!=='undefined'&&qoNativeDesktop);
  if(process.argv.includes('--template')){
   await p.evaluate(async()=>{const r=qwBankRepository;await r.open();if(!r.compactRecovery||(await r.getStatistics()).count!==0)throw Error('Fresh v4 required');const t=qwTask('short');t.prompt='Synthetic catalogue fixture';await r.createTask({id:'s1',subject:'physics',topic:'Mechanics',task:t});await qwOpenInk({id:'s1'});});
   const f=p.frameLocator('dialog.qw-ink-dialog iframe'),layer=f.frameLocator('#publication').locator('.ink-layer').first();await layer.waitFor();const b=await layer.boundingBox();
   await f.locator('#marker').click();await p.mouse.move(b.x+b.width*.12,b.y+b.height*.25);await p.mouse.down();await p.mouse.move(b.x+b.width*.22,b.y+b.height*.28,{steps:6});await p.mouse.up();
   await f.locator('#save').click();await f.locator('#message').filter({hasText:'Сохранена редакция 1'}).waitFor();
   const witness=await p.evaluate(async()=>{const x=await qwBankRepository.readInk('s1');await InkContract.verify(x.ink);if(!x.ink.ink.pages.some(p=>p.strokes.length))throw Error('Empty real witness');QuantumOfficeInkHost.close();return x.ink.sha256;});
   console.log('NATIVE_CATALOGUE_REAL_WITNESS',witness);return;
  }
  assert.notEqual(process.env.QO_NATIVE_PID,process.env.QO_PRIOR_NATIVE_PID);
  const stats=await p.evaluate(async()=>{await qwBankRepository.open();globalThis.catalogueIPC={};const old=qwBankRepository._call.bind(qwBankRepository);qwBankRepository._call=(op,...args)=>{catalogueIPC[op]=(catalogueIPC[op]||0)+1;return old(op,...args);};return qwBankRepository.getStatistics();});assert.equal(stats.count,100000);
  assert.deepEqual(await p.evaluate(()=>qwBankRepository._run('ink_catalogue_unknown')),[],'restore must already build projection');
  const l=s=>p.locator(s),view=i=>l('[data-bank-view="s'+i+'"]'),measures={};
  async function measure(name,action,i,total){
   const start=performance.now();await action();await view(i).waitFor();await l('.qw-bank-catalogue-results[aria-busy=false]').waitFor();assert.equal(await l('#qw-bank-count').innerText(),'Найдено: '+total+' / 100000');assert.ok(await l('#qw-bank-list [data-bank-entry]').count()<=30);measures[name]=performance.now()-start;
  }
  await measure('catalogueOpen',()=>l('.global-bar [data-target=bank]').click(),1,100000);
  await measure('readyRebuild',()=>l('#qw-bank-inkReady').selectOption('ready'),1,20000);
  assert.ok(measures.readyRebuild<5000,'first ready filter must not perform full rebuild');
  await measure('review',()=>l('#qw-bank-inkReady').selectOption('review'),20001,5000);
  await measure('missing',()=>l('#qw-bank-inkReady').selectOption('missing'),25001,75000);
  await measure('all',()=>l('#qw-bank-inkReady').selectOption('all'),1,100000);
  await measure('page',()=>l('[data-bank-page=next]').click(),31,100000);
  await measure('number',()=>l('#qw-bank-search').fill('999999999'),100000,1);
  assert.match(await view(100000).innerText(),/999999999/);
  await measure('clear',()=>l('#qw-bank-search').fill(''),1,100000);
  await measure('collection',()=>l('[data-scope=scale]').click(),25001,2);
  const pins=await p.evaluate(async()=>{const r=qwBankRepository;const out=[];for(const id of ['s1','s10001','s20000','s25000']){const x=await r.readInk(id);await InkContract.verify(x.ink);out.push({id,sha256:x.ink.sha256,strokes:x.ink.ink.pages.reduce((n,p)=>n+p.strokes.length,0)});}return out;});assert.ok(pins.every(p=>p.strokes>0));
  const ipc=await p.evaluate(()=>catalogueIPC);assert.equal(ipc.ink_catalogue_publish||0,0);assert.equal(ipc.ink_catalogue_publish_batch||0,0);assert.deepEqual(errors,[]);const report={ipc,count:100000,ready:20000,review:5000,missing:75000,measures,pins,domPageLimit:30,fixture:'one real saved layout/stroke witness cloned with unique attachment identities; not diverse handwriting corpus'};
  await fs.mkdir('evidence/storage-scale01b',{recursive:true});await fs.writeFile('evidence/storage-scale01b/native-catalogue-100k.json',JSON.stringify(report,null,2));console.log('PASS native 100k catalogue',JSON.stringify(report));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
