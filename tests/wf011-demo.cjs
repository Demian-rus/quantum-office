/* Real WF01.1 demo and ordinary cross-checks. Only synthetic data in new headless profiles.
 * node tests/wf011-demo.cjs demo.html ordinary.html NEW_EVIDENCE_DIRECTORY */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict'),{pathToFileURL}=require('url'),{createHash}=require('crypto');
const [demo,ordinary,dir]=process.argv.slice(2).map(p=>path.resolve(p));
fs.mkdirSync(dir,{recursive:true});assert.equal(fs.readdirSync(dir).length,0,'Choose empty evidence directory');
const out={hashes:Object.fromEntries([demo,ordinary].map(p=>[path.basename(p),createHash('sha256').update(fs.readFileSync(p)).digest('hex')])),checks:[],errors:[],external:[],dialogs:[]};
let c,p;
const edge=process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
async function start(){c=await chromium.launchPersistentContext(path.join(dir,'synthetic-profile'),{headless:true,offline:true,serviceWorkers:'block',executablePath:edge,locale:'ru-RU',viewport:{width:1440,height:900}});p=c.pages()[0];watch(p);}
function watch(t){t.setDefaultTimeout(7500);t.on('pageerror',e=>out.errors.push(e.message));t.on('request',r=>{if(/^https?:/.test(r.url()))out.external.push(r.url())});t.on('dialog',d=>{out.dialogs.push(d.message());void d.accept()});}
const url=f=>pathToFileURL(f).href,proof=(s,v)=>out.checks.push({s,v}),shot=n=>p.screenshot({path:path.join(dir,n+'.png'),animations:'disabled'}),root=t=>t.locator('#qo-illustration-library'),cards=t=>root(t).locator('.qo-il-card'),ready=t=>root(t).locator('[data-il-action=refresh]:enabled').waitFor();
async function panel(t){if(!await t.locator('#wf01-demo-panel').isVisible()){await t.locator('[data-action=route][data-target=home]:visible').first().click();}const el=t.locator('#wf01-demo-panel');await el.waitFor();if(await el.getAttribute('open')===null)await el.locator(':scope > summary').click();return el;}
async function catalog(t,mode='init'){const home=await panel(t);if(mode!=='init'){const button=home.locator('[data-wf011-seed="'+mode+'"]');if(!await button.isVisible())await home.getByText('Управление примерами',{exact:true}).click();await button.click();}else await home.locator('[data-wf01-route=illustrations]').click();await ready(t);}
const records=t=>t.evaluate(async()=>(await qoIllustrationList()).sort((a,b)=>a.title.localeCompare(b.title)).map(({id,title,library})=>({id,title,hash:library.modelHash,deleted:library.deleted})));
async function record(t,id){return t.evaluate(async id=>(await materialStore('get',{id})),id);}
const byTitle=(t,label)=>cards(t).filter({has:t.locator('[data-il-card=preview][aria-label="'+label+'"]')});
async function selectionCycle(labels,tag){
 const lib=root(p),a=byTitle(p,labels[0]),b=byTitle(p,labels[1]),third=byTitle(p,labels[2]);
 await lib.locator('[data-il-action=clear]').click({timeout:400}).catch(()=>{});
 const selected=[];
 for(const node of [a,b]){await node.locator('[data-il-select]').check();selected.push(await node.getAttribute('data-il-id'));}
 const originals=await Promise.all(selected.map(id=>record(p,id)));
 await third.locator('[data-il-card=preview]').click();assert.equal(await lib.locator('[data-il-select]:checked').count(),2);
 await lib.locator('[data-il-search]').fill(labels[2]);await p.waitForFunction(()=>document.querySelectorAll('.qo-il-card').length===1);assert.equal(await lib.locator('[data-il-action=use]').isDisabled(),true);
 await lib.locator('[data-il-search]').fill('');await b.waitFor();assert.equal(await lib.locator('[data-il-select]:checked').count(),2);
 await shot(tag+'-marked');await lib.locator('[data-il-action=use]').click();const edit=p.locator('.qw-bank-edit-dialog');await edit.waitFor();
 out.buttons=await edit.locator('button').evaluateAll(nodes=>nodes.filter(n=>n.getClientRects().length).map(n=>[n.textContent.trim().slice(0,40),Object.fromEntries(Object.entries(n.dataset))]));
 await edit.locator('[data-bank-source]').click();await edit.locator('[data-bank-task-field=prompt]').fill('Проверка двух копий '+tag);
 await edit.locator('[data-qw-action=bank-edit-save]').click();await edit.waitFor({state:'detached'});
 const task=await p.evaluate(async mark=>(await(await qwBankOpen()).listTasks({},{limit:100})).items.find(v=>v.task.prompt==='Проверка двух копий '+mark),tag);
 assert.ok(task);assert.equal(task.task.illustrations.length,2);
 const hashes=await p.evaluate(items=>items.map(v=>qoIllustrationHash(v.kind,v.model)),task.task.illustrations);
 assert.deepEqual(hashes,originals.map(x=>x.doc.library.modelHash));assert.notEqual(task.task.illustrations[0].id,task.task.illustrations[1].id);
 proof(tag+' two in order, inspected C absent',{task:task.id,ids:selected,hashes});
 // Reopen the actual saved task from the Bank, edit the first independent graph, persist it and compare both models with their library records.
 const editButton=p.locator('[data-bank-edit="'+task.id+'"]:visible').first();
 if(!await editButton.count())await p.locator('[data-bank-view="'+task.id+'"]').first().click();
 await editButton.click();await edit.waitFor();await edit.locator('[data-picture-list]').selectOption({index:1});await edit.locator('[data-ill-action=edit]').click();
 const xlabel='Время копии, с';await p.locator('[data-graph-field=xlabel]').fill(xlabel);await p.locator('[data-qw-action=visual-apply]').click();
 await edit.locator('[data-qw-action=bank-edit-save]').click();await edit.waitFor({state:'detached'});
 const after=await p.evaluate(async id=>(await(await qwBankOpen()).getTask(id)),task.id);
 assert.equal(after.task.illustrations[0].model.xlabel,xlabel);assert.equal(after.task.illustrations[0].id,task.task.illustrations[0].id);assert.deepEqual(after.task.illustrations[1],task.task.illustrations[1]);
 assert.deepEqual(await Promise.all(selected.map(id=>record(p,id))),originals);
 proof(tag+' first persisted copy modified, same IDs/order; both originals and second copy unchanged',{xlabel,original:originals[0].doc.blocks[0].items[0].model.xlabel});
 if(tag==='demo'){
  const add=p.locator('[data-bank-add="'+task.id+'"]:visible').first();if(!await add.count())await p.locator('[data-bank-view="'+task.id+'"]').first().click();
  await add.click();await p.waitForFunction(t=>qwDoc.tasks.some(q=>q.prompt===t),after.task.prompt);
  const localWork=await p.evaluate(()=>qwValidate(JSON.parse(JSON.stringify(qwDoc))));
  const copied=localWork.tasks.find(q=>q.prompt===after.task.prompt);assert.equal(copied.illustrations.length,2);assert.deepEqual(copied.illustrations.map(v=>v.model),after.task.illustrations.map(v=>v.model));
  proof('Real Bank → Добавить в работу → Constructor QWORK has the two independent models and no third',{id:copied.id,order:copied.illustrations.map(v=>[v.id,v.model.xlabel])});
  const html=await p.evaluate(doc=>{doc=structuredClone(doc);doc.title='Движение и упругость';doc.layout='worksheet';return qwPrintDocumentHTML(doc,false,{answers:false,criteria:false,comments:false});},localWork);
  const pub=await c.newPage();await pub.setContent(html);await pub.evaluate(()=>document.fonts.ready);await pub.pdf({path:path.join(dir,'two-graphs-A4.pdf'),format:'A4',printBackground:true});
  await pub.screenshot({path:path.join(dir,'two-graphs-printed.png'),animations:'disabled'});await pub.close();
 }
 return {task,originals};
}
(async()=>{try{await start();await p.goto(url(demo));await p.waitForFunction(()=>document.documentElement.dataset.qoWf011DemoReady==='true');await panel(p);await shot('01-home');
 const q=await c.newPage();watch(q);await q.goto(url(demo));await Promise.all([catalog(p),catalog(q)]);const seeded=await records(p);
 assert.equal(seeded.length,6);assert.deepEqual(await records(q),seeded);proof('Simultaneous first visit on two tabs produced 6 unique native records',seeded);await q.close();
 await p.waitForFunction(()=>document.querySelectorAll('.qo-il-card [data-il-preview-state=ready]').length>=2);await shot('02-library');
 const labels=['Скорость тележки','Упругость пружины','Брусок на наклонной плоскости'];await selectionCycle(labels,'demo');
 await catalog(p);const afterSync=await records(p);assert.deepEqual(afterSync.filter(e=>seeded.some(s=>s.id===e.id)),seeded);proof('Bank indexing preserves six originals and may add separately indexed edited work copy',afterSync.filter(e=>!seeded.some(s=>s.id===e.id)));
 await c.close();await start();await p.goto(url(demo));await catalog(p);await selectionCycle(labels,'cold');
 await catalog(p);const a=byTitle(p,labels[0]),b=byTitle(p,labels[1]);await a.locator('[data-il-card=preview]').dblclick();
 await p.locator('[data-graph-field=xlabel]').fill('Время опыта, с');await p.locator('[data-qw-action=visual-apply]').click();await p.locator('[data-il-save]').click();await ready(p);
 await b.locator('[data-il-card=menu]').click();await b.locator('[data-il-card=delete]').click();await b.waitFor({state:'hidden'});
 const foreign=await p.evaluate(async()=>{const doc=qoIllustrationDocument('graph',{...qwGraphDefault(),xmax:37},{title:'Личный синтетический контроль'});await materialStore('put',{id:doc.id,revision:0,doc});return doc.id;});
 const before=await records(p),other=await record(p,foreign);await c.close();await start();await p.goto(url(demo));await catalog(p);assert.deepEqual(await records(p),before);proof('Edited original and deleted tombstone survive cold route',before);
 const unowned=before.filter(e=>!seeded.some(s=>s.id===e.id));await catalog(p,'empty');assert.equal(await cards(p).count(),unowned.filter(e=>!e.deleted).length);await catalog(p,'restore');assert.equal(await cards(p).count(),6+unowned.filter(e=>!e.deleted).length);assert.deepEqual(await record(p,foreign),other);const restored=(await records(p)).filter(e=>seeded.some(s=>s.id===e.id));assert.deepEqual(restored,seeded);proof('Explicit restore touches only owned records; unrelated record including revision untouched',other.doc.title);
 const op=await c.newPage();watch(op);await op.goto(url(ordinary));assert.equal(await op.locator('[data-wf011-seed], #wf01-demo-panel').count(),0);assert.deepEqual(await records(op),[]);p=op;
 await p.locator('[data-action=route][data-target=illustrations]:visible').first().click();await ready(p);assert.equal(await cards(p).count(),0);assert.equal(await root(p).locator('[data-il-action=atlas]').isVisible(),true);await shot('ordinary-empty');
 const regular=await p.evaluate(async()=>{let names=[];for(let i=1;i<=3;i++){const title='Учебный график '+i;names.push(title);const doc=qoIllustrationDocument('graph',{...qwGraphDefault(),points:[{x:0,y:0},{x:i,y:i+2}]},{title});await materialStore('put',{id:doc.id,revision:0,doc});}return names;});
 await root(p).locator('[data-il-action=refresh]').click();await byTitle(p,regular[0]).waitFor();await selectionCycle(regular,'ordinary');
 const routePage=await c.newPage();watch(routePage);p=routePage;await p.goto(url(demo));await panel(p);
 await p.locator('[data-wf01-route=ink]').click();const ink=p.frameLocator('.ms-ink-frame'),paper=ink.frameLocator('#publication'),images=paper.locator('[data-ink-image]');
 await paper.locator('.ink-layer').first().waitFor();const beforeInk=await p.evaluate(()=>({id:materialSession.doc.id,pages:materialSession.doc.blocks[0].items[0].model.pages.map(a=>a.id)}));
 const direct=ink.locator('#ink-bank-atlas'),atlas=p.locator('.qo-sci04-atlas[open]'),query=atlas.locator('[data-qa-search]');
 await direct.click();await query.fill('Куб: плоскость через три точки');await atlas.locator('[data-qa-action=edit]').click();
 const nested=atlas.locator('.qw-visual-dialog'),objects=nested.locator('.qw-objects-section');if(!await objects.evaluate(el=>el.open))await objects.locator('summary').click();await objects.locator('[data-object-select="0"]').click();
 const hidden=nested.locator('[data-solid=hidden]');await hidden.uncheck();await nested.locator(':scope>header [data-qw-close]').click();await p.locator('[data-visual-exit=discard]').click();await atlas.locator('[data-qa-action=close]').click();
 assert.equal(await images.count(),0);assert.deepEqual(await p.evaluate(()=>({id:materialSession.doc.id,pages:materialSession.doc.blocks[0].items[0].model.pages.map(a=>a.id)})),beforeInk);
 await direct.click();await query.fill('Куб: плоскость через три точки');await atlas.locator('[data-qa-action=edit]').click();if(!await objects.evaluate(el=>el.open))await objects.locator('summary').click();await objects.locator('[data-object-select="0"]').click();assert.ok(await hidden.isChecked());await nested.locator('[data-qw-action=visual-apply]').click();await atlas.locator('[data-qa-action=choose]').click();await images.first().waitFor();assert.equal(await images.count(),1);await shot('ink-cancel-reinsert');proof('Independent: cancel dirty cube edit, same empty manuscript; reopen, unchanged cube, insert exactly once',beforeInk);
 delete out.buttons;assert.deepEqual(out.errors,[]);assert.deepEqual(out.external,[]);
}catch(e){out.failure=String(e.stack||e);await shot('failure').catch(()=>{});process.exitCode=1;}finally{await c?.close();fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(out,null,2));console.log(JSON.stringify({checks:out.checks.map(v=>v.s),failure:out.failure,errors:out.errors,network:out.external}));}})();
