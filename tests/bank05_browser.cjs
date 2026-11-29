// Run against the standalone build. Each context owns a disposable offline database.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const output=path.resolve('evidence/bank-05'),app=pathToFileURL(path.resolve('Quantum-Office.html')).href;
const pilot=path.resolve('content/pilot-olympiad-001.qwbank');
async function run(){
 await fs.mkdir(output,{recursive:true});
 const browser=await chromium.launch(),errors=[];
 try{
  const fresh=async()=>{
   const context=await browser.newContext({offline:true,colorScheme:'light',viewport:{width:1500,height:930}});
   const tab=await context.newPage();tab.setDefaultTimeout(7000);tab.on('pageerror',e=>errors.push(e.message));tab.on('dialog',d=>d.accept());
   await tab.goto(app);await tab.evaluate(()=>route('bank'));await tab.locator('#qw-bank-count').waitFor();
   return tab;
  };
  const page=await fresh(),loc=s=>page.locator(s),shot=name=>page.screenshot({path:path.join(output,name+'.png')});
  const count=n=>page.waitForFunction(n=>document.querySelector('#qw-bank-count')?.textContent.startsWith('Найдено: '+n+' /'),n);
  const action=n=>loc('[data-qw-action="'+n+'"]');
  const enter=async(field,raw)=>{await field.fill(raw);await field.press('Enter');};
  await loc('#qw-bank-import-file').setInputFiles(pilot);await count(12);
  await loc('[data-bank-subject=physics]').click();await loc('#qw-bank-grade').selectOption('8');await loc('#qw-bank-olympiad').selectOption('yes');await count(2);
  const searchTags=loc('#qw-bank-filters [data-tag-entry]');
  await enter(searchTags,'Система отсчёта');await enter(searchTags,'Симметрия времени');await count(1);
  const heading=loc('#qw-bank-preview .qw-catalogue-number');
  await heading.filter({hasText:'№ 00002.'}).waitFor();
  const cardNumber=async()=>{assert.equal(await heading.textContent(),'№ 00002.');assert.equal(await loc('#qw-bank-preview .qw-task-marker').count(),0);
   assert.ok(await heading.evaluate(el=>el.getBoundingClientRect().bottom<=el.parentElement.querySelector('.qw-study-condition').getBoundingClientRect().top+1));};
  await searchTags.blur();await cardNumber();await shot('filter');
  await loc('[data-bank-enlarge]').click();await cardNumber();await loc('[data-bank-enlarge]').click();
  await enter(searchTags,'Закон Архимеда');await count(0);
  await loc('#qw-bank-tag-mode').selectOption('any');await count(2);
  await loc('#qw-bank-search').fill('00002');await count(1);
  await loc('[data-bank-reset]').click();await count(12);
  await loc('[data-bank-view="pilot-001-ice"]').click();await loc('[data-bank-edit="pilot-001-ice"]').click();
  const field=loc('.qw-bank-edit-categories [data-tag-entry]');
  await loc('button[aria-label="Удалить тег «Фазовый переход»"]').click();
  await field.fill('Фазов');await loc('.qw-tag-options button:visible').filter({hasText:'Фазовый переход'}).waitFor();await field.press('ArrowDown');await field.press('Enter');
  await field.evaluate(el=>{const data=new DataTransfer();data.setData('text',' Сравнение  начального и конечного состояний ,сравнение начального и конечного состояний, Тренировка');el.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:data}));});
  await loc('button[aria-label="Удалить тег «Тренировка»"]').click();
  await loc('button[aria-label="Удалить тег «Баланс объёмов»"]').click();
  await field.fill('Баланс объ');await loc('.qw-tag-options button:visible').filter({hasText:'Баланс объёмов'}).click();
  await field.blur();assert.equal(await loc('.qw-exam-years-editor').isVisible(),false);
  assert.equal(await loc('[data-bank-edit-field=slot]').isVisible(),false);
  await page.waitForFunction(()=>[...document.querySelectorAll('.qw-tag-list button')].every(b=>b.scrollWidth<=b.clientWidth+1&&b.scrollHeight<=b.clientHeight+1));
  await shot('tags');
  await action('bank-edit-save').click();await count(12);
  await loc('[data-bank-select="pilot-001-ice"]').check();await loc('[data-bank-select="pilot-001-river"]').check();
  await action('bank-classify').click();
  const bulk=loc('[data-bank-class-operation]');
  const applied=async()=>{await bulk.locator('[data-class-apply]').click();try{await bulk.waitFor({state:'hidden'});}catch(e){throw Error((await loc('#qw-bank-save-status').textContent())+' / '+(await bulk.innerText()),{cause:e});}};
  await enter(bulk.locator('input[data-tag-entry]'),'Кружок, Семинар');
  await applied();
  await action('bank-classify').click();await bulk.locator('select').selectOption('grades');
  for(const grade of [7,8,9])await bulk.locator('label').filter({has:page.locator('input[value="'+grade+'"]')}).click();
  await shot('grades');await bulk.locator('[data-class-apply]').click();await bulk.waitFor({state:'hidden'});
  const changed=await page.evaluate(()=>qwBankRepository.getTask('pilot-001-ice'));
  assert.equal(changed.grade,'7,8,9');assert.equal(changed.task.olympiad,true);
  assert.deepEqual(changed.task.tags.slice(-5),['Фазовый переход','Сравнение начального и конечного состояний','Баланс объёмов','Кружок','Семинар']);
  const data=JSON.parse(await fs.readFile(pilot,'utf8'));
  const repeated=await page.evaluate(pack=>qwBankRepository.importBank(pack),data);
  assert.deepEqual(repeated,{imported:0,skipped:12,classificationConflicts:2});
  await page.reload();await page.evaluate(()=>route('bank'));await count(12);
  assert.deepEqual(await page.evaluate(()=>qwBankRepository.getTask('pilot-001-ice')),changed);
  const checks=await page.evaluate(async()=>{
   const repo=qwBankRepository,targets=await repo.listYearTargets({tags:['кружок']});
   const before=await repo.getTask(targets[0].id);
   let conflict=false;try{await repo.updateClassification([targets[0],{...targets[1],revision:-1}],'remove',['Кружок']);}catch(e){conflict=e.code==='REVISION_CONFLICT';}
   const atomic=bankStableJSON(before)===bankStableJSON(await repo.getTask(before.id));
   const page=await repo.listTasks({subject:'physics',grade:'8',tags:['кружок'],olympiad:'yes'},{offset:1,limit:1});
   return {conflict,atomic,total:page.total,second:page.items[0].id,exported:await repo.exportBank(),backup:await repo.createVerifiedBackup()};
  });
  assert.equal(checks.atomic,true);assert.equal(checks.conflict,true);assert.equal(checks.total,2);assert.equal(checks.second,'pilot-001-river');
  const restored=await fresh();
  const result=await restored.evaluate(async archive=>{const plan=await qwBankRepository.inspectRestore(archive);return qwBankRepository.restoreVerifiedBackup({token:plan.token,mode:'empty'});},checks.backup);
  assert.equal(result.restored,12);assert.deepEqual(await restored.evaluate(()=>qwBankRepository.getTask('pilot-001-ice')),changed);
  const bad=structuredClone(checks.backup);bad.records[0].task.tags=['Испорчено'];
  assert.equal(await restored.evaluate(async bad=>{try{await qwBankRepository.inspectRestore(bad);return false;}catch{return true;}},bad),true);
  const exported=await fresh();
  assert.equal((await exported.evaluate(file=>qwBankRepository.importBank(file),checks.exported)).imported,12);
  const restoredTask=await exported.evaluate(()=>qwBankRepository.getTask('pilot-001-ice'));assert.deepEqual(restoredTask.task,changed.task);
  await loc('[data-bank-view="pilot-001-ice"]').click();await loc('[data-bank-add="pilot-001-ice"]').click();
  await page.waitForFunction(()=>qwDoc.tasks.length>0);
  const qwork=await page.evaluate(()=>qwValidate(JSON.parse(JSON.stringify(qwDoc))));const task=qwork.tasks.at(-1);
  assert.equal(task.grade,changed.grade);assert.equal(task.olympiad,true);assert.deepEqual(task.tags,changed.task.tags);
  await page.evaluate(()=>qwBankSave());
  await action('confirm-bank-save').click();
  await page.waitForFunction(async()=>(await qwBankRepository.getStatistics()).count===13);
  const back=await page.evaluate(async()=>(await qwBankRepository.listTasks({tags:['Кружок'],grade:'9'},{limit:10})).items.at(-1));
  assert.deepEqual(back.task.tags,task.tags);assert.equal(back.task.olympiad,true);assert.equal(back.grade,'7,8,9');
  await exported.locator('[data-qw-action=bank-new]').click();
  await exported.locator('[data-bank-live=prompt]').fill('Найдите удвоенное число 17.');
  const exam=exported.locator('[data-bank-edit-field=exam]'),slot=exported.locator('[data-bank-edit-field=slot]');
  for(const kind of ['oge','ege']){await exam.selectOption(kind);assert.equal(await exported.locator('.qw-exam-years-editor').isVisible(),true);}
  await slot.fill('7');await exported.locator('[data-bank-edit-field=part]').selectOption('2');await exam.selectOption('general');
  assert.equal(await slot.isVisible(),false);await exam.selectOption('oge');assert.equal(await slot.inputValue(),'7');
  assert.equal(await exported.locator('[data-bank-edit-field=part]').inputValue(),'2');
  await slot.fill('');await exported.locator('[data-bank-edit-field=part]').selectOption('');await exam.selectOption('general');
  await exported.locator('[data-bank-olympiad]').check();
  for(const g of ['1','2'])await exported.locator('.qw-grade-picker label').filter({has:exported.locator('input[value="'+g+'"]')}).click();
  const entry=exported.locator('.qw-bank-edit-categories [data-tag-entry]');
  await enter(entry,'Моя подборка, Счёт');await exported.locator('[data-qw-action=bank-edit-save]').click();
  await exported.waitForFunction(()=>document.querySelector('#qw-bank-count')?.textContent==='Найдено: 13 / 13');
  const created=await exported.evaluate(async()=>(await qwBankRepository.listTasks({tags:['моя подборка','счёт'],grade:'2',olympiad:'yes'})).items[0]);
  assert.equal(created.grade,'1,2');assert.equal(created.exam,'general');assert.equal(created.part,'');assert.equal(created.slot,'');
  await restored.evaluate(()=>qwBank());
  await restored.locator('[data-bank-select="pilot-001-river"]').check();await restored.locator('[data-qw-action=bank-assemble]').click();
  await restored.waitForFunction(()=>qwDoc.layout==='booklet'&&qwDoc.tasks[0]?.source?.number===2);
  const examHeading=await restored.evaluate(()=>new DOMParser().parseFromString(qwPrintDocumentHTML(qwDoc,false,{format:'booklet'}),'text/html').querySelector('.qw-task-heading').textContent);
  assert.equal(examHeading,'№ 1 (00002).');
  for(const exam of ['oge','ege']){
   const value=await exported.evaluate(async exam=>{
    const row=await qwBankRepository.getTask('pilot-001-river');row.exam=exam;row.task.exam=exam;
    await qwBankRepository.updateTask(row.id,row,row.revision);await qwBank({__view:row.id});return row.bankNumber;
   },exam);assert.ok(value>0);
   await exported.locator('#qw-bank-preview .qw-catalogue-number').filter({hasText:'№ '+String(value).padStart(5,'0')+'.'}).waitFor();
   assert.equal(await exported.locator('#qw-bank-preview .qw-task-marker').count(),0);
  }
  const legacyPages=await restored.evaluate(async()=>{
   const isolated=new BankRepository({dbName:'bank05-paging',legacyStorage:{getItem:()=>null},normalize:qwBankNormalize});await isolated.open();
   const items=Array.from({length:34},(_,i)=>({id:'legacy-'+i,grade:'8',task:{id:'t'+i,type:'short',prompt:'Номер '+i,...(i>=31?{tags:['Поздний']}:{})}}));
   const file={format:'quantum-work-bank',version:2,schema:1,count:items.length,items,checksum:bankHash(JSON.stringify(items))};
   await isolated.importBank(file);const filters={grade:'8',tags:['поздний'],olympiad:'no'};
   const result=await isolated.listTasks(filters,{offset:1,limit:1});
   let rejected=false;try{await isolated.importBank({...file,checksum:'bad'});}catch(e){rejected=e.code==='BAD_CHECKSUM';}
   await isolated.close();return {total:result.total,number:result.items[0].bankNumber,rejected};
  });assert.deepEqual(legacyPages,{total:3,number:33,rejected:true});
  const student=await page.evaluate(()=>qwPrintDocumentHTML(qwDoc,false,{format:'worksheet'}));
  assert.ok(!student.includes('Сравнение начального и конечного состояний'));assert.ok(!student.includes('Кружок'));
  assert.deepEqual(errors,[]);console.log('PASS pilot, AND/OR, number, paging, editor, bulk, CAS, repeat import, reopen, QWORK, portable export and verified restore');
 }finally{await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
