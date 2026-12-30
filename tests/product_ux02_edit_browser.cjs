const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

async function run() {
 const before = !!process.env.QO_UX_BASELINE;
 const output = path.resolve('evidence/product-ux-02');
 fs.mkdirSync(output, {recursive:true});
 const browser = await chromium.launch();
 try {
  const page = await browser.newPage({offline:true,colorScheme:'light',viewport:{width:1440,height:960}});
  const errors = [];
  let accept = true, confirmation = '';
  page.setDefaultTimeout(7500);
  page.on('pageerror', e=>errors.push(e.message));
  page.on('dialog', async d=>{confirmation=d.message();await (accept?d.accept():d.dismiss());});
  await page.goto(pathToFileURL(path.resolve(process.env.QO_UX_BASELINE||'Quantum-Office.html')).href);
  await page.evaluate(async()=>{
   qoThemePreference='light';qoApplyAppearance();
   const repo=await qwBankOpen();
   for(const [id,prompt] of [['motion','Определите скорость тела.'],['distance','Вычислите путь.']]){
    const task=qwTask('short');Object.assign(task,{prompt,answer:'5',comment:'По графику.',criteria:'1 балл',tags:['механика']});
    await repo.createTask(qwBankNormalize({id,subject:'physics',topic:'Движение',task}));
   }
   const org=await repo.organization();
   await repo.saveOrganization(org,{...org,favorites:['motion'],collections:[{id:'course',name:'Урок',ids:['motion']}]});
  });
  const button = name=>page.locator('[data-qw-action="'+name+'"]:visible');
  const bank = ()=>page.locator('.global-bar [data-target=bank]').click();
  const edit = async id=>{
   await page.locator('[data-bank-view="'+id+'"]').click();
   await page.locator('[data-bank-edit="'+id+'"]').click();
  };
  const fill = async (key,value)=>{
   await page.locator('[data-bank-tab="'+key+'"]').click();
   await page.locator('[data-bank-live="'+key+'"]').fill(value);
  };
  const record = ()=>page.evaluate(async()=>(await qwBankOpen()).getTask('motion'));
  const shot = name=>page.screenshot({path:path.join(output,(before?'before-':'after-')+name+'.png')});
  await bank();await edit('motion');
  const values={prompt:'Найдите скорость в конце пути.',answer:'7 м/с',comment:'Разделим путь на время.',criteria:'2 балла за обоснование.'};
  for(const [key,value] of Object.entries(values))await fill(key,value);
  await shot('original');
  if(!before)assert.match(await page.locator('[data-bank-edit-state]').innerText(),/несохранённые/);
  await button('bank-edit-save').click();await page.locator('#qw-bank-search').waitFor();
  const saved=await record();
  for(const [key,value] of Object.entries(values))assert.equal(saved.task[key],value);
  await edit('motion');await fill('prompt','Отменённая правка');await button('bank-edit-back').click();
  await page.locator('#qw-bank-search').waitFor();assert.equal((await record()).task.prompt,values.prompt);
  await edit('distance');await fill('comment','Второе решение.');await button('bank-edit-save').click();
  await page.locator('[data-bank-view="motion"]').click();await page.locator('[data-bank-add="motion"]').click();
  await page.locator('#qw-task-editor').waitFor();await shot('document');
  if(before)return;
  assert.match(await page.locator('.qw-work-identity').innerText(),/копия №/);
  for(const [key,value] of Object.entries(values))await fill(key,value+' Уточнение.');
  await bank();await page.locator('.global-bar [data-target=work]').click();
  const update=async()=>{
   await page.locator('[data-work-update-original]').click();
   await page.waitForFunction(()=>!document.querySelector('[data-work-update-original]').disabled);
  };
  accept=false;await update();assert.match(confirmation,/Условие, Ответ, Подробное решение, Критерии/);
  assert.equal((await record()).revision,saved.revision);
  await page.evaluate(async()=>{
   const repo=await qwBankOpen(),r=await repo.getTask('motion');r.topic='Механика';r.task.topic=r.topic;
   await repo.updateTask(r.id,r,r.revision);
  });
  accept=true;await update();
  await page.waitForFunction(async()=> (await (await qwBankOpen()).getTask('motion')).task.answer.endsWith('Уточнение.'));
  const updated=await record();
  for(const [key,value] of Object.entries(values))assert.equal(updated.task[key],value+' Уточнение.');
  assert.equal(updated.topic,'Механика');assert.equal(updated.createdAt,saved.createdAt);
  assert.equal(updated.bankNumber,saved.bankNumber);assert.deepEqual(updated.task.tags,['механика']);
  const org=await page.evaluate(async()=>(await qwBankOpen()).organization());
  assert.deepEqual(org.favorites,['motion']);assert.deepEqual(org.collections[0].ids,['motion']);
  await update();assert.equal((await record()).revision,updated.revision);
  await fill('comment','Новое решение в документе');
  await page.evaluate(async()=>{
   const repo=await qwBankOpen(),r=await repo.getTask('motion');r.task.answer='Другой ответ банка';await repo.updateTask(r.id,r,r.revision);
  });
  await update();
  await page.waitForFunction(async()=>(await (await qwBankOpen()).getTask('motion')).task.comment==='Новое решение в документе');
  assert.equal((await record()).task.answer,'Другой ответ банка');
  await fill('answer','Ответ из документа');await update();
  assert.match(await page.locator('#qw-bank-edit-error').innerText(),/уже изменён раздел «Ответ»/);
  await shot('conflict');
  assert.equal((await record()).task.answer,'Другой ответ банка');
  const local=await page.evaluate(()=>JSON.parse(localStorage.getItem(QW_KEY)));
  assert.equal(local.tasks[0].answer,'Ответ из документа');
  const validation=await page.evaluate(doc=>{
   const base=doc.tasks[0].source.textBase,roundTrip=qwValidate(doc).tasks[0].source.textBase;
   delete doc.tasks[0].source.textBase;
   const legacy=qwValidate(doc).tasks[0].source;
   doc.tasks[0].source.textBase={...base,prompt:'broken'};
   let rejected=false;try{qwValidate(doc);}catch{rejected=true;}
   return {base,roundTrip,legacy,rejected};
  },local);
  assert.deepEqual(validation.roundTrip,validation.base);
  assert.equal(validation.legacy.textBase,undefined);assert.equal(validation.rejected,true);
  await page.reload();await page.locator('.global-bar [data-target=work]').click();
  await update();assert.match(await page.locator('#qw-bank-edit-error').innerText(),/уже изменён раздел/);
  await fill('answer',updated.task.answer);await fill('criteria','Новые критерии');
  await page.evaluate(()=>{
   const write=Storage.prototype.setItem;
   Storage.prototype.setItem=function(key,value){
    if(key===QW_KEY){Storage.prototype.setItem=write;throw Error('Тестовый отказ записи');}
    return write.call(this,key,value);
   };
  });
  await update();assert.match(await page.locator('#qw-bank-edit-error').innerText(),/Черновик документа не записан/);
  assert.equal((await record()).task.criteria,updated.task.criteria);
  await update();assert.equal((await record()).task.criteria,'Новые критерии');
  assert.deepEqual(errors,[]);
  console.log('PASS ordinary bank and work editors, four sections, cancel, reopen, identity, merge, no-op, conflict and reload');
 } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
