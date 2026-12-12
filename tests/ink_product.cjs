const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');

(async()=>{
 const browser=await chromium.launch();let native;
 const output=path.resolve(process.env.QO_TEST_OUTPUT_DIR||'dist/ink-acceptance');
 await fs.mkdir(output,{recursive:true});
 try{
  const context=await browser.newContext({offline:true,colorScheme:'light',viewport:{width:1480,height:960}});const p=await context.newPage();
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());p.setDefaultTimeout(6000);
  if(process.argv.includes('--native-assets'))native=await require('./ink_native_assets.cjs')(context);
  await p.goto(native?.url||pathToFileURL(path.resolve('Quantum-Office.html')).href);
  await p.waitForFunction(()=>typeof qwBankOpen==='function');
  await p.evaluate(async()=>{
   const r=await qwBankOpen();await r.createTask({id:'ink-motion',subject:'physics',topic:'Механика',
    task:{...qwTask(),prompt:'Тележка прошла путь 12 м за 4 с. Найдите её среднюю скорость.',answer:'3 м/с'}});
   route('bank');
  });
  const edit=p.frameLocator('.qw-ink-dialog iframe'),paper=edit.frameLocator('#publication'),layer=paper.locator('.ink-layer').first();
  const open=async()=>{await p.locator('[data-bank-entry] [data-bank-view]').first().click();await p.locator('[data-bank-ink]').click();await layer.waitFor().catch(async e=>{throw Error((await edit.locator('#message').innerText())+' '+e.message);});};
  const pos=async(x,y)=>{const r=await layer.boundingBox();return [r.x+x*r.width/210,r.y+y*r.width/210];};
  async function drag(x,y,u,v,snapshot){
   await p.mouse.move(...await pos(x,y));await p.mouse.down();await p.mouse.move(...await pos(u,v),{steps:6});
   if(snapshot){await paper.locator('[data-marquee]').waitFor();await p.screenshot({path:path.join(output,'selection.png')});}
   await p.mouse.up();
  }
  const n=()=>paper.locator('[data-stroke]').count();
  const pdfOf=async(locator,name)=>{
   const html=await locator.locator('html').evaluate(el=>el.outerHTML);
   const preview=await p.context().newPage();
   try{
    await preview.setContent(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,''));
    await preview.evaluate(()=>document.fonts.ready);
    return await preview.pdf({path:path.join(output,name+'.pdf'),preferCSSPageSize:true,printBackground:true});
   }finally{await preview.close();}
  };
  const geometry=()=>paper.locator('[data-stroke] > :first-child').evaluateAll(nodes=>nodes.map(el=>el.getAttribute('d')));
  await open();await drag(30,60,55,61);await drag(30,72,55,73);
  await p.screenshot({path:path.join(output,'pen.png')});
  await edit.locator('#marker').click();await p.evaluate(()=>{document.documentElement.dataset.qoTheme='dark';});
  assert.equal(await edit.locator('#workspace').getAttribute('data-theme'),'dark');
  await edit.locator('#opacity').fill('65');await p.screenshot({path:path.join(output,'marker-dark.png')});
  await p.evaluate(()=>{document.documentElement.dataset.qoTheme='light';});await edit.locator('#shape').click();await edit.locator('[data-kind=dashLine]').click();
  await drag(30,84,55,85);await edit.locator('#select').click();
  await drag(50,87,45,57,true);
  assert.match(await edit.locator('#selection-count').innerText(),/3$/);
  await p.keyboard.down('Shift');await p.mouse.click(...await pos(38,60));await p.keyboard.up('Shift');
  assert.match(await edit.locator('#selection-count').innerText(),/2$/);
  await p.keyboard.down('Shift');await p.mouse.click(...await pos(38,60));await p.keyboard.up('Shift');
  assert.match(await edit.locator('#selection-count').innerText(),/3$/);
  const original=await geometry();await drag(38,67,48,69);
  const moved=await geometry();assert.ok(moved.every((v,i)=>v!==original[i]));
  await p.keyboard.press('Control+z');assert.deepEqual(await geometry(),original);
  await p.keyboard.press('Control+y');assert.deepEqual(await geometry(),moved);
  await p.keyboard.press('Control+a');await edit.locator('#line-style').selectOption('dot');
  assert.match(await edit.locator('#selection-count').innerText(),/3$/);
  const pattern=await paper.locator('[data-ink-shape]').getAttribute('stroke-dasharray');assert.ok(pattern);
  await p.keyboard.press('Delete');assert.equal(await n(),0);await p.keyboard.press('Control+z');assert.equal(await n(),3);
  for(const [handle,box,toggle] of [['grip','dock','collapse'],['grip-right','properties','dismiss']]){
   const before=await edit.locator('#'+box).boundingBox(),r=await edit.locator('#'+handle).boundingBox();
   await p.mouse.move(r.x+5,r.y+5);await p.mouse.down();await p.mouse.move(r.x+5,r.y+65,{steps:4});await p.mouse.up();
   assert.ok((await edit.locator('#'+box).boundingBox()).y>before.y+40);
   await edit.locator('#'+toggle).click();assert.equal(await edit.locator('#'+toggle).getAttribute('aria-expanded'),'false');await edit.locator('#'+toggle).click();
  }
  await edit.locator('#save').click();await edit.getByText('Сохранена редакция 1',{exact:true}).waitFor();await edit.locator('#back').click();
  await p.reload();await p.waitForFunction(()=>typeof route==='function');await p.evaluate(()=>route('bank'));await open();assert.equal(await n(),3);
  await edit.locator('#back').click();
  const archived=await p.evaluate(async()=>{
   const r=await qwBankOpen(),row=await r.readInk('ink-motion'),a=await r.createVerifiedBackup();
   const pack=await encodeOfficeBackupWithBank(workspace,qoWriter,qoSlides,qoPhotoState(),a);
   const full=await decodeOfficeBackupWithBank(pack);
   if(full.bank.meta.ink.versions[0].sha256!==row.ink.sha256)throw Error('QBACKUP потерял рукопись');
   let stale=false;try{await r.saveInk(row.ink,1);}catch{stale=true;}
   await r.deleteTask(row.task.id,row.task.revision);
   const orphan=await r.createVerifiedBackup(),plan=await r.inspectRestore(a);
   await r.restoreVerifiedBackup({token:plan.token,mode:'replace'});
   const after=await r.readInk('ink-motion');
   const damaged=structuredClone(a);damaged.meta.ink.versions[0].ink.pages[0].strokes.pop();
   let rejected=false;try{await r.inspectRestore(damaged);}catch{rejected=true;}
   if(!rejected)throw Error('Повреждённая рукопись принята');
   if(!qoNativeDesktop){const retry=await r.inspectRestore(a);let aborted=false;
   try{await r.restoreVerifiedBackup({token:retry.token,mode:'replace',_injectAfterWrites:1});}catch{aborted=true;}
   if(!aborted||(await r.readInk('ink-motion')).ink.sha256!==after.ink.sha256)throw Error('Сбой восстановления не был атомарным');}
   const oldVersion=qoNativeDesktop?await window.inkAcceptanceInvoke('old_bank_open',{}).then(()=> 'opened',e=>String(e).includes('SCHEMA')?'SCHEMA':'unexpected'):await new Promise(resolve=>{const req=indexedDB.open('quantum-office-bank',3);req.onerror=()=>resolve(req.error.name);req.onsuccess=()=>{req.result.close();resolve('opened');};});
   return {stale,identical:after.ink.sha256===row.ink.sha256,schema:a.schema,orphan:orphan.meta.ink.versions.length,oldVersion};
  });
  assert.deepEqual(archived,{stale:true,identical:true,schema:3,orphan:1,oldVersion:native?'SCHEMA':'VersionError'});
  await p.locator('[data-bank-select-page]').click();await p.locator('[data-qw-action=bank-assemble]').click();
  await p.locator('#qw-print-preview-frame').waitFor();
  const student=p.frameLocator('#qw-print-preview-frame');
  await student.locator('.qw-task-number').first().waitFor();
  assert.equal(await student.locator('.ink-layer,[data-stroke]').count(),0);
  await pdfOf(student,'student');
  await p.locator('[data-qw-action=preview-ink]').click();await edit.locator('#print').waitFor().catch(async e=>{throw Error((await edit.locator('#message').innerText())+' '+e.message);});
  assert.equal(await paper.locator('.ink-layer path[stroke-dasharray]').getAttribute('stroke-dasharray'),pattern);
  assert.match(await paper.locator('main').innerText(),/3 м\/с/);
  const overlap=await paper.locator('.qw-task-number').evaluate(label=>{
   const range=label.ownerDocument.createRange();range.selectNodeContents(label);
   const r=range.getBoundingClientRect(),body=label.closest('article').querySelector('.qw-task-flow').getBoundingClientRect();
   return r.right>body.left&&r.bottom>body.top&&r.top<body.bottom?{r:r.toJSON(),body:body.toJSON(),css:label.style.cssText}:false;
  });
  assert.equal(overlap,false,'Permanent number overlaps the pinned condition');
  await pdfOf(paper,'teacher');
  await edit.locator('#back').click();
  await p.evaluate(async()=>{
   const r=await qwBankOpen(),{ink,task}=await r.readInk('ink-motion');
   const pages=[ink.ink.pages[0],...Array.from({length:99},(_,i)=>({id:'extra-'+i,grid:false,
    strokes:[{...ink.ink.pages[0].strokes[0],id:'stroke-'+i}]}))];
   const identity={bankId:ink.bankId,taskId:ink.taskId,born:ink.born,generation:ink.generation};
   const next=await InkContract.attachment(identity,ink.revision+1,ink.source,ink.layout,{...ink.ink,pages});
   let conflict=false;try{await r.saveInk(next,task.revision,'another-branch');}catch{conflict=true;}
   if(!conflict)throw Error('Принята рукопись от другой ветви истории');
   await r.saveInk(next,task.revision,ink.sha256);
  });
  await p.reload();await p.waitForFunction(()=>typeof route==='function');await p.evaluate(()=>route('bank'));await open();
  assert.equal(await paper.locator('[data-ink-page]').count(),100);
  await edit.locator('#page').selectOption({value:'99'});const last=paper.locator('[data-ink-page="99"]');
  await last.locator('[data-stroke]').waitFor();assert.ok(await paper.locator('.ink-layer').count()<10);
  await edit.locator('#back').click();
  if(process.argv.includes('--long-pdf')){
   const start=Date.now();
   await p.locator('[data-bank-select-page]').click();await p.locator('[data-qw-action=bank-assemble]').click();
   await p.locator('[data-qw-action=preview-ink]').click();await edit.locator('#print').waitFor({timeout:60000});
   assert.equal(await paper.locator('main>.qw-print-page').count(),100);
   const pdf=await pdfOf(paper,'teacher-100');
   assert.equal((pdf.toString('latin1').match(/\/Type \/Page\b/g)||[]).length,100);
   console.log('100 pages via production bank/preview/PDF:',pdf.length,'bytes,',Date.now()-start,'ms');
  }
  assert.deepEqual(errors,[]);console.log('PASS production bank, mixed marquee and empty-area move, undo/redo, dotted vector publication, both panels, save/reopen, archive/restore and old browser gate');
 }finally{await browser.close();native?.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
