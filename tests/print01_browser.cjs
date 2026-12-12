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
  await group.locator('button').first().click();assert.equal(await p.evaluate(()=>JSON.stringify(qwDoc)),original);
  assert.match(await p.locator('.qw-visual-dialog header strong').innerText(),/00126/);
  await p.click('[data-qw-action=visual-cancel]');await p.locator('#qw-dialog #qw-print-preview-frame[data-ready]').waitFor();
  assert.equal(await p.evaluate(()=>qwSelected===qwDoc.tasks[1].id&&JSON.stringify(qwDoc)),original);
  await p.click('#qw-dialog [data-qw-close]');assert.deepEqual(errors,[]);
  await p.evaluate(()=>{
   const task=qwDoc.tasks[1];
   task.comment='Сравните обозначения.';
   task.illustrations=[{id:'solution',kind:'diagram',part:'solution',caption:'Опыт с подписями',width:48,align:'center',layout:'below',numbered:false,
    model:[...task.diagram,{kind:'text',x:1,y:1,x2:40,y2:22,label:'У края'}]}];
   for(const part of ['answer','criteria'])task.illustrations.push({...structuredClone(task.illustrations[0]),id:part,part,caption:part==='answer'?'Рисунок ответа':'Рисунок критериев'});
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
  const primary=await p.evaluate(()=>structuredClone(qwDoc.tasks[1].diagram));
  await detail.click();assert.match(await p.locator('.qw-visual-dialog header strong').innerText(),/Решение · Опыт с подписями/);
  await p.locator('[data-free-label=x]').fill('290');await p.locator('[data-free-label=x]').press('Tab');
  await p.click('[data-qw-action=visual-bank]');await p.getByText(/Связь с оригиналом не подтверждена/).waitFor();
  await p.click('[data-qw-action=visual-apply]');await p.locator('#qw-dialog #qw-print-preview-frame[data-ready]').waitFor();
  assert.equal(await p.locator('[data-key-option=includeComments]').isChecked(),true);
  assert.deepEqual(await p.evaluate(()=>qwDoc.tasks[1].diagram),primary);
  assert.equal(await p.evaluate(()=>qwDoc.tasks[1].illustrations[0].model[0].x),290);
  assert.equal(await p.evaluate(async()=>(await qwBankRepository.getTask('demo-1')).task.prompt),'Исходная запись 2');
  await p.locator('[data-key-option=includeCriteria]').check();
  for(const [part,title] of [['answer','Рисунок ответа'],['criteria','Рисунок критериев']]){
   await panel.locator('button').filter({hasText:title}).first().click();
   assert.match(await p.locator('.qw-visual-dialog header strong').innerText(),new RegExp(title));
   const offset=p.locator('[data-free-label=x]');await offset.fill('305');await offset.press('Tab');
   await p.click('[data-qw-action=visual-apply]');await p.locator('#qw-dialog #qw-print-preview-frame[data-ready]').waitFor();
   assert.equal(await p.evaluate(part=>qwDoc.tasks[1].illustrations.find(f=>f.id===part).model[0].x,part),305);
  }
  const reasons=await p.evaluate(()=>{
   const host=document.createElement('div');document.body.append(host);
   host.innerHTML='<div class="qw-print-document"><div class="qw-print-page"><div class="qw-print-section" data-task="1"><svg width="200" height="100"><path stroke="black" stroke-width="1" fill="none" d="M0 50 L180 50"/><g data-qw-label="label"><text x="60" y="40">А</text></g></svg></div></div></div>';
   try{
    const label=host.querySelector('g'),box=label.getBBox();
    return [0,2,8].map(gap=>{
     label.setAttribute('transform','translate(0 '+(50-gap-box.y-box.height)+')');
     label.dataset.labelConflict=String(gap===8);
     return qwPrintLabelDiagnostics(host,[qwDoc.tasks[0]]).map(w=>w.reason).join(' ');
    });
   }finally{host.remove();}
  });
  assert.match(reasons[0],/Пересечение/);assert.match(reasons[1],/Малый зазор/);assert.match(reasons[2],/Проверьте положение/);
  assert.deepEqual(errors,[]);
  console.log('PASS grouped label pairs, pages, permanent numbers, export enabled, figure navigation and unchanged project');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
