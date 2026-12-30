/* Actual released 0.4.16 source build -> feature-enabled candidate, same disposable Windows profile. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises');
const {connectNative}=require('./task1664_cdp.cjs');
const phase=process.argv[2],out='evidence/release-stabilization';
const keys=['quantum-office.work-builder.v1','quantum-office-writer-v1','quantum-office-slides-v1','quantum-office-theme-v1','quantum-office-accent-v1','quantum-studio-task093'];
const snapshot=async p=>p.evaluate(async keys=>{
 await qoDraftStorage.flush();const r=await qwBankOpen(),rows=await Promise.all(['release-history','release-edit'].map(id=>r.getTask(id)));
 const history=await r.readInk('release-history'),edit=await r.readInk('release-edit'),studio=await Promise.all((await materialStore('list')).map(x=>materialStore('get',{id:x.id})));
 const drafts=await __TAURI__.core.invoke('draft_load');
 return {rows:rows.map(x=>({id:x.id,number:x.bankNumber,createdAt:x.createdAt,revision:x.revision,prompt:x.task.prompt,graph:x.task.graph,inkGeneration:x.inkGeneration,inkRevision:x.inkRevision})),ink:history.ink,editInk:edit.ink,organization:await r.organization(),studio,directory:await materialStore('directory'),drafts:Object.fromEntries(keys.filter(k=>Object.hasOwn(drafts,k)).map(k=>[k,drafts[k].value]))};
},keys);
const same= (actual,expected)=>assert.deepEqual(actual,expected);
// Compare the complete persisted JSON representation on both sides, including Ink metadata.
const persisted=value=>JSON.parse(JSON.stringify(value));
const sameSnapshot=(actual,expected)=>same(persisted(actual),persisted(expected));
function assertSavedInk(row,ink){
 assert.ok(row.inkGeneration,'Saved Ink must have a generation');
 assert.ok(row.inkRevision>0,'Saved Ink must have a positive revision');
 assert.ok(ink,'Saved Ink record must exist');
 assert.equal(ink.taskId,row.id);
 assert.equal(ink.generation,row.inkGeneration);
 assert.equal(ink.revision,row.inkRevision);
 assert.ok(ink.ink.pages.some(page=>page.strokes.length>0),'Saved Ink must contain strokes');
}
function assertInitialInk(s){
 const history=s.rows.find(row=>row.id==='release-history'),edit=s.rows.find(row=>row.id==='release-edit');
 assert.ok(history&&edit);
 assertSavedInk(history,s.ink);
 assert.equal(edit.inkGeneration,undefined,'Unwritten task must have no Ink generation');
 assert.equal(edit.inkRevision,undefined,'Unwritten task must have no Ink revision');
 assert.ok(s.editInk==null,'Unwritten task must have no saved Ink record');
}
async function draw(p,frame){
 const layer=frame.frameLocator('#publication').locator('.ink-layer').first();await layer.waitFor();await frame.locator('body:not([inert])').waitFor();
 await frame.locator('#zoom').selectOption('0.75');await frame.locator('#pen').click();
 const b=await layer.boundingBox();assert.ok(b);await p.mouse.move(b.x+b.width*25/210,b.y+b.height*120/297);await p.mouse.down();await p.mouse.move(b.x+b.width*65/210,b.y+b.height*124/297,{steps:10});await p.mouse.up();
 await frame.frameLocator('#publication').locator('[data-stroke]').first().waitFor();
}
(async()=>{
 if(process.platform!=='win32'||process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_ENVIRONMENT!=='github-hosted')throw Error('Hosted disposable Windows only');
 await fs.mkdir(out,{recursive:true});const {browser,page:p}=await connectNative('release-stabilization-'+phase);p.setDefaultTimeout(30000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));const dialogs=[];p.on('dialog',async d=>{dialogs.push(d.message());await d.accept();});
 try{
  await p.waitForFunction(()=>typeof qwBankOpen==='function'&&window.qoDraftStorage?.flush);
  assert.equal(await p.evaluate(()=>QO_RELEASE_VERSION),phase==='seed'?'0.4.16':(process.env.QO_EXPECTED_UPGRADE_VERSION||'0.4.16'));
  if(phase==='seed'){
   await p.evaluate(async()=>{
    const r=await qwBankOpen();if((await r.getStatistics()).count)throw Error('Nonempty fixture');
    const t=qwTask('graph');t.prompt='Исторический график. Найдите путь за 4 секунды.';t.answer='НЕ ПЕЧАТАТЬ ОТВЕТ';t.comment='НЕ ПЕЧАТАТЬ РЕШЕНИЕ';t.graph={...t.graph,xlabel:'t, с',ylabel:'v, м/с',points:[{x:0,y:0},{x:4,y:6}]};
    const a=await r.createTask({id:'release-history',subject:'physics',topic:'Механика',task:t});
    const b=await r.createTask({id:'release-edit',subject:'physics',task:{...qwTask('short'),prompt:'Определите скорость тела.'}});
    await r.saveOrganization(await r.organization(),{favorites:[a.id],recent:[b.id],collections:[{id:'release-collection',name:'Контрольная подборка',ids:[a.id,b.id]}]});
    const doc=materialNew('lecture');doc.title='Контрольная лекция 0.4.16';doc.blocks[0].items[0].source='Работа и энергия. Контроль сохранности материала.';await materialStore('put',{id:doc.id,revision:0,doc});
    const work=qwProject();work.tasks=[t];work.title='Контрольный черновик 0.4.16';
    const writer={...qoNewWriter(),name:'Тестовый документ',html:'<p>Проверка сохранности</p>'};const slides=qoNewSlides();slides.name='Контрольная презентация';
    for(const [k,v] of Object.entries({'quantum-office.work-builder.v1':JSON.stringify(work),'quantum-office-writer-v1':JSON.stringify(writer),'quantum-office-slides-v1':JSON.stringify(slides),'quantum-office-theme-v1':'dark','quantum-office-accent-v1':'violet'}))qoDraftStorage.setItem(k,v);
    await qoDraftStorage.flush();await qwOpenInk({id:a.id});
   });
   const editor=p.frameLocator('dialog.qw-ink-dialog iframe');await draw(p,editor);await editor.locator('#save').click();await editor.locator('#message').filter({hasText:'Сохранена редакция 1'}).waitFor();await editor.locator('#back').click();
   const before=await snapshot(p);assertInitialInk(before);assert.equal(before.ink.ink.pages[0].strokes.length,1);assert.equal(before.studio.length,1);assert.ok(before.drafts['quantum-office-writer-v1']);await fs.writeFile(out+'/before.json',JSON.stringify(before,null,2));console.log('PASS actual released source seed: bank, historical Ink, material, settings and drafts');return;
  }
  const before=JSON.parse(await fs.readFile(out+'/before.json','utf8'));
  const flags=await p.evaluate(async()=>{const r=await qwBankOpen();return [r.compactRecovery,r.binaryInk,r.archiveEnabled,r.indexedInkCatalogue]});same(flags,[true,true,true,true]);
  if(phase==='upgrade'){
   const migrated=await snapshot(p);assertInitialInk(migrated);sameSnapshot(migrated,before);console.log('PASS migrated exact original bank, Ink, material directory, settings and drafts');
   if(process.env.QO_EXPECTED_UPGRADE_VERSION==='0.4.17'){
    await p.evaluate(()=>route('illustrations'));await p.locator('#qo-illustration-library[data-il-ready=true]').waitFor();await p.locator('#qo-illustration-library[data-il-syncing=true]').waitFor({state:'detached'});
    const catalogue=await p.evaluate(()=>qoIllustrationList());assert.ok(catalogue.some(x=>x.library.source==='bank'&&x.kind==='graph'));
    await fs.writeFile(out+'/illustration-catalogue.json',JSON.stringify(catalogue,null,2));await p.screenshot({path:out+'/illustration-library.png'});
   }
   await p.evaluate(()=>route('bank'));
   await p.evaluate(()=>qwBankEdit('release-edit'));
   await p.locator('[data-bank-source]').click();await p.locator('[data-bank-task-field=prompt]').fill('Определите скорость по графику движения. \\(v=s/t\\).');
   // Exercise the real scientific illustration editor, not imported finished SVG.
   await p.locator('[data-bank-source]').click();
   await p.locator('[data-bank-visual=graph]').click();
   await p.locator('[data-graph-field=xlabel]').fill('t, с');
   await p.locator('[data-graph-field=ylabel]').fill('v, м/с');
   await p.locator('[data-qw-action=visual-apply]').click();
   await p.locator('[data-edit-figure].is-selected').waitFor();
   await p.waitForFunction(()=>!document.querySelector('.qw-bank-edit-dialog').qwBusy());
   await p.locator('[data-bank-tab=comment]').click();
   const editor=p.frameLocator('.qw-ink-embedded iframe');await draw(p,editor);
   await p.locator('[data-qw-action=bank-edit-save]').click();await p.locator('#qw-bank-list').waitFor();await p.locator('.qw-ink-embedded').waitFor({state:'detached'});
   const after=await p.evaluate(async()=>{const r=await qwBankOpen();const t=await r.getTask('release-edit'),i=await r.readInk(t.id);return {task:t,ink:i.ink};});
   assert.match(after.task.task.prompt,/по графику/);assert.ok(after.task.task.illustrations?.some(x=>x.kind==='graph')||after.task.task.figure==='graph');assert.ok(after.ink.ink.pages[0].strokes.length);await fs.writeFile(out+'/edited.json',JSON.stringify(after,null,2));
   await p.evaluate(async()=>{route('work');const r=await qwBankOpen(),rows=await Promise.all(['release-history','release-edit'].map(id=>r.getTask(id)));
    qwDoc={...qwProject(),title:'Контрольная публикация',subject:'physics',layout:'compact',tasks:rows.map(x=>({...x.task,source:qwBankSource(x)}))};
    window.__releasePrints=[];qwPrintPreparedFrame=frame=>{const d=frame.contentDocument;window.__releasePrints.push({title:d.title,body:d.body.innerText,markers:[...d.querySelectorAll('.qw-task-number,.qw-print-number')].filter(n=>n.getBoundingClientRect().width>0&&d.defaultView.getComputedStyle(n.closest('.qw-task-heading')||n).visibility!=='hidden').map(n=>({label:n.textContent,border:d.defaultView.getComputedStyle(n).borderTopWidth})),ink:d.querySelectorAll('.ink-layer > :not(.lab-grid)').length,svg:d.querySelectorAll('figure svg').length,html:d.documentElement.outerHTML});frame.contentWindow.dispatchEvent(new Event('afterprint'));};await qwPreview();
   });
   await p.locator('#qw-print-preview-frame[data-ready]').waitFor();await p.locator('[data-ink-export=teacher]').check();await p.locator('[data-qw-action=preview-pdf]').click();await p.waitForFunction(()=>window.__releasePrints.length===2,null,{timeout:60000});
   const prints=await p.evaluate(()=>window.__releasePrints);for(const x of prints){assert.doesNotMatch(x.body,/НЕ ПЕЧАТАТЬ/);assert.match(x.body,/Исторический график/);assert.match(x.body,/Определите скорость по графику/);assert.ok(x.svg);same(x.markers.map(m=>m.label.trim()),['1.','2.']);assert.ok(x.markers.every(m=>m.border==='0px'));}
   assert.equal(prints[0].ink,0);assert.ok(prints[1].ink>=2);
   for(const [i,x] of prints.entries())await fs.writeFile(out+'/print-'+i+'.html',x.html);
   await p.locator('#qw-dialog [data-qw-close]').click();
   // Only the OS file chooser is replaced by the existing isolated runner capability.
   await p.evaluate(async()=>{await qwBank();const r=await qwBankOpen();r.pickZip64=purpose=>qoNativeInvoke('bank_archive_pick',{purpose,testName:'release-stabilization.qbank.zip'});});
   const menu=p.locator('.qw-bank-operations').filter({hasText:'Файлы и данные'});
   await menu.waitFor();
   if(!await menu.evaluate(e=>e.open))await menu.locator('summary').first().click();
   await menu.locator('[data-qw-action=bank-copies]').click();
   const copies=p.locator('.qw-bank-copies-dialog');
   await copies.waitFor({state:'visible'});
   await copies.locator('[data-qw-action=bank-zip-backup]').click();
   await copies.locator('[data-copies-status]').filter({hasText:'Копия сохранена.'}).waitFor({timeout:60000});
   await copies.locator('[data-qw-action=bank-copies-cancel]').waitFor({state:'hidden'});
   const archive=await p.evaluate(async()=>{const r=await qwBankOpen(),h=await r.pickZip64('read');try{return await r.verifyZip64(h);}finally{await r.releaseZip64(h);}});assert.ok(archive.semanticVerified);await fs.writeFile(out+'/archive.json',JSON.stringify(archive,null,2));
   await copies.locator('[data-copies-done]').click();await copies.waitFor({state:'hidden'});await qoFlush(p);
   const now=await snapshot(p);assertSavedInk(now.rows.find(row=>row.id==='release-edit'),now.editInk);same(now.ink,before.ink);same(now.studio,before.studio);same(now.directory,before.directory);
   for(const k of keys.filter(k=>k!=='quantum-office.work-builder.v1'&&Object.hasOwn(before.drafts,k)))same(now.drafts[k],before.drafts[k]);
   await fs.writeFile(out+'/after.json',JSON.stringify(now,null,2));assert.deepEqual(errors,[]);console.log('PASS native bank edit + scientific graph + Ink + paired print handoff + verified ZIP64');return;
  }
  if(phase==='restart'){
   const after=JSON.parse(await fs.readFile(out+'/after.json','utf8'));const reopened=await snapshot(p);assertSavedInk(reopened.rows.find(row=>row.id==='release-edit'),reopened.editInk);sameSnapshot(reopened,after);
   await p.evaluate(()=>route('bank'));await p.locator('#qw-bank-list').waitFor();
   await p.evaluate(()=>qwBankEdit('release-edit',null,{},null,'comment'));
   const editor=p.frameLocator('.qw-ink-embedded iframe');
   await editor.frameLocator('#publication').locator('[data-stroke]').first().waitFor();
   await editor.locator('body:not([inert])').waitFor();
   await p.waitForFunction(()=>{const d=document.querySelector('.qw-bank-edit-dialog');return !!d&&typeof d.qwBusy==='function'&&!d.qwBusy();});
   await p.locator('[data-qw-action=bank-edit-back]').click();
   await p.locator('.qw-bank-edit-dialog').waitFor({state:'detached'});
   await p.locator('#qw-bank-list').waitFor();
   assert.deepEqual(errors,[]);console.log('PASS candidate restart: exact saved profile and reopened new Ink');return;
  }
  throw Error('Unknown phase');
 }finally{await browser.close().catch(()=>{});}
})().catch(e=>{console.error(e);process.exitCode=1;});
async function qoFlush(p){await p.evaluate(()=>qoDraftStorage.flush());}
