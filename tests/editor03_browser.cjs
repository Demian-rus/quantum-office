const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

(async()=>{
 const out=process.env.QW_EVIDENCE||'evidence/editor-03',errors=[];
 fs.mkdirSync(out,{recursive:true});
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'qo-editor03-'));
 let context,page;
 const loc=s=>page.locator(s);
 async function open(){
  context=await chromium.launchPersistentContext(profile,{channel:'chromium',headless:true,permissions:['clipboard-read','clipboard-write'],offline:true,colorScheme:'light',viewport:{width:1500,height:1010}});
  page=context.pages()[0];page.setDefaultTimeout(6500);
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
 }
 async function transfer(selector,type,data){
  await loc(selector).evaluate(async(node,{type,data})=>{
   const dt=new DataTransfer();
   const blob=await (await fetch(data)).blob();
   dt.items.add(new File([blob],'image.png',{type:'image/png'}));
   const options={bubbles:true,cancelable:true};
   node.dispatchEvent(type==='paste'?new ClipboardEvent(type,{...options,clipboardData:dt}):new DragEvent(type,{...options,dataTransfer:dt}));
  },{type,data});
 }
 try{
  await open();
  const {images,initial}=await page.evaluate(async()=>{
   const images=['Площадь под графиком скорости','Проверка по средней скорости','Ответ в единицах СИ','Распределение баллов'].map((title,i)=>{
    const c=document.createElement('canvas');c.width=860;c.height=225;
    const g=c.getContext('2d');g.fillStyle='#f4f8fc';g.fillRect(0,0,c.width,c.height);
    g.strokeStyle='#dce7f2';for(let x=0;x<860;x+=26)g.strokeRect(x,0,26,225);
    for(let y=0;y<225;y+=26)g.strokeRect(0,y,860,26);
    g.fillStyle='#153249';g.font='bold 30px Arial';g.fillText(title,38,55);
    if(i>1){g.font='32px Arial';g.fillText(i===2?'16 м = 0,016 км':'Модель и расчёт — по 1 баллу',40,135);return c.toDataURL();}
    g.font='italic 42px Georgia';g.fillText(i?'vср = (2 + 6) / 2 = 4 м/с':'s = 2 · 4 + (6 − 2) · 4 / 2',40,121);
    g.fillStyle='#14684c';g.fillText(i?'s = 4 · 4 = 16 м':'s = 8 + 8 = 16 м',40,184);
    return c.toDataURL();
   });
   const r=await qwBankOpen(),task=qwTask('graph');
   Object.assign(task,{prompt:'Тележка движется по прямому рельсу. На графике показана зависимость скорости от времени. Какой путь прошла тележка за первые 4 с?',comment:'Скорость положительна. Путь равен площади трапеции под графиком. Проверим результат двумя способами.',answer:'16 м',criteria:'За верный способ и результат — 2 балла.'});
   Object.assign(task.graph,{xlabel:'t, с',ylabel:'v, м/с',points:[{x:0,y:2,label:''},{x:4,y:6,label:''}]});
   await r.createTask({id:'cart',subject:'physics',grade:'9',topic:'Кинематика',task});
   const initial=await r.getTask('cart');route('bank');return {images,initial};
  });
  await loc('[data-bank-edit=cart]').click();
  const tab=k=>loc('[data-bank-tab='+k+']').click();
  const solution='[data-bank-live=comment]';
  for(const width of [1500,1100,880]){
   await page.setViewportSize({width,height:1010});
   const positions=[];
   for(const key of ['prompt','answer','comment','criteria']){
    await tab(key);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    positions.push(await loc('.qw-edit-scroll').evaluate(e=>e.getBoundingClientRect().top));
   }
   assert.equal(new Set(positions).size,1,'Toolbar shifts at '+width);
  }
  await page.setViewportSize({width:1500,height:1010});await tab('prompt');
  await loc('.qw-bank-edit-side').screenshot({path:out+'/metadata.png'});
  const primary=loc('[data-bank-live-figure] figure');await primary.click();
  await loc('[data-ill-field=width]').fill('39');await loc('[data-ill-field=width]').press('Tab');
  await loc('[data-bank-format=undo]').click();await primary.click();
  await loc('[data-picture-settings]').click();await loc('[data-ill-field=caption]').fill('Контрольный график');await loc('[data-ill-field=caption]').press('Tab');
  assert.equal(await loc('#qw-bank-field-prompt [data-edit-figure]:visible').count(),1);
  await loc('[data-bank-format=undo]').click();await primary.click();
  await loc('[data-ill-action=edit]').click();await loc('#qw-visual-stage svg').waitFor();await loc('[data-qw-action=visual-apply]').click();
  await tab('comment');await loc(solution).click();await page.keyboard.press('Control+End');
  await page.evaluate(async data=>{
   const blob=await (await fetch(data)).blob();
   await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
   document.addEventListener('paste',e=>{window.trustedPaste=e.isTrusted;},{once:true,capture:true});
  },images[0]);
  await page.keyboard.press('Control+v');
  const gallery=loc('#qw-bank-field-comment [data-edit-figure]');
  await gallery.first().waitFor();assert.equal(await page.evaluate(()=>window.trustedPaste),true);
  const pasted=await gallery.first().locator('img').getAttribute('src');
  const chooser=page.waitForEvent('filechooser');await loc('[data-bank-visual=image]').click();
  const picker=await chooser;await tab('prompt');
  await picker.setFiles({name:'second.png',mimeType:'image/png',buffer:Buffer.from(images[1].split(',')[1],'base64')});
  await tab('comment');await gallery.nth(1).waitFor();
  await page.setViewportSize({width:1500,height:500});
  const offset=await loc('.qw-edit-scroll').evaluate(e=>{e.scrollTop=75;return e.scrollTop;});assert.ok(offset>0);
  const beforeSelect=await loc('.qw-edit-scroll').evaluate(e=>[e.scrollTop,e.scrollHeight,e.getBoundingClientRect().top]);
  // Click the visible centre. Locator.click scrolls a partially visible figure before pointerdown.
  const visible=await gallery.first().boundingBox();await page.mouse.click(visible.x+visible.width/2,visible.y+visible.height/2);
  assert.deepEqual(await loc('.qw-edit-scroll').evaluate(e=>[e.scrollTop,e.scrollHeight,e.getBoundingClientRect().top]),beforeSelect);
  await tab('prompt');await tab('comment');assert.equal(await loc('.qw-edit-scroll').evaluate(e=>e.scrollTop),offset);
  await page.setViewportSize({width:1500,height:1010});await gallery.first().click();
  const grip=gallery.first().locator('[data-resize-figure=se]');await grip.scrollIntoViewIfNeeded();
  const box=await grip.boundingBox();await page.mouse.move(box.x+5,box.y+5);await page.mouse.down();await page.mouse.move(box.x+61,box.y+5,{steps:6});await page.mouse.up();
  const width=loc('[data-ill-field=width]'),resized=Number(await width.inputValue());assert.ok(resized>46);
  await loc('[data-bank-format=undo]').click();assert.equal(await width.inputValue(),'46');
  await loc('[data-bank-format=redo]').click();assert.equal(Number(await width.inputValue()),resized);
  await loc('[data-ill-action=edit]').click();await loc('.ms-illustration [data-tool=arrow]').waitFor();
  await loc('[data-ie=ratio]').selectOption('1.7777777777777777');
  await loc('[data-ie=apply]').click();await loc('.ms-illustration').waitFor({state:'detached'});
  await loc('[data-ill-action=edit]').click();await loc('[data-ie=reset]').click();await loc('[data-ie=apply]').click();
  await loc('.ms-illustration').waitFor({state:'detached'});
  await loc('[data-ill-action=edit]').click();await loc('.ms-illustration [data-tool=arrow]').click();
  const canvas=loc('.ms-illustration .ie-surface canvas');const rect=await canvas.boundingBox();
  await page.mouse.move(rect.x+rect.width*.72,rect.y+rect.height*.72);await page.mouse.down();await page.mouse.move(rect.x+rect.width*.59,rect.y+rect.height*.72,{steps:5});await page.mouse.up();
  await loc('[data-ie=apply]').click();await loc('.ms-illustration').waitFor({state:'detached'});
  await loc('[data-picture-settings]').click();
  await loc('[data-ill-field=caption]').fill('Разбиение трапеции');await loc('[data-ill-field=caption]').press('Tab');
  await gallery.first().click();
  await loc('.qw-edit-scroll').evaluate(e=>e.scrollTop=0);await page.screenshot({path:out+'/solution.png'});
  await tab('answer');await transfer('[data-bank-live=answer]','drop',images[2]);await loc('#qw-bank-field-answer [data-edit-figure]').waitFor();
  await tab('criteria');await loc('[data-bank-visual=diagram]').click();await loc('[data-qw-action=visual-apply]').click();
  await loc('[data-bank-tab=criteria]').waitFor();await tab('criteria');
  await loc('#qw-bank-field-criteria [data-edit-figure]').waitFor();
  await loc('#qw-bank-field-criteria [data-edit-figure]').click();await loc('[data-ill-action=delete]').click();
  await transfer('[data-bank-live=criteria]','paste',images[3]);await loc('#qw-bank-field-criteria [data-edit-figure]').waitFor();
  await tab('prompt');await loc('[data-bank-live-figure] svg').waitFor();await page.screenshot({path:out+'/condition.png'});
  await loc('[data-qw-action=bank-edit-save]').click();await loc('[data-bank-edit=cart]').waitFor();
  await context.close();await open();
  const saved=await page.evaluate(async()=>{
   const r=await qwBankOpen(),record=await r.getTask('cart'),bank=await r.exportBank();
   if(bank.version!==4||JSON.stringify(bank.items[0].task.illustrations)!==JSON.stringify(record.task.illustrations))throw Error('QWBANK');
   const diag=await r.assetDiagnostics({clean:true});if(diag.references!==5||diag.orphans)throw Error('Missing raster references');
   const invalid=structuredClone(bank);invalid.items[0].task.illustrations[0].illustration.original='data:image/png;base64,QUJD';
   invalid.checksum=bankHash(JSON.stringify(invalid.items));
   let rejected=false;try{await r.importBank(invalid);}catch{rejected=true;}
   if(!rejected)throw Error('Imported damaged original');
   const archive=await r.createVerifiedBackup();
   await r.deleteTask(record.id,record.revision);await r.assetDiagnostics({clean:true});
   await r.importBank(bank);
   if(JSON.stringify((await r.getTask('cart')).task.illustrations)!==JSON.stringify(record.task.illustrations))throw Error('QWBANK reimport');
   const plan=await r.inspectRestore(archive);
   await r.restoreVerifiedBackup({token:plan.token,mode:'replace'});
   const copy=await r.getTask('cart');if(JSON.stringify(copy.task)!==JSON.stringify(record.task))throw Error('restore');
   route('bank');return copy;
  });
  assert.equal(saved.bankNumber,initial.bankNumber);assert.equal(saved.task.figure,'graph');assert.deepEqual(saved.task.graph,initial.task.graph);
  assert.equal(saved.task.prompt,initial.task.prompt);const items=saved.task.illustrations;
  assert.deepEqual(items.map(a=>a.part),['solution','solution','answer','criteria']);
  assert.equal(items[0].width,resized);assert.equal(items[0].illustration.original,pasted);assert.equal(items[0].illustration.layers.length,1);
  assert.equal(items[1].data,images[1]);
  await loc('#qw-bank-preview .qw-bank-solution summary').click();assert.equal(await loc('#qw-bank-preview .qw-bank-solution img').count(),4);
  await loc('[data-bank-edit=cart]').click();await tab('comment');await loc('#qw-bank-field-comment [data-edit-figure]').first().click();await loc('[data-ill-action=edit]').click();
  await loc('[data-ie=cancel]').click();
  await loc('[data-ill-action=copy]').click();assert.equal(await loc('#qw-bank-field-comment [data-edit-figure]').count(),3);
  const replacement=page.waitForEvent('filechooser');await loc('[data-ill-action=replace]').click();
  await (await replacement).setFiles({name:'replace.png',mimeType:'image/png',buffer:Buffer.from(images[3].split(',')[1],'base64')});
  await page.waitForFunction(url=>document.querySelector('#qw-bank-field-comment [data-edit-figure].is-selected img')?.src===url,images[3]);
  await loc('[data-bank-format=undo]').click();await loc('[data-bank-format=undo]').click();
  assert.equal(await loc('#qw-bank-field-comment [data-edit-figure]').count(),2);
  await loc('[data-qw-action=bank-edit-back]').click();
  await loc('[data-bank-add=cart]').click();await page.waitForFunction(()=>qwDoc.tasks.some(t=>t.source?.id==='cart'));
  const work=await page.evaluate(()=>qwValidate(qwDoc));assert.equal(work.version,2);
  assert.deepEqual(work.tasks.at(-1).illustrations,items);
  const download=page.waitForEvent('download');await page.evaluate(()=>qwSaveFile());
  const bytes=fs.readFileSync(await (await download).path());
  page.once('dialog',d=>d.accept());await page.evaluate(()=>qwNew());
  await loc('#qw-file').setInputFiles({name:'cart.qwork',mimeType:'application/json',buffer:bytes});
  await page.waitForFunction(()=>qwDoc.tasks.at(-1)?.source?.kind==='bank');
  assert.deepEqual(await page.evaluate(()=>qwDoc.tasks.at(-1).illustrations),items);
  const paper=await context.newPage();
  for(const orientation of ['portrait','landscape'])for(const teacher of [false,true]){
   const html=await page.evaluate(({work,orientation,teacher})=>{
    const doc={...work,layout:'booklet',printSettings:{...qwPrintSettings(),profile:'exam',orientation}};
    return qwPrintDocumentHTML(doc,teacher,{format:teacher?'answers':'booklet',keyMode:'detailed',includePrompt:true,includeCriteria:true});
   },{work,orientation,teacher});
   await paper.setContent(html);await paper.evaluate(()=>window.qwPrintReady);
   assert.equal(await paper.evaluate(()=>window.__qwPrintError||''),'');
   assert.ok((await paper.locator('body').innerText()).includes('№ 1 ('+String(saved.bankNumber).padStart(5,'0')+').'));
   assert.ok(await paper.locator('figure svg').count());assert.equal(await paper.locator('.qw-gallery-item img').count(),teacher?4:0);
   if(!teacher)assert.ok(!html.includes(images[1]));
   await paper.pdf({path:out+'/'+(teacher?'teacher':'student')+'-'+orientation+'.pdf',preferCSSPageSize:true,printBackground:true});
  }
  await tab('comment');
  await loc(solution).click();await page.keyboard.press('Control+End');
  await page.bringToFront();
  await page.evaluate(async data=>navigator.clipboard.write([new ClipboardItem({'image/png':await (await fetch(data)).blob()})]),images[0]);
  await page.keyboard.press('Control+Home');await page.keyboard.press('Control+v');
  await loc('[data-bank-live=comment] [data-inline-gallery="0"] img').first().waitFor();
  assert.equal(await page.evaluate(()=>qwDoc.tasks.at(-1).illustrations.at(-1).afterBlock),0);
  assert.equal(await page.evaluate(()=>qwLiveSource(document.querySelector('[data-bank-live=comment]'))),initial.task.comment);
  await loc('[data-bank-format=undo]').click();await loc(solution).click();await page.keyboard.press('Control+End');
  await page.evaluate(()=>navigator.clipboard.writeText(' Текст с формулой \\\\(v=at\\\\)'));
  await page.keyboard.press('Control+v');assert.match(await loc('[data-bank-task-field=comment]').inputValue(),/Текст с формулой/);
  const reveal=async selector=>{if(!await loc(selector).isVisible())await loc('.qw-tool-line').getByText('Ещё ▾',{exact:true}).click();};
  await reveal('[data-bank-format-select=formula]');await loc('[data-bank-format-select=formula]').selectOption('fraction');
  await loc('[data-node=frac] input').first().fill('a');await loc('[data-node=frac] input').last().fill('b');await loc('[data-eq-apply]').click();await reveal('[data-bank-format=table]');await loc('[data-bank-format=table]').click();
  assert.ok(await loc(solution+' math').count());assert.ok(await loc(solution+' table').count());
  await loc('[data-bank-visual=graph]').click();await loc('[data-qw-action=visual-apply]').click();
  await page.waitForFunction(()=>qwDoc.tasks.at(-1).illustrations.some(a=>a.kind==='graph'&&a.part==='solution'));
  assert.deepEqual(await page.evaluate(()=>qwDoc.tasks.at(-1).graph),initial.task.graph);
  assert.equal(await page.evaluate(()=>qwDoc.tasks.at(-1).prompt),initial.task.prompt);
  assert.deepEqual(errors,[]);console.log('PASS section routing, trusted Ctrl+V and simulated drop, file origin, resize, history, Studio layers, restart, backup, QWBANK, QWORK, bank numbering, student and teacher A4');
 }finally{await context?.close();if(path.dirname(path.resolve(profile))===path.resolve(os.tmpdir())&&path.basename(profile).startsWith('qo-editor03-'))fs.rmSync(profile,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
