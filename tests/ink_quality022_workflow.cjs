/* End-to-end author workflow using the real production HTML and browser PDF. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),{chromium}=require('playwright');
(async()=>{
 const html=await fs.readFile('Quantum-Office.html'),server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const browser=await chromium.launch();
 try{
  const ctx=await browser.newContext({viewport:{width:1600,height:1100}}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('http://127.0.0.1:'+server.address().port);
  const oldText='LEGACY_SOLUTION_DO_NOT_PRINT',oldAnswer='AUTO_ANSWER_DO_NOT_PRINT';
  await p.evaluate(async({oldText,oldAnswer})=>{
   route('work');await qwBankRepository.open();
   const t=qwTask('graph');t.prompt='График зависимости координаты от времени.';t.answer=oldAnswer;t.comment=oldText;t.graph={...t.graph,points:[{x:0,y:0},{x:2,y:4}]};
   await qwBankRepository.createTask({id:'workflow-a',subject:'physics',task:t});
   const q=qwTask('short');q.prompt='Второе задание без решения.';q.answer='AUTO_SECOND_ANSWER';
   await qwBankRepository.createTask({id:'workflow-b',subject:'physics',task:q});
   await qwBankEdit('workflow-a');
  },{oldText,oldAnswer});
  await p.locator('[data-bank-tab=comment]').click();
  const embedded=p.locator('.qw-ink-embedded iframe');await embedded.waitFor({timeout:15000});
  assert.equal(await p.locator('dialog.qw-ink-dialog').count(),0);
  const f=p.frameLocator('.qw-ink-embedded iframe'),sheet=f.frameLocator('#publication'),layer=sheet.locator('.ink-layer').first(),images=sheet.locator('[data-ink-image]');
  await layer.waitFor();assert.equal(await f.locator('#back').isVisible(),false);
  assert.equal(await p.locator('[data-bank-live=comment]').isVisible(),false);
  await f.locator('#select').click();await f.locator('#image-copy').waitFor();
  assert.equal(await f.locator('#image-copy').textContent(),'Копировать рисунок из условия');
  await f.locator('#image-copy').click();await images.first().waitFor({state:'attached'});
  assert.equal(await images.count(),1);
  // A circle and a pen stroke at different points; image erasure must remain opt-in.
  const xy=async(x,y)=>{const a=await layer.boundingBox();return [a.x+x*a.width/210,a.y+y*a.height/297];};
  async function drag(x,y,u,v){await p.mouse.move(...await xy(x,y));await p.mouse.down();await p.mouse.move(...await xy(u,v),{steps:8});await p.mouse.up();}
  await f.locator('#zoom').selectOption('0.75');
  await f.locator('#pen').click();await drag(25,70,42,76);
  await f.locator('#shape').click();await f.locator('[data-kind=rectangle]').click();await drag(20,40,40,55);
  const objects=sheet.locator('[data-stroke]');assert.equal(await objects.count(),3);
  await f.locator('#eraser').click();
  assert.equal(await f.locator('#erase-shapes').isChecked(),false);assert.equal(await f.locator('#erase-images').isChecked(),false);
  await drag(25,70,42,76);assert.equal(await objects.count(),2);assert.equal(await images.count(),1);
  await drag(20,40,40,40);assert.equal(await objects.count(),2);
  await f.locator('#erase-shapes').check();await drag(20,40,40,40);assert.equal(await objects.count(),1);
  // Erase at the actual image centre, using its current SVG frame geometry.
  const center=await images.first().locator('svg').first().boundingBox();await p.mouse.move(center.x+center.width/2,center.y+center.height/2);await p.mouse.down();await p.mouse.up();assert.equal(await images.count(),1);
  await f.locator('#erase-images').check();await p.mouse.move(center.x+center.width/2,center.y+center.height/2);await p.mouse.down();await p.mouse.up();assert.equal(await images.count(),0);
  await f.locator('#undo').click();await images.first().waitFor({state:'attached'});assert.equal(await images.count(),1);
  await f.locator('#redo').click();assert.equal(await images.count(),0);await f.locator('#undo').click();await images.first().waitFor({state:'attached'});
  await f.locator('#pen').click();await drag(25,75,42,81);
  await f.locator('#add').click();await sheet.locator('.ink-layer').last().waitFor();assert.equal(await sheet.locator('main>.qw-print-page').count(),2);
  await f.locator('#save').click();await f.getByText('Сохранена редакция 1',{exact:true}).waitFor();
  await p.locator('[data-bank-tab=prompt]').click();await embedded.waitFor({state:'detached'});
  await p.locator('[data-bank-tab=comment]').click();await images.first().waitFor({state:'attached'});assert.equal(await sheet.locator('main>.qw-print-page').count(),2);
  const saved=await p.evaluate(async()=>{const r=await qwBankRepository.readInk('workflow-a');return {comment:r.task.task.comment,answer:r.task.task.answer,images:r.resources.length,revision:r.ink.revision};});
  assert.deepEqual(saved,{comment:oldText,answer:oldAnswer,images:1,revision:1});
  await p.locator('[data-bank-tab=prompt]').click();await embedded.waitFor({state:'detached'});
  await p.locator('[data-qw-action=bank-edit-back]').click();
  // Prepare one immutable work and capture the actual two print invocations.
  await p.evaluate(async()=>{
   route('work');const rows=await Promise.all(['workflow-a','workflow-b'].map(id=>qwBankRepository.getTask(id)));
   qwDoc={...qwProject(),layout:'booklet',tasks:rows.map(r=>({...r.task,source:qwBankSource(r)}))};
   window.__printedPair=[];window.__missing=[];
   window.confirm=text=>{window.__missing.push(text);return true;};
   qwPrintPreparedFrame=(frame)=>{window.__printedPair.push(frame.contentDocument.documentElement.outerHTML);frame.contentWindow.dispatchEvent(new Event('afterprint'));};
   await qwPreview();
  });
  await p.locator('[data-ink-export=teacher]').check();await p.locator('[data-qw-action=preview-pdf]').click();
  await p.waitForFunction(()=>window.__printedPair?.length===2,{},{timeout:20000});
  const outputs=await p.evaluate(()=>({html:window.__printedPair,missing:window.__missing}));
  assert.ok(outputs.missing.some(s=>/заданий 2/.test(s)));
  await p.locator('.qw-ink-export-mount').waitFor({state:'detached'});
  assert.equal(await p.locator('dialog.qw-ink-dialog').count(),0);
  const [student,teacher]=outputs.html;const numbering=[];
  for(const s of outputs.html){assert.doesNotMatch(s,/LEGACY_SOLUTION_DO_NOT_PRINT|AUTO_ANSWER_DO_NOT_PRINT|AUTO_SECOND_ANSWER/);assert.doesNotMatch(s,/class="qw-answer-caption"/);}
  assert.doesNotMatch(student,/data-ink-image=|class="ink-layer"/);assert.match(teacher,/data-ink-image=/);
  await fs.mkdir('evidence/ink-quality02',{recursive:true});
  for(const [name,markup] of [['workflow-student',student],['workflow-teacher',teacher]]){
   const tab=await ctx.newPage();await tab.setContent(markup);await tab.evaluate(()=>document.fonts.ready);
   const nums=await tab.locator('.qw-task-number').allTextContents();assert.equal(nums.length,2);numbering.push(nums);
   if(name==='workflow-teacher')assert.ok(await tab.locator('main>.qw-print-page').count()>=3);
   await tab.pdf({path:'evidence/ink-quality02/'+name+'.pdf',preferCSSPageSize:true,printBackground:true});await tab.close();
  }
  assert.deepEqual(numbering[0],numbering[1],'the same selection and numbering in both PDF documents');
  assert.deepEqual(errors,[]);console.log('PASS inline bank Ink, optional erasure, history, legacy fields, paired export, missing solution, student isolation, no automatic answer');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
