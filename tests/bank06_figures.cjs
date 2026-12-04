const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{const browser=await chromium.launch();
 try{const p=await browser.newPage({offline:true,colorScheme:'light',viewport:{width:1540,height:940}});p.setDefaultTimeout(5000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));const out=process.env.QW_EVIDENCE||'evidence/bank-06';fs.mkdirSync(out,{recursive:true});
 await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
 const doc=await p.evaluate(async()=>{
  const task=qwTask('short');task.prompt='На рисунках показана зависимость скорости двух тел от времени. Сравните их ускорения.';task.answer='Ускорение второго тела вдвое больше.';task.comment='Сравним наклоны прямых.';
  const graph=(id,y)=>({id,kind:'graph',part:'prompt',layout:'row',width:48,align:'center',caption:'Тело '+(y===2?'I':'II'),numbered:true,model:{...qwGraphDefault(),xlabel:'t, с',ylabel:'v, м/с',points:[{x:0,y:0,label:''},{x:2,y,label:''}]}});
  const canvas=document.createElement('canvas');canvas.width=80;canvas.height=34;const ctx=canvas.getContext('2d');ctx.fillRect(5,14,55,2);ctx.fillRect(58,8,2,8);
  task.illustrations=[graph('first',2),graph('second',4),{id:'teacher',kind:'diagram',part:'solution',layout:'row',width:45,align:'left',caption:'Вектор скорости.',numbered:false,model:[{kind:'arrow',x:60,y:120,x2:370,y2:120,label:'v'}]},
   {id:'sample',kind:'image',part:'solution',layout:'row',width:35,align:'center',caption:'Контрольный растр',numbered:false,data:canvas.toDataURL()}];
  const d=qwValidate({...qwProject(),layout:'booklet',title:'Сравнение графиков',tasks:[task]});
  const r=await qwBankOpen();await r.createTask({id:'graph-pair',subject:'physics',topic:'Движение',task:d.tasks[0]});
  const bank=await r.exportBank();if(bank.version!==4)throw Error('version');const original=await r.getTask('graph-pair');
  const copy=await r.createVerifiedBackup();const check=await r.inspectRestore(copy);await r.restoreVerifiedBackup({token:check.token,mode:'replace'});
  if(JSON.stringify((await r.getTask('graph-pair')).task)!==JSON.stringify(original.task))throw Error('loss on restore');
  const invalid=structuredClone(bank);invalid.items[0].task.illustrations[1].id='first';invalid.checksum=bankHash(JSON.stringify(invalid.items));
  let failed=false;try{await r.importBank(invalid);}catch{failed=true;}if(!failed)throw Error('duplicate figure ID accepted');
  route('bank');return d;
 });
 const loc=s=>p.locator(s);await loc('.qw-study-condition .qw-gallery-item').first().waitFor();
 assert.equal(await loc('.qw-study-condition .qw-gallery-item').count(),2);await p.screenshot({path:out+'/multiple-figures.png'});
 await loc('[data-bank-edit=graph-pair]').click();const panel=loc('[data-ill-editor]');
 await loc('[data-bank-rich]:visible [data-edit-figure]').first().click();await panel.locator('[data-ill-action=copy]').click();
 await panel.locator('[data-picture-settings]').click();await panel.locator('[data-ill-field=caption]').fill('Копия графика');await panel.locator('[data-ill-field=caption]').press('Tab');
 await panel.locator('[data-ill-action=edit]').click();await loc('#qw-visual-stage svg').waitFor();
 await loc('[data-qw-action=visual-apply]').click();await loc('[data-qw-action=bank-edit-save]').click();
 await loc('[data-bank-edit=graph-pair]').waitFor();await p.reload();
 assert.equal(await p.evaluate(async()=>(await (await qwBankOpen()).getTask('graph-pair')).task.illustrations.length),5);
 const paper=await browser.newPage({offline:true});
 for(const [format,orientation] of [['booklet','portrait'],['booklet','landscape'],['practice','portrait'],['answers','portrait']]){
  const html=await p.evaluate(({doc,format,orientation})=>qwPrintDocumentHTML({...doc,printSettings:{...qwPrintSettings(),profile:'exam',orientation}},format==='answers',{format,keyMode:'detailed',includePrompt:true}),{doc,format,orientation});
  await paper.setContent(html);await paper.evaluate(()=>window.qwPrintReady);assert.equal(await paper.evaluate(()=>window.__qwPrintError||''),'');
  const printed=paper.locator('.qw-print-page .qw-gallery-item');const all=paper.locator('.qw-print-section .qw-gallery-item');
  assert.ok(await all.count()>=2);const text=await paper.locator('body').innerText();assert.equal(text.includes('Контрольный растр'),format==='answers');
  if(format==='booklet'){
   assert.equal(await paper.locator('.qw-exam-number-line').first().innerText(),'№ 1.');
   assert.equal(await paper.locator('[data-qw-bank-number]').count(),0);
   const rects=await all.evaluateAll(ns=>ns.slice(-2).map(n=>n.getBoundingClientRect().toJSON()));assert.ok(Math.abs(rects[0].x-rects[1].x)>5);assert.ok(Math.abs(rects[0].y-rects[1].y)<20);
  }
  await paper.pdf({path:out+'/'+format+'-'+orientation+'.pdf',preferCSSPageSize:true,printBackground:true});
 }
 assert.deepEqual(errors,[]);console.log('PASS multiple figures, copy and edit, raster backup/restore, QWORK and QWBANK, corrupt import, four print layouts');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
