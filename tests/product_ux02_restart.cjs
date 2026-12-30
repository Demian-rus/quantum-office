const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'qo-workplace-'));
const out=path.resolve('evidence/product-ux-02');
(async()=>{
 let ctx,p;const errors=[];
 const l=s=>p.locator(s),click=s=>l(s).click(),route=k=>click('.global-bar .module[data-target='+k+']');
 const ms=k=>l('[data-ms="'+k+'"]');
 async function open(){
  ctx=await chromium.launchPersistentContext(profile,{offline:true,colorScheme:'light',viewport:{width:1440,height:960}});
  p=ctx.pages()[0];p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
 }
 async function restart(){
  const closed=p.waitForEvent('close');await p.close({runBeforeUnload:true});await closed;await ctx.close();await open();
 }
 try{
  await open();await p.evaluate(async()=>{
   const repo=await qwBankOpen(),rows=Array.from({length:64},(_,i)=>({id:'s'+(i+1),subject:'physics',topic:'Движение',task:{...qwTask('short'),prompt:'Опыт '+(i+1),comment:'Решение'}}));
   await repo.importBank({format:'quantum-work-bank',version:1,items:rows});
  });
  await route('bank');await l('#qw-bank-topic').selectOption('Движение');await l('#qw-bank-search').fill('Опыт');
  await l('[data-bank-select=s1]').check();await click('[data-bank-page=next]');await l('[data-bank-select=s60]').check();
  await click('[data-bank-view=s60]');await l('[data-bank-edit=s60]').waitFor();
  const top=await l('#qw-bank-list').evaluate(e=>e.scrollTop);await restart();
  await l('[data-bank-edit=s60]').waitFor();assert.equal(await l('#qw-bank-search').inputValue(),'Опыт');
  assert.equal(await l('#qw-bank-topic').inputValue(),'Движение');assert.match(await l('#qw-bank-selected-count').innerText(),/2 .*1/);
  assert.ok(Math.abs((await l('#qw-bank-list').evaluate(e=>e.scrollTop))-top)<4);
  await click('[data-qw-action=bank-add-selection]');
  await l('.qw-nav-task').nth(1).click();await click('[data-bank-tab=comment]');
  await l('[data-bank-live=comment]').fill('Подробный вывод скорости.');
  await click('[data-work-update-original]');await p.waitForFunction(async()=>(await (await qwBankOpen()).getTask('s60')).task.comment==='Подробный вывод скорости.');
  await l('#qw-task-editor [data-publish-zoom]').selectOption('125');await restart();
  assert.equal(await l('[data-bank-tab=comment]').getAttribute('aria-selected'),'true');
  assert.equal(await l('[data-bank-live=comment]').innerText(),'Подробный вывод скорости.');
  assert.equal(await l('#qw-task-editor [data-publish-zoom]').inputValue(),'125');
  await p.evaluate(()=>{qwChange(()=>{for(const t of qwDoc.tasks)t.pageBreak=true;});qwPreview();});
  const frame=()=>l('#qw-print-preview-frame[data-ready]');
  await frame().waitFor();await l('.qw-print-preview-dialog [data-publish-zoom]').selectOption('150');
  const pos=await frame().evaluate(f=>{f.parentElement.scrollTop=950;return f.parentElement.scrollTop;});assert.ok(pos>100);
  await restart();await frame().waitFor();assert.equal(await l('.qw-print-preview-dialog [data-publish-zoom]').inputValue(),'150');
  assert.ok(Math.abs((await frame().evaluate(f=>f.parentElement.scrollTop))-pos)<4);
  await click('#qw-dialog [data-qw-close]');await route('studio');await ms('new').click();
  await ms('newtype').selectOption('script');await ms('create').click();await ms('title').fill('Опыт и вывод');
  const text=l('[data-ms-text]').first();await text.fill(Array.from({length:85},(_,i)=>'Опыт '+i+'. Измерим скорость тела.').join('\n'));
  await text.press('Control+s');await p.waitForFunction(()=>!materialSession.dirty&&!materialSession.pending);
  const id=await p.evaluate(()=>materialSession.doc.id);
  const scroll=await l('.ms-scroll').evaluate(e=>{e.scrollTop=760;return e.scrollTop;});assert.ok(scroll>100);
  await restart();await ms('title').waitFor();assert.equal(await ms('title').inputValue(),'Опыт и вывод');
  assert.ok(Math.abs((await l('.ms-scroll').evaluate(e=>e.scrollTop))-scroll)<5);
  assert.match(await l('[data-ms-text]').first().innerText(),/Опыт 84/);
  await ms('to-catalog').click();await ms('search').fill('Опыт');await ms('filter').selectOption('script');await ms('sort').selectOption('title');
  await restart();assert.equal(await ms('search').inputValue(),'Опыт');assert.equal(await ms('filter').inputValue(),'script');assert.equal(await ms('sort').inputValue(),'title');
  await click('[data-material-id="'+id+'"]');
  await ms('title').waitFor();
  await p.evaluate(async()=>{const r=await materialStore('get',{id:materialSession.doc.id});await materialStore('delete',{id:r.doc.id,revision:r.revision});});
  await restart();await ms('list').waitFor();assert.equal(await l('[data-material-id]').count(),0);
  await route('bank');await click('[data-bank-edit=s60]');await l('[data-bank-live=prompt]').fill('Неподтверждённое условие.');
  await restart();await l('#qw-bank-search').waitFor();assert.equal(await l('.qw-bank-edit-dialog').count(),0);
  assert.equal(await p.evaluate(async()=>(await (await qwBankOpen()).getTask('s60')).task.prompt),'Опыт 60');
  await route('home');await click('[data-action=reset-education-view]');await restart();await l('.office-launcher').waitFor();
  assert.equal(await p.evaluate(()=>localStorage.getItem(QO_EDUCATION_SESSION)),null);
  assert.equal(await p.evaluate(()=>qwDoc.tasks.length),2);
  assert.equal(await p.evaluate(async()=>(await (await qwBankOpen()).getTask('s60')).task.comment),'Подробный вывод скорости.');
  assert.deepEqual(errors,[]);console.log('PASS D: bank, work, PDF, Studio editor and catalogue, missing material, discarded editor, launcher reset');
 }catch(e){console.error(errors);await p.screenshot({path:path.join(out,'restart-debug.png')});throw e;}
 finally{await ctx?.close();fs.rmSync(profile,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
