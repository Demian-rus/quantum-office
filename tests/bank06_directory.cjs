const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch();
 try{
  const p=await browser.newPage({offline:true,colorScheme:'light',viewport:{width:1540,height:940}});
  p.setDefaultTimeout(5000);p.on('dialog',d=>d.accept());const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  await p.evaluate(async()=>{
   const r=await qwBankOpen();
   for(const [id,prompt] of [['one','Найдите скорость лодки.'],['two','Найдите путь велосипедиста.']]){
    await r.createTask({id,subject:'physics',topic:'Механика',subtopic:'Кинематика',task:{...qwTask(),prompt}});
   }route('bank');
  });
  const dir=p.locator('[data-bank-directory]'),rows=p.locator('[data-bank-entry]');
  await rows.first().waitFor();
  assert.deepEqual(await p.evaluate(()=>qwBankRepository.organization().then(x=>x.recent)),[]);
  await rows.first().locator('[data-star]').click();await rows.first().locator('[data-star][aria-pressed=true]').waitFor();
  await rows.last().locator('[data-bank-view]').click();
  await p.waitForFunction(async()=>(await qwBankRepository.organization()).recent[0]==='two');
  const out=process.env.QW_EVIDENCE||'evidence/bank-06';fs.mkdirSync(out,{recursive:true});await p.screenshot({path:out+'/bank.png'});
  await dir.locator('[data-org=new]').click();await dir.locator('[data-group-name]').fill('Разбор движения');await dir.locator('[data-org=create]').click();
  await dir.locator('[data-scope][aria-pressed=true]').filter({hasText:'Разбор движения'}).waitFor();
  await p.locator('[data-bank-reset]').click();await p.locator('[data-bank-select-page]').click();
  await dir.getByText('Действия с заданиями',{exact:true}).click();await dir.locator('[data-org=include]').click();
  await p.waitForFunction(async()=>(await qwBankRepository.organization()).collections[0].ids.length===2);
  await dir.locator('[data-scope]').filter({hasText:'Разбор движения'}).click();await rows.nth(1).waitFor();
  await rows.nth(1).dragTo(rows.first());await p.waitForFunction(async()=>(await qwBankRepository.organization()).collections[0].ids[0]==='two');
  await dir.locator('[data-org=menu]').click();await dir.locator('[data-org=copy]').click();await dir.locator('[data-scope][aria-pressed=true]').filter({hasText:'копия'}).waitFor();
  await dir.locator('[data-org=menu]').last().click();
  await p.screenshot({path:out+'/collection.png'});
  await dir.locator('[data-org=menu]').last().click();
  await p.evaluate(async()=>{
   const r=await qwBankOpen(),org=await r.organization(),archive=await r.createVerifiedBackup();
   if(org.collections.length!==2||archive.meta.organization.collections.length!==2||JSON.stringify(await r.exportBank()).includes('Разбор движения'))throw Error('backup scope');
   const fresh={...org,favorites:[]};await r.saveOrganization(org,fresh);
   const plan=await r.inspectRestore(archive);await r.restoreVerifiedBackup({token:plan.token,mode:'replace'});
   if(JSON.stringify((await r.organization()).favorites)!==JSON.stringify(org.favorites))throw Error('restore');
  });
  await p.evaluate(async()=>{
   const before=await qwBankRepository.organization(),next=structuredClone(before);
   next.collections[0].ids=['one'];await qwBankRepository.saveOrganization(before,next);
  });
  const target=dir.locator('[data-collection]').first();
  await rows.first().dragTo(target);
  await p.waitForFunction(async()=>(await qwBankRepository.organization()).collections[0].ids.join(',')==='one,two');
  await dir.getByText('Действия с заданиями',{exact:true}).click();await dir.locator('[data-org=append]').click();
  await p.waitForFunction(()=>qwDoc.tasks.some(t=>t.source?.id==='one'));
  assert.deepEqual(await p.evaluate(()=>qwDoc.tasks.slice(-2).map(t=>t.source.id)),['two','one']);
  assert.deepEqual(errors,[]);console.log('PASS favorites, recent, collections, drag order, ordered draft transfer, private backup and restore');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
