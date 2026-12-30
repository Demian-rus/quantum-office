/* PRODUCT-QUALITY-01G: real bank tabs, image file chooser, recovery, legacy sheet and paired PDF. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),{chromium}=require('playwright');
(async()=>{
 const html=await fs.readFile('Quantum-Office.html'),old=process.env.QO_ACCEPTED_HTML?await fs.readFile(process.env.QO_ACCEPTED_HTML):null;
 const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(req.url==='/accepted'&&old?old:html);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const browser=await chromium.launch();
 const out='evidence/product-quality01g';await fs.mkdir(out,{recursive:true});
 try{
  const ctx=await browser.newContext({viewport:{width:1600,height:1100}}),errors=[],url='http://127.0.0.1:'+server.address().port;
  async function fresh(){const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());await p.goto(url);return p;}
  let p=await fresh();
  const pngs=await p.evaluate(()=>['#2156a8','#ac5031'].map(color=>{const c=document.createElement('canvas');c.width=180;c.height=100;const x=c.getContext('2d');x.fillStyle='white';x.fillRect(0,0,180,100);x.fillStyle=color;x.fillRect(20,15,140,70);return c.toDataURL('image/png').split(',')[1];}));
  const prompt='**Определите скорость** тела. Используйте формулу \\(v=s/t\\).';
  await p.evaluate(async prompt=>{
   route('work');await qwBankRepository.open();
   for(const [id,text] of [['refresh-empty',prompt],['refresh-objects','**Рассчитайте путь** тела.'],['refresh-legacy','**Найдите ускорение** тела.']]){
    const t=qwTask('short');t.prompt=text;t.answer='AUTO_ANSWER_NEVER_PRINT';t.comment='OLD_TEXT_NEVER_PRINT';await qwBankRepository.createTask({id,subject:'physics',task:t});
   }
   await qwBankEdit('refresh-empty');
  },prompt);
  const ink=()=>p.frameLocator('.qw-ink-embedded iframe'),sheet=()=>ink().frameLocator('#publication'),layer=()=>sheet().locator('.ink-layer').first(),objects=()=>sheet().locator('[data-stroke]');
  const idle=()=>p.waitForFunction(()=>window.QuantumOfficeInkHost?.captureRecovery&&!window.QuantumOfficeInkHost.busy?.());
  const capture=async()=>{await idle();return p.evaluate(()=>QuantumOfficeInkHost.captureRecovery());};
  const go=async key=>{await p.locator('[data-bank-tab='+key+']').click();if(key==='comment'){await layer().waitFor();await idle();}};
  const open=async(id,key='prompt')=>{await p.evaluate(({id,key})=>qwBankEdit(id,null,{},null,key),{id,key});if(key==='comment'){await layer().waitFor();await idle();}};
  const save=async()=>{await p.locator('[data-qw-action=bank-edit-save]').click();await p.locator('.qw-ink-embedded').waitFor({state:'detached'});await p.locator('#qw-bank-list').waitFor();};
  const close=async()=>{await p.locator('[data-qw-action=bank-edit-back]').click();await p.locator('#qw-bank-list').waitFor();};
  const add=async(n,replace=false)=>{
   const chooser=p.waitForEvent('filechooser');await p.locator(replace?'[data-ill-action=replace]':'[data-bank-visual=image]').click();await (await chooser).setFiles({name:'source-'+n+'.png',mimeType:'image/png',buffer:Buffer.from(pngs[n],'base64')});
   await p.locator('[data-edit-figure].is-selected').waitFor();await p.waitForFunction(()=>!document.querySelector('.qw-bank-edit-dialog').qwBusy());
  };
  const remove=async()=>{await p.locator('[data-edit-figure]:visible').first().click();await p.locator('[data-ill-action=delete]').click();await p.locator('[data-edit-figure]:visible').waitFor({state:'detached'});};
  async function drag(x,y,u,v){const r=await layer().boundingBox();await p.mouse.move(r.x+r.width*x/210,r.y+r.height*y/297);await p.mouse.down();await p.mouse.move(r.x+r.width*u/210,r.y+r.height*v/297,{steps:8});await p.mouse.up();}
  // Owner's exact sequence, without copying an object into the empty model.
  await go('comment');const emptyBefore=await capture();assert.equal(emptyBefore.record.ink.pages[0].strokes.length,0);
  await go('prompt');await add(0);await go('comment');await ink().locator('#select').click();await ink().locator('#image-copy').waitFor();
  const added=await capture();assert.equal(added.record.source.illustrations.length,1);assert.notEqual(added.record.sourceHash,emptyBefore.record.sourceHash);
  await go('prompt');await remove();await go('comment');await ink().locator('#image-condition').waitFor({state:'hidden'});
  const removed=await capture();assert.equal(removed.record.source.illustrations?.length||0,0);assert.equal(removed.record.sourceHash,emptyBefore.record.sourceHash);assert.equal(await ink().locator('#update-condition').isVisible(),false);
  assert.equal(await sheet().locator('main>.qw-print-page').first().evaluate(e=>e.dataset.inkSheetProfile),'3');
  const sheetGeometry=await sheet().locator('main>.qw-print-page').first().evaluate(e=>({padding:getComputedStyle(e).paddingTop,content:getComputedStyle(e.querySelector('.qw-page-content')).height,rect:e.getBoundingClientRect().height}));
  assert.ok(Math.abs(parseFloat(sheetGeometry.padding)-14*96/25.4)<.2,'new pinned margin');
  await ink().locator('#zoom').selectOption('0.75');await ink().locator('#pen').click();await drag(25,75,60,78);await save();
  const emptySaved=await p.evaluate(async()=>{const r=await qwBankRepository.readInk('refresh-empty');return {r,status:(await qwBankRepository.inkReadiness(['refresh-empty']))['refresh-empty']};});
  assert.equal(emptySaved.status,'ready');assert.equal(emptySaved.r.ink.source.illustrations?.length||0,0);
  // Add, copy, then save an initial manuscript. Original and copied image
  // have independent content-addressed identities after a replacement.
  await open('refresh-objects');await add(0);await go('comment');await ink().locator('#zoom').selectOption('0.75');await ink().locator('#select').click();await ink().locator('#image-copy').click();await sheet().locator('[data-ink-image]').first().waitFor();
  await ink().locator('#pen').click();await drag(25,90,52,96);
  await ink().locator('#shape').click();await ink().locator('[data-kind=rectangle]').click();await drag(25,110,50,125);
  await ink().locator('#add').click();await sheet().locator('.ink-layer').last().waitFor();await ink().locator('#page').selectOption('0');
  await save();
  const initial=await p.evaluate(()=>qwBankRepository.readInk('refresh-objects'));assert.equal(initial.ink.ink.pages[0].strokes.length,3);assert.equal(initial.resources.length,1);
  // Reopen, replace original, explicit update and compare every coordinate.
  await open('refresh-objects');await p.locator('[data-edit-figure]:visible').first().click();await add(1,true);await go('comment');
  await ink().locator('#update-condition').waitFor();const beforeReplace=await capture();assert.equal(beforeReplace.record.sourceHash,initial.ink.sourceHash);
  await ink().locator('#update-condition').click();await ink().locator('#confirm-condition').waitFor();
  const replacement=await capture();assert.notEqual(replacement.record.sourceHash,initial.ink.sourceHash);
  assert.deepEqual(replacement.record.ink,initial.ink.ink);assert.deepEqual(replacement.resources,initial.resources);assert.equal(replacement.reviewRequired,true);
  await ink().locator('#confirm-condition').click();await idle();assert.equal((await capture()).reviewRequired,undefined);
  await go('prompt');await remove();await p.locator('[data-bank-source]').click();
  const long='**Рассчитайте путь** тела. \\(s=vt\\).\n\n'+Array.from({length:95},(_,i)=>'Строка '+(i+1)+'. Рассмотрите движение тела с постоянной скоростью.').join('\n\n');
  await p.locator('[data-bank-task-field=prompt]').fill(long);
  // Saving on the condition tab leads to the actionable review, not a dead end.
  await p.locator('[data-qw-action=bank-edit-save]').click();await ink().locator('#update-condition').waitFor();
  await p.locator('#qw-bank-edit-error:not([hidden])').waitFor();assert.equal(await p.locator('[data-bank-edit-state]').innerText(),'Изменения не сохранены');
  await ink().locator('#update-condition').click();await ink().locator('#confirm-condition').waitFor();
  const changed=await capture();assert.equal(changed.record.source.illustrations?.length||0,0);assert.equal(changed.reviewRequired,true);assert.equal(changed.record.source.prompt,long);console.log('Expanded condition',JSON.stringify({chars:long.length,pages:changed.record.layout.length,boxes:changed.record.layout.map(l=>l.boxes.length)}));assert.ok(changed.record.layout.length>=2);
  assert.deepEqual(changed.record.ink.pages.slice(0,initial.ink.ink.pages.length),initial.ink.ink.pages);
  assert.deepEqual(changed.resources,initial.resources);
  await p.screenshot({path:out+'/condition-review.png'});
  // waitForFunction treats an async predicate as a truthy Promise in some
  // Playwright releases. Poll the actual awaited database read instead.
  let checkpoint;for(let attempt=0;attempt<120;attempt++){
   checkpoint=await p.evaluate(()=>qwBankRepository.readInkRecovery('refresh-objects'));
   if(checkpoint?.inkDraft.reviewRequired===true&&checkpoint.inkDraft.record.sourceHash===changed.record.sourceHash)break;
   await new Promise(resolve=>setTimeout(resolve,250));
  }
  assert.equal(checkpoint.inkDraft.reviewRequired,true);assert.equal(checkpoint.inkDraft.record.sourceHash,changed.record.sourceHash);
  await p.waitForFunction(()=>document.querySelector('[data-ink-recovery-state]')?.textContent==='Черновик защищён',null,{timeout:30000});
  assert.equal(await p.evaluate(async()=> (await qwBankRepository.readInk('refresh-objects')).ink.sha256),initial.ink.sha256);
  // Reopen durable checkpoint with unresolved review.
  await p.close({runBeforeUnload:false});p=await fresh();await p.evaluate(()=>route('work'));await open('refresh-objects','comment');await ink().locator('#confirm-condition').waitFor();
  assert.deepEqual((await capture()).record.ink,changed.record.ink);
  await ink().locator('#confirm-condition').click();await idle();await save();
  const after=await p.evaluate(async()=>{
   const r=await qwBankRepository.readInk('refresh-objects'),archive=await qwBankRepository.createVerifiedBackup();
   return {r,versions:archive.meta.ink.versions.filter(a=>a.taskId==='refresh-objects'),status:(await qwBankRepository.inkReadiness(['refresh-objects']))['refresh-objects'],recovery:await qwBankRepository.readInkRecovery('refresh-objects')};
  });
  assert.equal(after.status,'ready');assert.equal(after.recovery,null);assert.equal(after.versions.length,2);assert.equal(after.versions[0].sha256,initial.ink.sha256);assert.deepEqual(after.r.ink.ink,changed.record.ink);
  // Actual baseline sheet generated by the accepted HTML; no new renderer
  // may rewrite its historical witness.
  let legacy=null;
  if(old){
   const oldCtx=await browser.newContext({viewport:{width:1600,height:1100}}),op=await oldCtx.newPage();await op.goto(url+'accepted'.replace(/^/,'/'));
   const task=await p.evaluate(async()=> (await qwBankRepository.getTask('refresh-legacy')).task);
   await op.evaluate(async task=>{await qwBankRepository.open();await qwBankRepository.createTask({id:'legacy-fixture',subject:'physics',task});await qwOpenInk({id:'legacy-fixture'});},task);
   await op.frameLocator('dialog.qw-ink-dialog iframe').frameLocator('#publication').locator('.ink-layer').first().waitFor();
   const oldSource=await op.evaluate(async()=>InkContract.condition((await qwBankRepository.readInk('legacy-fixture')).task.task));
   const layout=await op.frameLocator('dialog.qw-ink-dialog iframe').locator('html').evaluate(async(el,source)=>({source,layout:(await InkPublisher.prepared(source)).layout}),oldSource);
   legacy=layout;await oldCtx.close();
  }
  await open('refresh-legacy','comment');const seed=await capture();
  const legacyRecord=await ink().locator('html').evaluate(async(el,{seed,legacy})=>{
   const w=window,source=seed.record.source,proof=await InkPublisher.prepared(source,null,1);
   if(legacy){const witness=p=>[p.cssHash,p.boxes,p.lines];if(await w.InkContract.digest(proof.layout.map(witness))!==await w.InkContract.digest(legacy.layout.map(witness)))throw Error('Historical witness differs from accepted HTML');}
   const identity={bankId:seed.record.bankId,taskId:seed.record.taskId,born:seed.record.born,generation:seed.record.generation};
   const model=seed.record.ink;model.pages[0].strokes=[{id:'legacy-pen',tool:'pen',profile:'adaptive-pen-v1',color:'#000000',widthMm:.6,captureScale:1,points:[[25,70],[45,76]]}];
   return w.InkContract.attachment(identity,1,source,proof.layout,model);
  },{seed,legacy});
  await close();await p.evaluate(async record=>{const r=await qwBankRepository.getTask(record.taskId);await qwBankRepository.saveInk(record,r.revision,null,[]);},legacyRecord);
  await open('refresh-legacy','comment');const actual=await capture();assert.deepEqual(actual.record.layout,legacyRecord.layout);assert.deepEqual(actual.record.ink,legacyRecord.ink);assert.equal(await ink().locator('#confirm-condition').isVisible(),false);
  assert.equal(await sheet().locator('main>.qw-print-page').first().getAttribute('data-ink-sheet-profile'),null);
  // Palette: every swatch, three tools, regular/compact viewports; entire
  // 3px exterior outline must stay inside the scrollable options.
  for(const width of [1600,1100,980]){
   await p.setViewportSize({width,height:1000});await ink().locator('#select').click();
   for(const tool of ['pen','marker','shape']){
    await ink().locator('#'+tool).click();
    for(const swatch of await ink().locator('#colors button').all()){
     await swatch.click();assert.equal(await swatch.getAttribute('aria-pressed'),'true');
     const contained=await swatch.evaluate(el=>{const r=el.getBoundingClientRect(),p=el.closest('#options').getBoundingClientRect(),a=el.closest('#properties').getBoundingClientRect(),css=getComputedStyle(el),pad=parseFloat(css.outlineWidth)+parseFloat(css.outlineOffset);return r.left-pad>=Math.max(p.left,a.left)-.5&&r.right+pad<=Math.min(p.right,a.right)+.5&&r.top-pad>=p.top-.5&&r.bottom+pad<=p.bottom+.5;});
     assert.equal(contained,true,'active color outline clipped at '+width+' '+tool);
    }
   }
  }
  await p.screenshot({path:out+'/palette.png'});await p.setViewportSize({width:1600,height:1100});await close();
  // Same selection, actual production paired-print path, real PDF output.
  await p.evaluate(async()=>{
   route('work');const rows=await Promise.all(['refresh-empty','refresh-objects','refresh-legacy'].map(id=>qwBankRepository.getTask(id)));
   qwDoc={...qwProject(),title:'Механика · кинематика',subject:'physics',layout:'compact',printSettings:{showTitle:true,showPageNumbers:true,theme:'academic'},tasks:rows.map(r=>({...r.task,source:qwBankSource(r)}))};
   window.__pair=[];window.__collisionWarnings=[];window.confirm=message=>{window.__collisionWarnings.push(message);return true;};qwPrintPreparedFrame=frame=>{window.__pair.push(frame.contentDocument.documentElement.outerHTML);frame.contentWindow.dispatchEvent(new Event('afterprint'));};await qwPreview();
  });
  await p.locator('[data-ink-export=teacher]').check();await p.locator('[data-qw-action=preview-pdf]').click();await p.waitForFunction(()=>window.__pair.length===2,null,{timeout:60000});
  const pair=await p.evaluate(()=>window.__pair),report=[];
  const collisionWarnings=await p.evaluate(()=>window.__collisionWarnings);
  assert.ok(collisionWarnings.some(s=>s.includes('Возможное пересечение текста условия с рукописью')),'warn before export with deliberately intersecting objects');
  for(const [i,name] of ['student','teacher'].entries()){
   const tab=await ctx.newPage();await tab.setContent(pair[i]);await tab.evaluate(()=>document.fonts.ready);
   assert.doesNotMatch(await tab.locator('body').innerText(),/AUTO_ANSWER_NEVER_PRINT|OLD_TEXT_NEVER_PRINT/);
   const nums=await tab.locator('.qw-task-number').evaluateAll(nodes=>nodes.filter(n=>getComputedStyle(n).visibility!=='hidden'&&n.getBoundingClientRect().width>0).map(n=>({text:n.textContent,weight:getComputedStyle(n).fontWeight,border:getComputedStyle(n).borderTopWidth,bg:getComputedStyle(n).backgroundColor})));
   assert.deepEqual(nums.map(n=>n.text),['1.','2.','3.']);assert.ok(nums.every(n=>Number(n.weight)>=600&&n.border==='0px'&&n.bg==='rgba(0, 0, 0, 0)'));
   const continuations=await tab.locator('[data-continuation="true"] .qw-task-number').evaluateAll(nodes=>nodes.map(n=>({hidden:getComputedStyle(n).visibility==='hidden',text:n.textContent})));
   assert.ok(continuations.length>0&&continuations.every(n=>n.hidden),'continuation must not show a new ordinal');
   const bold=await tab.locator('.qw-task-text :is(b,strong)').evaluateAll(nodes=>nodes.map(n=>({text:n.textContent,weight:getComputedStyle(n).fontWeight})));
   assert.ok(bold.some(n=>n.text.includes('Определите скорость')&&Number(n.weight)>=600),'author bold lost');
   if(i){assert.equal(await tab.locator('[data-ink-image]').count(),1);assert.ok(await tab.locator('.ink-published-header').count()>0);assert.ok(await tab.locator('.ink-published-footer').count()>0);}
   else assert.equal(await tab.locator('.ink-layer').count(),0);
   await tab.pdf({path:out+'/'+name+'.pdf',preferCSSPageSize:true,printBackground:true});
   const pages=await tab.locator('main>.qw-print-page, main>.qw-print-sheet').count();await tab.locator('main>.qw-print-page,main>.qw-print-sheet').first().screenshot({path:out+'/'+name+'-first.png'});report.push({name,pages,nums,bold});await tab.close();
  }
  assert.deepEqual(errors,[]);await fs.writeFile(out+'/result.json',JSON.stringify({result:'PASS',emptyAutoRefresh:true,copyIndependent:true,reviewRecovered:true,historyPreserved:true,legacyBaseline:!!old,sheetGeometry,report},null,2));
  console.log('PASS PRODUCT-QUALITY-01G: add/remove/replace, formula and multipage change, review recovery, history, legacy, palette, paired PDF');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
