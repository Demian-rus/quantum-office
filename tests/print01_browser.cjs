const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch();
 try{
  const p=await b.newPage({offline:true,colorScheme:'light',viewport:{width:1440,height:960}});p.setDefaultTimeout(4500);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  await p.evaluate(()=>route('work'));await p.locator('#qo-work-root').waitFor();
  const original=await p.evaluate(()=>{
   const work=qwProject();work.tasks=[84,126].map((number,i)=>{
    const task=qwTask('diagram');task.prompt='Сравните обозначения на схеме.';task.pageBreak=!!i;
    task.source={kind:'bank',id:'demo-'+i,number};
    task.diagram=['A','B','C'].map(label=>({kind:'text',x:160,y:120,x2:220,y2:160,label}));
    return task;
   });qwDoc=qwValidate(work);qwSelected=qwDoc.tasks[0].id;qwRender();qwPreview();return JSON.stringify(qwDoc);
  });
  const panel=p.locator('#qw-label-warnings');await panel.locator('summary').click();
  assert.equal(await panel.locator('section').count(),2);assert.match(await panel.innerText(),/00084/);assert.match(await panel.innerText(),/00126/);
  const group=panel.locator('section').last();assert.match(await group.innerText(),/Стр. 2/);assert.ok(await group.locator('button').count()>=3);
  assert.ok(await p.locator('[data-qw-action=preview-pdf]').isEnabled());
  fs.mkdirSync('evidence/print-01',{recursive:true});await p.screenshot({path:'evidence/print-01/warnings.png'});
  await group.locator('button').first().click();assert.equal(await p.evaluate(()=>qwSelected===qwDoc.tasks[1].id&&JSON.stringify(qwDoc)),original);
  assert.ok(await p.locator('[data-edit-figure].is-selected').count());assert.deepEqual(errors,[]);
  console.log('PASS grouped label pairs, pages, permanent numbers, export enabled, figure navigation and unchanged project');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
