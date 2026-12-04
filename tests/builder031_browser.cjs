const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),{chromium}=require('playwright');
(async()=>{
 const out='evidence/builder-031';fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch(),p=await b.newPage({offline:true}),paper=await b.newPage({offline:true});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());p.setDefaultTimeout(20000);
 try{
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  await p.evaluate(async()=>{
   const r=await qwBankOpen();
   for(let i=1;i<=300;i++){
    const q=qwTask('short');q.prompt='Тело движется равномерно со скоростью '+(1+i%17)+' м/с. Какой путь оно пройдёт за '+(i+1)+' с?';
    q.answer=String((1+i%17)*(i+1));q.comment='Умножим скорость на время.';
    await r.createTask({id:'motion-'+i,subject:'physics',grade:'7',topic:'Движение',task:q});
   }
   route('bank');
  });
  await p.locator('[data-bank-select]').first().waitFor();await p.click('[data-bank-select-all]');
  await p.waitForFunction(()=>document.querySelector('#qw-bank-selected-count').textContent.includes('300'));
  await p.click('[data-qw-action=bank-assemble]');await p.waitForFunction(()=>qwDoc.tasks.length===300);
  const original=await p.evaluate(()=>{
   qwDoc.title='Равномерное движение';qwDoc.layout='booklet';qwDoc.printSettings={...qwPrintSettings(),profile:'exam'};
   if(!qwReorder(qwDoc,qwDoc.tasks.at(-1).id,0)||!qwPersist())throw Error('reorder or draft');
   return qwValidate(qwDoc);
  });
  assert.equal(new Set(original.tasks.map(t=>t.source.number)).size,300);
  await p.reload();assert.deepEqual(await p.evaluate(()=>qwValidate(qwDoc)),original);
  await p.evaluate(()=>route('work'));
  async function roundtrip(doc){
   await p.evaluate(d=>{qwDoc=qwValidate(d);qwSelected=qwDoc.tasks[0].id;qwRender()},doc);
   const download=p.waitForEvent('download');await p.evaluate(()=>qwSaveFile());
   const bytes=fs.readFileSync(await (await download).path());
   await p.evaluate(()=>qwNew());await p.locator('#qw-file').setInputFiles({name:'large.qwork',mimeType:'application/json',buffer:bytes});
   await p.waitForFunction(n=>qwDoc.tasks.length===n,doc.tasks.length);
   assert.deepEqual(await p.evaluate(()=>qwValidate(qwDoc)),JSON.parse(bytes));
  }
  async function print(doc,name,limit=false,orientation='portrait'){
   const html=await p.evaluate(({doc,orientation})=>qwPrintDocumentHTML({...doc,printSettings:{...doc.printSettings,orientation,landscapeLayout:'spread'}},false,{format:'booklet'}),{doc,orientation});
   await paper.goto("about:blank");await paper.setContent(html);await paper.evaluate(()=>window.qwPrintReady);
   const r=await paper.evaluate(()=>({error:window.__qwPrintError,layout:window.__qwPrintLayout,math:document.querySelectorAll('math').length,figures:document.querySelectorAll('figure svg').length}));
   if(limit){assert.match(r.error,/112.*100/);console.log('blocked',r.error);return}
   assert.ok(!r.error,r.error);assert.equal(new Set(r.layout.pages.flatMap(x=>x.tasks.map(t=>t.task))).size,doc.tasks.length);
   if(name==='mixed'){assert.ok(r.math>=100);assert.equal(r.figures,100)}
   const bytes=await paper.pdf({preferCSSPageSize:true,printBackground:true,...(name?{path:out+'/'+name+'.pdf'}:{})});
   const count=await p.evaluate(async data=>(await PDFLib.PDFDocument.load(data)).getPageCount(),bytes.toString('base64'));
   assert.equal(count,r.layout.sheets);
   console.log(name||'boundary',doc.tasks.length,'tasks',r.layout.pages.length,'columns',count,'PDF pages');
   return count;
  }
  await roundtrip(original);await print(original,'motion-300');
  const hundred={...original,tasks:original.tasks.slice(0,100)};await roundtrip(hundred);await print(hundred,'motion-100');
  const mixed=await p.evaluate(d=>{
   for(const [i,q] of d.tasks.entries()){
    q.prompt='Запишите выражение для объёма тела. Для шара используйте \\(V=\\frac{4}{3}\\pi r^3\\).';
    const kind=i%2?'solidSphere':'solidCube';
    q.figure='diagram';q.diagram=[{kind,label:'',x:100,y:40,x2:280,y2:220,solid:qwSolidDefaults(kind)}];
   }
   return qwValidate(d);
  },hundred);
  await roundtrip(mixed);await print(mixed,'mixed');
  const breaks={...original,tasks:original.tasks.slice(0,112).map(t=>({...t,pageBreak:true}))};
  assert.equal(await print({...breaks,tasks:breaks.tasks.slice(0,100)}),100);
  await roundtrip(breaks);await print(breaks,null,true);
  assert.equal(await print(breaks,null,false,'landscape'),56);
  await p.evaluate(()=>{window.printAttempt=false;qwPrintPreparedFrame=()=>{window.printAttempt=true};const prev=status;status=(s,...args)=>{window.notice=s;prev(s,...args)};qwPrintTextPDF(false,{format:'booklet'})});
  await p.waitForFunction(()=>window.notice?.includes('112'));
  assert.equal(await p.evaluate(()=>window.printAttempt),false);
  assert.deepEqual(await p.evaluate(()=>qwValidate(qwDoc).tasks),breaks.tasks);
  assert.deepEqual(errors,[]);console.log('PASS bank transfer, order, draft, QWORK, pagination and blocked export without data loss');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
