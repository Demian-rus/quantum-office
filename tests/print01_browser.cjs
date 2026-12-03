const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch();
 try{
  const p=await b.newPage({offline:true,colorScheme:'light',viewport:{width:1440,height:960}});p.setDefaultTimeout(4500);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  await p.evaluate(()=>route('work'));await p.locator('#qo-work-root').waitFor();
  const original=await p.evaluate(async()=>{
   const work=qwProject();work.tasks=[84,126].map((number,i)=>{
    const task=qwTask('diagram');task.prompt='Сравните обозначения на схеме.';task.pageBreak=!!i;
    task.source={kind:'bank',id:'demo-'+i,number};
    task.diagram=['A','B','C'].map(label=>({kind:'text',x:160,y:120,x2:220,y2:160,label}));
    return task;
   });
   const r=await qwBankOpen();
   await r.importBank({format:'quantum-work-bank',version:1,items:work.tasks.map((task,i)=>({
    id:task.source.id,bankNumber:task.source.number,subject:'physics',task:{...task,source:null,prompt:'Исходная запись '+(i+1)}
   }))});
   qwDoc=qwValidate(work);qwSelected=qwDoc.tasks[0].id;qwRender();qwPreview();return JSON.stringify(qwDoc);
  });
  const panel=p.locator('#qw-label-warnings');await panel.locator('summary').waitFor();
  assert.equal(await panel.evaluate(e=>e.open),false);
  assert.match(await panel.innerText(),/предупреждений: 6 · заданий: 2/);
  assert.equal(await panel.locator('section').first().isVisible(),false);
  fs.mkdirSync('evidence/print-01',{recursive:true});
  await p.screenshot({path:'evidence/print-01/collapsed.png'});
  await panel.locator('summary').click();
  assert.ok(await panel.evaluate(e=>e.offsetHeight<=innerHeight*.22&&e.scrollHeight>e.clientHeight));
  assert.match(await panel.locator('summary').innerText(),/предупреждений: 6 · заданий: 2/);
  assert.equal(await panel.locator('section').count(),2);assert.match(await panel.innerText(),/00084/);assert.match(await panel.innerText(),/00126/);
  const group=panel.locator('section').last();assert.match(await group.innerText(),/Стр. 2/);assert.ok(await group.locator('button').count()>=3);
  assert.ok(await p.locator('[data-qw-action=preview-pdf]').isEnabled());
  fs.mkdirSync('evidence/print-01',{recursive:true});await p.screenshot({path:'evidence/print-01/warnings.png'});
  await group.locator('button').first().click();assert.equal(await p.evaluate(()=>qwSelected===qwDoc.tasks[1].id&&JSON.stringify(qwDoc)),original);
  assert.ok(await p.locator('[data-edit-figure].is-selected').count());assert.deepEqual(errors,[]);
  await p.evaluate(()=>{
   const task=qwDoc.tasks[1];
   task.comment='Сравните обозначения.';
   task.illustrations=[{id:'solution',kind:'diagram',part:'solution',caption:'Опыт с подписями',width:48,align:'center',layout:'below',numbered:false,
    model:[...task.diagram,{kind:'text',x:1,y:1,x2:40,y2:22,label:'У края'}]}];
   qwDoc.printSettings={orientation:'landscape'};qwRender();qwPreview('answers');
  });
  await p.locator('[data-key-option=includeComments]').check();
  await panel.locator('summary').click();
  const detail=panel.locator('button').filter({hasText:'Опыт с подписями'}).first();
  assert.match(await detail.innerText(),/Стр. 1 · Решение/);
  assert.match(await panel.innerText(),/Проверьте положение/);
  const html=await p.evaluate(()=>qwPrintDocumentHTML(qwDoc,true,{format:'answers',keyMode:'detailed'}));
  const paper=await b.newPage();await paper.setContent(html);await paper.evaluate(()=>window.qwPrintReady);
  assert.equal(await paper.evaluate(()=>window.__qwPrintError||''),'');
  await paper.pdf({path:'evidence/print-01/with-warnings.pdf',preferCSSPageSize:true});
  await detail.click();await p.locator('[data-edit-figure=solution].is-selected').waitFor();assert.deepEqual(errors,[]);
  const snapshot=await p.evaluate(()=>{qwPreview();return JSON.stringify(qwDoc);});
  await panel.locator('summary').click();await panel.getByText('Открыть исходное задание в банке').last().click();
  assert.match(await p.locator('.qw-bank-edit-dialog [data-bank-live=prompt]').innerText(),/Исходная запись 2/);
  await p.locator('[data-qw-action=bank-edit-back]').click();
  assert.equal(await p.evaluate(()=>JSON.stringify(qwDoc)),snapshot);
  assert.deepEqual(errors,[]);
  console.log('PASS grouped label pairs, pages, permanent numbers, export enabled, figure navigation and unchanged project');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
