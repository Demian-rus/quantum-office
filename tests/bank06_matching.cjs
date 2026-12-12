const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{const browser=await chromium.launch();
 try{const p=await browser.newPage({offline:true,colorScheme:'light',viewport:{width:1540,height:940}});
 p.setDefaultTimeout(5500);const errors=[];p.on('pageerror',e=>errors.push(e.message));const out=process.env.QW_EVIDENCE||'evidence/bank-06';fs.mkdirSync(out,{recursive:true});
 await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
 const doc=await p.evaluate(async([legacy,current])=>{
  const r=await qwBankOpen();await r.importBank(legacy);await r.importBank(current);
  if((await r.importBank(current)).skipped!==current.items.length)throw Error('Repeat import created duplicates');
  const org=await r.organization();let stale=false;try{await r.saveOrganization(org,{...org,favorites:['missing']});}catch{stale=true;}if(!stale||(await r.organization()).favorites.length)throw Error('Stale favorite stored');
  const old=await r.getTask(legacy.items[0].id);if(old.task.type!=='choice'||old.task.answer!==legacy.items[0].task.answer)throw Error('Legacy task changed');
  const tasks=[];for(const entry of current.items){const record=await r.getTask(entry.id);tasks.push({...record.task,source:qwBankSource(record)});}
  const v=qwValidate({...qwProject(),layout:'booklet',title:'Соответствия',tasks:tasks.slice(1)});
  if(v.version!==2||v.tasks.some(t=>t.answer!=='21'))throw Error('key');
  const broken=structuredClone(v);broken.tasks[0].matching.left[0].target='missing';
  let caught=false;try{qwValidate(broken);}catch{caught=true;}if(!caught)throw Error('Dangling key');
  const repeat=structuredClone(v);repeat.tasks[0].matching.left[0].target=repeat.tasks[0].matching.left[1].target;
  caught=false;try{qwValidate(repeat);}catch{caught=true;}if(!caught)throw Error('duplicate key');
  repeat.tasks[0].matching.repeat=true;if(qwValidate(repeat).tasks[0].answer!=='11')throw Error('repeat key');
  const snapshot=await r.createVerifiedBackup();if(snapshot.schema!==2)throw Error('backup schema');const combined=await encodeOfficeBackupWithBank(workspace,qoWriter,qoSlides,qoPhotoState(),snapshot);
  const decoded=await decodeOfficeBackupWithBank(combined);const plan=await r.inspectRestore(decoded.bank);await r.restoreVerifiedBackup({token:plan.token,mode:'replace'});
  route('bank');return v;
 },['math-01-spring.qwbank','bank-06-school.qwbank'].map(f=>JSON.parse(fs.readFileSync('content/author-kit/'+f))));
 const loc=s=>p.locator(s);await loc('[data-bank-view=bank06-demo-2]').click();await loc('#qw-bank-preview .qw-match-answer').waitFor();
 await loc('[data-bank-edit=bank06-demo-2]').click();
 const panel=loc('[data-match-editor]');await panel.locator('[data-match-key]').waitFor();await panel.scrollIntoViewIfNeeded();
 const first=panel.locator('[data-side=right] [data-match-id]').first();
 await first.locator('[data-match-action=down]').click();assert.equal(await panel.locator('[data-match-key]').innerText(),'12');
 await panel.locator('[data-side=right] [data-match-action=add]').click();
 await panel.locator('[data-side=right] [data-match-id]').last().locator('[data-match-action=source]').click();
 await panel.locator('[data-side=right] [data-match-id]').last().locator('[data-match-text]').fill('Работа силы');await panel.locator('[data-side=right] [data-match-id]').last().locator('[data-match-text]').press('Tab');
 const extra=panel.locator('[data-side=right] [data-match-id]').last();
 await extra.locator('[data-match-text]').selectText();
 await extra.locator('[data-match-action=formula]').click();
 await loc('.qw-equation-editor [data-eq-build] input').first().fill('x');
 await loc('[data-eq-tool=sup]').click();
 await loc('.qw-equation-editor input[aria-label="Показатель"]').fill('2');
 await loc('[data-eq-apply]').click();assert.equal(await extra.locator('math msup').count(),1);
 await extra.locator('[data-match-action=remove]').click();
 await panel.locator('[data-match-action=preview]').click();assert.ok(await panel.locator('math mfrac').count());
 await panel.locator('[data-match-action=preview]').click();
 await panel.evaluate(e=>e.scrollIntoView({block:'start'}));
 await p.screenshot({path:out+'/matching-editor.png'});await loc('[data-qw-action=bank-edit-save]').click();await loc('[data-bank-edit=bank06-demo-2]').waitFor();
 await p.reload();assert.equal(await p.evaluate(async()=>(await (await qwBankOpen()).getTask('bank06-demo-2')).task.answer),'12');
 await p.evaluate(()=>route('work'));
 const quick=loc('[data-qw-action=quick-add][data-type=matching]');
 if(!await quick.isVisible())await loc('[data-qw-action=left]').first().click();
 await quick.click();await panel.locator('[data-match-key]').waitFor();
 const prompt=loc('[data-bank-live=prompt]');await prompt.fill('Установите соответствие.');await prompt.press('Tab');
 const download=p.waitForEvent('download');await p.evaluate(()=>qwSaveFile());
 const bytes=fs.readFileSync(await (await download).path());const saved=JSON.parse(bytes);
 assert.equal(saved.version,2);const created=saved.tasks.at(-1);assert.equal(created.answer,'12');
 p.once('dialog',dialog=>dialog.accept());await p.evaluate(()=>qwNew());assert.equal(await p.evaluate(()=>qwDoc.tasks.length),0);
 await loc('#qw-file').setInputFiles({name:'demo.qwork',mimeType:'application/json',buffer:bytes});
 await p.waitForFunction(()=>qwDoc.tasks.at(-1)?.type==='matching');
 assert.deepEqual(await p.evaluate(()=>qwDoc.tasks.at(-1).matching),created.matching);
 const paper=await browser.newPage({offline:true});
 for(const orientation of ['portrait','landscape']){
  const html=await p.evaluate(({doc,orientation})=>qwPrintDocumentHTML({...doc,printSettings:{...qwPrintSettings(),profile:'exam',orientation}},false,{format:'booklet'}),{doc,orientation});
  await paper.setContent(html);await paper.evaluate(()=>window.qwPrintReady);assert.equal(await paper.evaluate(()=>window.__qwPrintError||''),'');
  const numbers=await paper.locator('.qw-exam-number-line').allTextContents();
  assert.deepEqual(numbers,doc.tasks.map((t,i)=>'№ '+(i+1)+' ('+String(t.source.number).padStart(5,'0')+').'));
  assert.ok(await paper.locator('.qw-match-lists math mfrac').count()>=1);
  assert.ok(await paper.locator('.qw-match-lists svg').count()>=2);
  assert.equal(await paper.locator('.qw-match-answer b').count(),2);assert.equal(await paper.locator('.qw-match-answer i').allTextContents().then(x=>x.join('')),'');
  assert.ok(!(await paper.locator('body').innerText()).includes('21'));
  const cell=await paper.locator('.qw-match-answer i').first().boundingBox();assert.ok(cell.width>=32&&cell.height>=29);
  const labels=await paper.locator('.qw-match-picture').evaluateAll(nodes=>nodes.map(n=>{
   const b=n.querySelector('b').getBoundingClientRect(),g=n.querySelector('svg').getBoundingClientRect();return [g.left-b.right,g.top-b.top,g.top];
  }));
  assert.ok(labels.every(([gap,y])=>gap<14&&Math.abs(y)<12));assert.ok(Math.abs(labels[0][2]-labels[1][2])<2);
  assert.equal(await paper.locator('[data-match-key]').count(),0);
  await paper.pdf({path:out+'/matching-'+orientation+'.pdf',preferCSSPageSize:true,printBackground:true});
 }
 for(const layout of ['parallel','stacked']){
  const html=await p.evaluate(({doc,layout})=>{
   const t=structuredClone(doc.tasks[0]),m=t.matching;m.layout=layout;
   m.right=Array.from({length:28},(_,i)=>({id:'r'+i,text:'Вариант '+i+' '+ 'длинное пояснение '.repeat(8),figure:''}));
   m.left=m.right.map((r,i)=>({id:'l'+i,text:'Утверждение '+i+' '+ 'физический процесс '.repeat(7),target:r.id,figure:''}));
   return qwPrintDocumentHTML(qwValidate({...doc,tasks:[t]}),false,{format:'booklet'});
  },{doc,layout});
  await paper.setContent(html);await paper.evaluate(()=>window.qwPrintReady);assert.equal(await paper.evaluate(()=>window.__qwPrintError||''),'');
  assert.equal(await paper.locator('.qw-match-item').count(),56);
 }
 assert.deepEqual(errors,[]);console.log('PASS reference QWBANK v4, legacy v1, graph and formula matching, stable links and derived key, corruption rejection, restore and student PDFs');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
