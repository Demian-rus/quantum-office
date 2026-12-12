const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch();
 try{
  const p=await browser.newPage({offline:true,colorScheme:'light',viewport:{width:1440,height:960}});
  const errors=[],prompts=[];
  let accept=false;
  p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(e.message));
  p.on('dialog',d=>{prompts.push(d.message());return accept?d.accept():d.dismiss();});
  const l=s=>p.locator(s),click=s=>l(s).click(),route=k=>click('.global-bar .module[data-target='+k+']');
  const area=()=>p.evaluate(()=>page);
  const key=k=>p.keyboard.press(k),ms=k=>l('[data-ms="'+k+'"]');
  const baseline=process.env.QO_UX_BASELINE,out=path.resolve('evidence/product-ux-02');
  fs.mkdirSync(out,{recursive:true});
  await p.goto(pathToFileURL(path.resolve(baseline||'Quantum-Office.html')).href);
  await p.evaluate(()=>{qoThemePreference='light';qoApplyAppearance();});
  if(baseline){
   await route('studio');await ms('new').click();await ms('create').click();await ms('title').waitFor();
   await p.evaluate(()=>{const store=materialStore;materialStore=async(op,args)=>{if(op==='put')throw Error('Синтетический отказ библиотеки');return store(op,args);};});
   await l('[data-ms-text]').first().fill('Обсудить второй опыт.');await route('work');await l('#qo-work-root').waitFor();
   await p.screenshot({path:path.join(out,'before-failed-navigation.png')});return;
  }
  await p.evaluate(async()=>{const r=await qwBankOpen();await r.createTask({id:'motion',subject:'physics',task:{...qwTask('short'),prompt:'Опыт'}});});
  await route('bank');await click('[data-bank-edit=motion]');await route('work');
  assert.equal(await area(),'work');assert.equal(prompts.length,0);
  await route('bank');await click('[data-bank-edit=motion]');
  await l('[data-bank-live=prompt]').fill('Черновая формулировка');await route('studio');
  assert.equal(await area(),'bank');assert.equal(await l('[data-bank-live=prompt]').innerText(),'Черновая формулировка');
  assert.equal(prompts.length,1);
  const menu=l('[data-bank-format-select=formula]');
  if(!await menu.isVisible())await p.getByRole('button',{name:/Ещё/}).first().click();
  await menu.selectOption('math');await l('[data-eq-build] input').first().fill('v');
  assert.equal(await p.evaluate(()=>document.querySelector('.global-bar .module[data-target=studio]').closest(':modal')===null&&!!document.querySelector('.qw-equation-editor:modal')),true);
  await p.evaluate(()=>route('studio'));assert.equal(await area(),'bank');
  await key('Escape');assert.equal(await l('.qw-equation-editor:modal').count(),1);
  accept=true;await key('Escape');await l('.qw-equation-editor').waitFor({state:'detached'});
  assert.equal(await l('[data-bank-live=prompt]').innerText(),'Черновая формулировка');
  await click('[data-bank-visual=graph]');accept=false;await route('studio');
  assert.equal(await area(),'bank');assert.equal(await l('.qw-visual-dialog').count(),1);
  // Cancel just the graph; applying the original now must preserve its parent.
  await click('[data-qw-action=visual-cancel]');await click('[data-qw-action=bank-edit-save]');await l('#qw-bank-search').waitFor();
  await click('[data-bank-edit=motion]');await click('[data-bank-visual=graph]');
  const previous=prompts.length;await route('studio');assert.equal(await area(),'studio');assert.equal(prompts.length,previous);
  await ms('new').click();await ms('create').click();await ms('title').waitFor();
  await p.evaluate(()=>{
   const store=materialStore;
   materialStore=async(op,args)=>{if(op==='put')throw Error('Синтетический отказ библиотеки');return store(op,args);};
   window.restoreFixtureStore=()=>{materialStore=store;};
  });
  const text=l('[data-ms-text]').first();
  await text.fill('Обсудить второй опыт.');await route('work');
  await ms('status').filter({hasText:'Синтетический отказ'}).waitFor();
  assert.equal(await area(),'studio');assert.equal(await text.innerText(),'Обсудить второй опыт.');
  await p.screenshot({path:path.join(out,'after-failed-navigation.png')});
  await p.evaluate(()=>restoreFixtureStore());await route('work');await l('#qo-work-root').waitFor();
  assert.equal(prompts.length,previous);await route('studio');assert.equal(await text.innerText(),'Обсудить второй опыт.');
  await text.fill('Записано перед переходом');await route('bank');await l('#qw-bank-search').waitFor();
  assert.equal(await p.evaluate(async()=>(await materialStore('get',{id:materialSession.doc.id})).doc.blocks[0].items[0].source),'Записано перед переходом');
  await click('[data-bank-add=motion]');await l('#qw-task-editor').waitFor();
  await p.evaluate(()=>{const write=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){
   if(k===QW_KEY)throw Error('Синтетический отказ черновика');return write.call(this,k,v);
  };window.restoreFixtureDraft=()=>Storage.prototype.setItem=write;});
  await l('[data-bank-live=prompt]').fill('Локальное уточнение');await route('bank');assert.equal(await area(),'work');
  assert.equal(await l('[data-bank-live=prompt]').innerText(),'Локальное уточнение');
  await p.evaluate(()=>restoreFixtureDraft());await route('bank');await l('#qw-bank-search').waitFor();
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem(QW_KEY)).tasks[0].prompt),'Локальное уточнение');
  await route('work');await click('[data-bank-visual=graph]');
  if(!await l('#qw-graph-preset').isVisible())await click('[data-visual-panel=tools]');
  await l('#qw-graph-preset').selectOption('v');await route('studio');assert.equal(await area(),'work');
  await click('[data-qw-action=visual-apply]');await l('.qw-visual-dialog').waitFor({state:'detached'});
  const count=prompts.length;await route('studio');assert.equal(await area(),'studio');assert.equal(prompts.length,count);
  await route('work');await click('[data-action=work-bank]');await click('[data-bank-edit=motion]');
  await l('.qw-bank-edit-dialog').waitFor();
  await click('.qw-bank-edit-dialog [data-bank-visual=diagram]');await click('[data-qw-action=visual-cancel]');
  await l('.qw-visual-dialog').waitFor({state:'detached'});
  assert.equal(await l('#qw-dialog.qw-bank-edit-dialog').evaluate(d=>!d.closest('[inert]')&&!!document.querySelector('#qo-work-workspace[inert]')),true);
  await click('[data-qw-action=bank-edit-back]');await l('#qw-bank-search').waitFor();
  assert.deepEqual(errors,[]);console.log('PASS clean/dirty transitions, one-level Escape, modal formula, parent/child drawing, Studio and work failed writes and retry');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
