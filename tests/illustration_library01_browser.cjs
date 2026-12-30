/* Synthetic-only Chromium acceptance against the production-integration HTML. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const out=path.resolve('evidence/illustration-library01'),html=path.resolve('Quantum-Office-Storage-Integration.html');
const ready='#qo-illustration-library[data-il-ready=true]',card=id=>'[data-il-id="'+id+'"]';
let server,ctx,p,base,profile,restoredProfile;const errors=[];
async function launch(dir){
 ctx=await chromium.launchPersistentContext(dir,{headless:true,viewport:{width:1440,height:960},acceptDownloads:true});
 p=ctx.pages()[0]||await ctx.newPage();p.setDefaultTimeout(30000);
 p.on('pageerror',e=>errors.push(e.message));p.on('dialog',async d=>d.accept());
 await p.goto(base);await p.waitForFunction(()=>typeof qoIllustrationMount==='function'&&typeof qwBankOpen==='function');
}
async function library(){
 if(!await p.locator('#qo-illustration-library').count())await p.locator('.modules [data-target=illustrations]').click();
 await p.locator(ready).waitFor();
 await p.locator('#qo-illustration-library[data-il-syncing=true]').waitFor({state:'detached'});
}
async function loadedImages(count){
 await p.waitForFunction(n=>{const imgs=[...document.querySelectorAll('#qo-illustration-library .qo-il-preview img')];return imgs.length===n&&imgs.every(i=>i.complete&&i.naturalWidth>0);},count);
}
async function meta(title,topic,tags){
 const d=p.locator('.qo-il-metadata');await d.waitFor();
 await d.locator('[data-il-title]').fill(title);await d.locator('[data-il-topic]').fill(topic);await d.locator('[data-il-tags]').fill(tags);
 await d.locator('[data-il-save]').click();await d.waitFor({state:'detached'});await p.locator(ready).waitFor();
}
async function select(ids,root=p.locator('#qo-illustration-library')){
 const clear=root.locator('[data-il-action=clear]');if(await clear.isEnabled())await clear.click();
 for(const id of ids)await root.locator(card(id)+' [data-il-select]').check();
}
async function saveTask(){
 await p.locator('.qw-bank-edit-dialog [data-qw-action=bank-edit-save]').click();
 await p.locator('.qw-bank-edit-dialog').waitFor({state:'detached'});await p.locator('#qw-bank-list').waitFor();
}
async function bankRows(){return p.evaluate(async()=>{const r=await qwBankOpen();return (await r.listTasks({},{limit:100})).items;});}
(async()=>{
 await fs.mkdir(out,{recursive:true});const bytes=await fs.readFile(html);
 profile=await fs.mkdtemp(path.join(os.tmpdir(),'qo-il-profile-'));restoredProfile=await fs.mkdtemp(path.join(os.tmpdir(),'qo-il-restore-'));
 server=http.createServer((req,res)=>{if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(bytes);}else{res.writeHead(404);res.end();}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));base='http://127.0.0.1:'+server.address().port+'/';
 await launch(profile);
 const seeded=await p.evaluate(async()=>{
  const r=await qwBankOpen();if((await r.getStatistics()).count)throw Error('Nonempty test bank');
  if(!r.productionIntegration||!r.experimentalCompactRecovery||!r.archiveEnabled||!r.indexedInkCatalogue)throw Error('Wrong integration build');
  const graph=qwTask('graph');graph.prompt='Синтетическое задание: движение';graph.graph.points=[{x:0,y:0},{x:4,y:6}];
  const diagram=qwTask('short');diagram.prompt='Синтетическая схема';diagram.illustrations=[{id:qwId(),kind:'diagram',part:'prompt',layout:'below',align:'center',width:60,caption:'Схема силы',numbered:false,model:[{kind:'arrow',x:80,y:150,x2:260,y2:150,label:'F'}]}];
  const rows=[];
  rows.push(await r.createTask({id:'il-legacy-graph',subject:'physics',topic:'Кинематика',tags:['движение'],task:graph}));
  rows.push(await r.createTask({id:'il-legacy-duplicate',subject:'physics',task:{...graph,prompt:'Другой синтетический текст'}}));
  rows.push(await r.createTask({id:'il-legacy-diagram',subject:'physics',topic:'Механика',task:diagram}));
  rows.push(await r.createTask({id:'il-target',subject:'physics',task:{...qwTask('short'),prompt:'Целевое синтетическое задание'}}));
  const studio=materialNew('lecture');studio.title='Независимый материал Studio';studio.topic='Термодинамика';studio.tags=['температура'];
  const thermal=qwTask('graph').graph;thermal.xlabel='Время';thermal.ylabel='Температура';thermal.points=[{x:0,y:2},{x:5,y:7}];
  studio.blocks[0].items.push({id:materialId(),kind:'graph',model:structuredClone(graph.graph),caption:'Повтор графика из банка'},{id:materialId(),kind:'graph',model:thermal,caption:'Температура из Studio'});
  await materialStore('put',{id:studio.id,revision:0,doc:studio});
  return {rows,studio};
 });
 // Save two real Ink revisions for the source graph before library indexing.
 await p.evaluate(()=>qwOpenInk({id:'il-legacy-graph'}));
 const inkFrame=p.frameLocator('dialog.qw-ink-dialog iframe');await inkFrame.frameLocator('#publication').locator('.ink-layer').first().waitFor();
 await inkFrame.locator('#save').click();await inkFrame.locator('#message').filter({hasText:'Сохранена редакция 1'}).waitFor();
 await p.evaluate(async()=>{QuantumOfficeInkHost.close();const r=await qwBankOpen(),x=await r.readInk('il-legacy-graph'),model=structuredClone(x.ink.ink);model.pages[0].strokes.push({id:'il-history-pen',tool:'pen',profile:'adaptive-pen-v1',color:'#17395c',widthMm:.34,captureScale:1,points:[[20,220],[28,224],[36,220]]});const identity={bankId:x.bank,taskId:x.task.id,born:x.task.born,generation:x.task.generation};const changed=await InkContract.attachment(identity,2,x.ink.source,x.ink.layout,model);await r.saveInk(changed,x.task.revision,x.ink.sha256,x.resources);});
 const historical=()=>p.evaluate(async()=>{const r=await qwBankOpen(),x=await r.readInk('il-legacy-graph'),archive=await r.createVerifiedBackup();return {task:await r.getTask('il-legacy-graph'),ink:x.ink,versions:archive.meta.ink.versions.filter(v=>v.taskId==='il-legacy-graph'||v.generation===x.ink.generation)};});
 const original=await historical();assert.equal(original.ink.revision,2);assert.equal(original.versions.length,2);
 await library();await loadedImages(3);
 let rows=await p.evaluate(()=>qoIllustrationList());
 assert.equal(rows.length,3,'deduplicate historical bank and Studio science');
 const studioRow=rows.find(r=>r.library.source==='studio');assert.ok(studioRow);assert.equal(studioRow.title,'Температура из Studio');
 const studioCopy=await p.evaluate(async id=>(await qoIllustrationRead(id)).doc,studioRow.id);assert.equal(studioCopy.blocks[0].items[0].model.ylabel,'Температура');
 const graphId=rows.find(r=>r.kind==='graph'&&r.library.source==='bank').id,diagramId=rows.find(r=>r.kind==='diagram').id;
 await p.locator(card(graphId)+' [data-il-card=favorite]').click();
 await p.locator(card(graphId)+' [data-il-card=favorite][aria-pressed=true]').waitFor();
 await p.locator('[data-il-favorites]').check();await loadedImages(1);await p.locator('[data-il-favorites]').uncheck();
 await p.locator('[data-il-search]').fill('Кинематика');await loadedImages(1);await p.locator('[data-il-search]').fill('');
 await p.locator('[data-il-kind]').selectOption('diagram');await loadedImages(1);await p.locator('[data-il-kind]').selectOption('');
 await p.locator('[data-il-action=graph]').click();await p.locator('[data-graph-field=xlabel]').fill('Время, с');
 await p.locator('[data-graph-field=ylabel]').fill('Путь, м');await p.locator('[data-qw-action=visual-apply]').click();
 await meta('График пути','Кинематика','путь, скорость');await loadedImages(4);
 await p.locator('[data-il-action=geometry]').click();await p.locator('#qw-visual-stage').waitFor();
 await p.locator('[data-qw-action=visual-apply]').click();await meta('Прямоугольный треугольник','Геометрия','треугольник');await loadedImages(5);
 await p.locator('[data-il-action=diagram]').click();await p.locator('[data-tool=rect]').click();const stage=await p.locator('#qw-visual-stage svg').boundingBox();assert.ok(stage);await p.mouse.move(stage.x+stage.width*.25,stage.y+stage.height*.3);await p.mouse.down();await p.mouse.move(stage.x+stage.width*.65,stage.y+stage.height*.65,{steps:5});await p.mouse.up();assert.equal(await p.locator('#qw-visual-stage [data-qw-object]').count(),1);await p.locator('[data-qw-action=visual-apply]').click();await meta('Самостоятельная схема','Механика','прямоугольник');await loadedImages(6);
 await p.locator('[data-il-action=diagram]').click();await p.locator('[data-qw-action=visual-cancel]').click();await p.locator(ready).waitFor();await loadedImages(6);
 rows=await p.evaluate(()=>qoIllustrationList());
 const manualGraph=rows.find(r=>r.title==='График пути').id,geometry=rows.find(r=>r.title==='Прямоугольный треугольник').id;
 await p.locator(card(graphId)+' [data-il-card=preview]').dblclick();
 await p.locator('[data-graph-field=xlabel]').fill('Изменённая ось, с');await p.locator('[data-qw-action=visual-apply]').click();
 await meta('График движения — редакция','Кинематика','движение');await loadedImages(6);assert.deepEqual(await historical(),original);
 const changed=await p.evaluate(async id=>(await qoIllustrationRead(id)).doc,graphId);
 assert.equal(changed.blocks[0].items[0].model.xlabel,'Изменённая ось, с');
 assert.deepEqual((await bankRows()).find(x=>x.id==='il-legacy-graph').task.graph,seeded.rows[0].task.graph);
 await select([graphId,geometry]);
 await p.locator('[data-il-action=use]').click();await p.locator('.qw-bank-edit-dialog').waitFor();
 await p.locator('.qw-bank-edit-dialog [data-bank-source]').click();
 await p.locator('.qw-bank-edit-dialog [data-bank-task-field=prompt]').fill('Новое синтетическое задание из библиотеки');
 await saveTask();
 const created=(await bankRows()).find(x=>x.task.prompt==='Новое синтетическое задание из библиотеки');
 assert.ok(created);assert.equal(created.task.illustrations.length,2);
 assert.deepEqual(created.task.illustrations[0].model,changed.blocks[0].items[0].model);
 assert.notEqual(created.task.illustrations[0].id,graphId);
 await p.evaluate(()=>qwBankEdit('il-target'));await p.locator('.qw-bank-edit-dialog').waitFor();
 await p.locator('.qw-bank-edit-dialog [data-bank-visual=library]').click();
 let picker=p.locator('.qo-il-picker');await picker.locator('[data-il-ready=true]').waitFor();
 await picker.locator(card(diagramId)+' [data-il-select]').check();await picker.locator('[data-il-action=cancel]').click();await picker.waitFor({state:'detached'});
 assert.equal(await p.locator('.qw-bank-edit-dialog [data-edit-figure]').count(),0);
 await p.locator('.qw-bank-edit-dialog [data-bank-visual=library]').click();picker=p.locator('.qo-il-picker');await picker.locator('[data-il-ready=true]').waitFor();
 await select([diagramId,manualGraph],picker);await picker.locator('[data-il-action=use]').click();await picker.waitFor({state:'detached'});
 await p.locator('.qw-bank-edit-dialog [data-edit-figure]').first().waitFor();await saveTask();
 const target=(await bankRows()).find(x=>x.id==='il-target');assert.equal(target.task.illustrations.length,2);
 await p.evaluate(()=>qwBankEdit('il-target'));await p.locator('.qw-bank-edit-dialog').waitFor();
 await p.locator('[data-edit-figure="'+target.task.illustrations[1].id+'"]').dblclick();
 await p.locator('[data-graph-field=xlabel]').fill('Только в задании');await p.locator('[data-qw-action=visual-apply]').click();await saveTask();
 const targetEdited=(await bankRows()).find(x=>x.id==='il-target');
 assert.equal(targetEdited.task.illustrations[1].model.xlabel,'Только в задании');
 assert.equal(await p.evaluate(async id=>qoIllustrationItem((await qoIllustrationRead(id)).doc).model.xlabel,manualGraph),'Время, с');
 await library();const clear=p.locator('[data-il-action=clear]');if(await clear.isEnabled())await clear.click();
 await p.locator(card(graphId)+' [data-il-card=menu]').click();await p.locator(card(graphId)+' [data-il-card=delete]').click();
 await p.locator(card(graphId)).waitFor({state:'detached'});
 await p.locator('[data-il-action=refresh]').click();await p.locator('#qo-illustration-library[data-il-syncing=true]').waitFor({state:'detached'});assert.deepEqual(await historical(),original);
 assert.equal(await p.locator(card(graphId)).count(),0);
 assert.deepEqual((await bankRows()).find(x=>x.id===created.id).task,created.task);
 assert.deepEqual((await bankRows()).find(x=>x.id==='il-legacy-graph').task,seeded.rows[0].task);
 assert.deepEqual(await p.evaluate(()=>materialStore('snapshot')), [seeded.studio]);
 const snapshot=await p.evaluate(()=>materialStore('snapshot',{scope:'illustrations'}));
 assert.ok(snapshot.some(d=>d.id===graphId&&d.library.deleted&&d.library.favorite));
 await p.screenshot({path:path.join(out,'catalogue.png'),fullPage:true});
 const archivePath=path.join(out,'Quantum-Office-Illustrations.qmcatalog');
 await p.locator('.qo-il-backup summary').click();
 await select([manualGraph]);const selDl=p.waitForEvent('download');await p.locator('[data-il-action=backup-selected]').click();const selPath=path.join(out,'selected.qmcatalog');await (await selDl).saveAs(selPath);const selected=await p.evaluate(async raw=>qoIllustrationArchive(new File([raw],'selected.qmcatalog')),await fs.readFile(selPath,'utf8'));assert.deepEqual(selected,snapshot.filter(d=>d.id===manualGraph));
 const partDl=p.waitForEvent('download');await p.locator('[data-il-action=backup-part]').click();const partPath=path.join(out,'part.qmcatalog');await (await partDl).saveAs(partPath);const part=await p.evaluate(async raw=>qoIllustrationArchive(new File([raw],'part.qmcatalog')),await fs.readFile(partPath,'utf8'));assert.deepEqual(part.map(d=>d.id).sort(),snapshot.map(d=>d.id).sort());assert.ok(part.some(d=>d.library.deleted));
 const dl=p.waitForEvent('download');await p.locator('[data-il-action=backup]').click();
 await (await dl).saveAs(archivePath);
 const raw=await fs.readFile(archivePath,'utf8');
 const checked=await p.evaluate(async raw=>qoIllustrationArchive(new File([raw],'verified.qmcatalog')),raw);
 assert.deepEqual(checked,snapshot);
 const corrupt=JSON.parse(raw);corrupt.documents[0].title='Подмена';
 assert.equal(await p.evaluate(async raw=>{try{await qoIllustrationArchive(new File([raw],'bad.qmcatalog'));return false;}catch{return true;}},JSON.stringify(corrupt)),true);
 await p.evaluate(()=>{route('home');qoRememberEducationView();});await ctx.close();ctx=null;
 await launch(profile);
 // Deliberately hold the bank scan while the existing catalogue must be usable.
 await p.evaluate(()=>{window.ilOriginalSync=qoIllustrationSync;qoIllustrationSync=()=>new Promise(resolve=>{window.ilReleaseSync=()=>resolve(window.ilOriginalSync());});});
 if(!await p.locator('#qo-illustration-library').count())await p.locator('.modules [data-target=illustrations]').click();
 await p.locator(ready).waitFor();await p.locator('#qo-illustration-library[data-il-syncing=true]').waitFor();await loadedImages(snapshot.filter(d=>!d.library.deleted).length);await p.locator('[data-il-search]').fill('Самостоятельная схема');await loadedImages(1);await p.locator('[data-il-search]').fill('');await p.evaluate(()=>window.ilReleaseSync());await p.locator('#qo-illustration-library[data-il-syncing=true]').waitFor({state:'detached'});
 assert.deepEqual(await p.evaluate(()=>materialStore('snapshot',{scope:'illustrations'})),snapshot);
 assert.deepEqual((await bankRows()).find(x=>x.id==='il-target').task,targetEdited.task);assert.deepEqual(await historical(),original);
 await ctx.close();ctx=null;
 await launch(restoredProfile);await library();assert.equal((await p.evaluate(()=>qoIllustrationList())).length,0);
 await p.locator('.qo-il-backup summary').click();const fc=p.waitForEvent('filechooser');
 await p.locator('[data-il-action=restore]').click();await (await fc).setFiles(archivePath);
 await p.locator('[data-il-status]').filter({hasText:'Добавлено:'}).waitFor();await p.locator(ready).waitFor();
 assert.deepEqual(await p.evaluate(()=>materialStore('snapshot',{scope:'illustrations'})),snapshot);
 assert.equal((await bankRows()).length,0);
 assert.deepEqual(await p.evaluate(()=>materialStore('snapshot')),[]);
 assert.deepEqual(errors,[]);
 await fs.writeFile(path.join(out,'result.json'),JSON.stringify({status:'PASS',source:'synthetic only',deduplicated:2,records:snapshot.length,visible:snapshot.filter(d=>!d.library.deleted).length,archive:'verified QMCATALOG, independent fresh-profile restore',originalsUnchanged:true,inkHistoryUnchanged:true,selectedAndPartialBackup:true,nonblockingCatalogue:true,standaloneDiagram:true,studioScienceCaptured:true},null,2));
 console.log('PASS library: historical models, standalone editors, filters, favorites, multi-insert, independent edits, delete, restart and checked archive restore');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(ctx)await ctx.close();if(server)await new Promise(r=>server.close(r));for(const dir of [profile,restoredProfile])if(dir)await fs.rm(dir,{recursive:true,force:true});});
