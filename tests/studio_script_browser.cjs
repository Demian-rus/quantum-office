const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
(async()=>{
 const out=path.resolve(process.env.QO_STUDIO_EVIDENCE||'evidence/studio-checks');await fs.mkdir(out,{recursive:true});
 const browser=await chromium.launch();
 try{
  const p=await browser.newPage({offline:true,viewport:{width:1600,height:900},colorScheme:'light'});
  p.on('dialog',d=>d.accept());p.setDefaultTimeout(5000);
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);await p.locator('.global-bar [data-target=studio]').click();
  const ms=k=>p.locator('[data-ms="'+k+'"]'),doc=()=>p.evaluate(()=>structuredClone(materialSession.doc));
  const insert=async kind=>{await ms('insert-kind').selectOption(kind);await ms('insert').click();};
  await ms('new').click();await ms('newtype').selectOption('script');await ms('new-title').fill('Почему нельзя складывать знаменатели дробей');await ms('new-title').press('Enter');
  await p.waitForFunction(()=>document.activeElement?.matches('[data-ms-text]'));
  assert.equal(await ms('title').inputValue(),'Почему нельзя складывать знаменатели дробей');
  for(const [i,[name,time,voice]] of [
   ['Вступление','00:00–00:30','Две половины дают целое. Если сложить знаменатели, получится две четверти — всего половина. Что пошло не так?'],
   ['Общая единица','00:30–01:30','Знаменатель показывает, на сколько равных частей разделено целое. Одну вторую и одну треть удобно выразить в шестых долях.'],
   ['Проверка ответа','01:30–02:00','Три шестых и две шестых дают пять шестых. Новый результат больше каждой из исходных положительных дробей.']
  ].entries()){
   if(i){await (i===1?ms('add-section'):ms('outline').getByRole('button',{name:'+ Добавить раздел'})).click();
    assert.equal(await p.locator('[data-block=title]').nth(i).evaluate(el=>document.activeElement===el),true);}
   const section=p.locator('[data-section]').nth(i);
   await section.locator('[data-block=title]').fill(name);await section.locator('.ms-timing input').fill(time);
   await section.locator('[data-ms-text]').first().fill(voice);
   if(i===0){await insert('note');await p.locator('.ms-note-object [contenteditable]').fill('Показать половины круга и сделать паузу.');}
   if(i===1){
    const fixture=await browser.newPage();await fixture.setContent('<div style="background:#edf5ef;padding:14px;font:28px Georgia;width:260px">½ + ⅓ = ³⁄₆ + ²⁄₆</div>');
    const buffer=await fixture.locator('div').screenshot();await fixture.close();await ms('images').setInputFiles({name:'sixths.png',mimeType:'image/png',buffer});
    await section.locator('figure img').waitFor();
   }
  }
  const original=await doc();
  const moving=p.locator('[data-section]').nth(1).locator('[data-ms-object]').first();
  const movingId=await moving.getAttribute('data-ms-object');
  await moving.locator('.ms-object-menu summary').click();await moving.locator('[data-ms-object-action=up]').click();
  assert.equal((await doc()).blocks[0].items.at(-1).id,movingId);
  await ms('undo').click();assert.deepEqual((await doc()).blocks,original.blocks);
  const last=p.locator('[data-section]').last();
  await last.locator('.ms-section-head summary').click();await last.locator('[data-block=duplicate]').click();
  assert.equal((await doc()).blocks.length,4);
  const dup=p.locator('[data-section]').last();await dup.locator('.ms-section-head summary').click();await dup.locator('[data-block=up]').click();
  let clone=p.locator('[data-section]').nth(2);await clone.locator('.ms-section-head summary').click();await clone.locator('[data-block=delete]').click();
  assert.deepEqual((await doc()).blocks,original.blocks);
  const third=p.locator('[data-section]').nth(2);await third.locator('[data-block=collapse]').click();
  assert.equal(await third.locator('[contenteditable]').count(),0);
  await ms('outline').getByRole('button',{name:/Вступление/}).click();
  await p.locator('.ms-scroll').evaluate(el=>el.scrollTop=0);
  await p.screenshot({path:path.join(out,'script.png')});
  await p.evaluate(()=>materialFlush());const before=await doc();
  await ms('read').click();assert.equal(await p.locator('.ms-reading-page aside').count(),0);
  await ms('notes').check();assert.match(await p.locator('.ms-reading-page aside').innerText(),/паузу/);
  await ms('notes').uncheck();await ms('next').click();await p.locator('.ms-reading-page img').waitFor();await ms('pictures').uncheck();
  assert.equal(await p.locator('.ms-reading-page img').count(),0);await ms('pictures').check();await ms('zoom').selectOption('150');
  await p.screenshot({path:path.join(out,'reading.png')});
  if(await ms('full').count()){await ms('full').click();await p.waitForFunction(()=>document.fullscreenElement===document.getElementById('material-studio'));await ms('full').click();await p.waitForFunction(()=>!document.fullscreenElement);}
  await ms('back').click();assert.deepEqual(await doc(),before);
  await fs.writeFile(path.join(out,'script.qmaterial'),JSON.stringify(before,null,2));
  console.log('PASS three timed sections, nested illustration and director note, duplicate/move/delete/collapse, reader navigation/zoom/toggles, model unchanged');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
