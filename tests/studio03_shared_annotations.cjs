const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const out=process.env.QO_TEST_OUTPUT_DIR||fs.mkdtempSync(path.join(os.tmpdir(),'qo-shared-'));
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch();
 try{
  const p=await browser.newPage({offline:true,viewport:{width:1540,height:960}}),errors=[];
  p.setDefaultTimeout(6000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  const model=await p.evaluate(async()=>{
   const r=await qwBankOpen(),task=qwTask('diagram');
   task.prompt='Проверьте угол между сторонами.';task.figure='diagram';
   task.diagram=qwValidateDiagram([
    {kind:'line',id:'a',x:100,y:240,x2:400,y2:240,label:''},
    {kind:'line',id:'b',x:210,y:80,x2:240,y2:240,label:''},
    {kind:'rightAngleMark',x:240,y:240,x2:260,y2:260,label:'',size:16,sideRefs:[{id:'a',edge:0,sign:1},{id:'b',edge:0,sign:-1}]},
    {kind:'angle',arcOnly:true,x:0,y:0,x2:1,y2:1,vertices:[{x:400,y:240},{x:240,y:240},{x:210,y:80}],radius:40,label:'α'}
   ]);
   await r.createTask({id:'sides',subject:'physics',grade:'9',task});
   const bank=await r.exportBank(),record=await r.getTask('sides');
   await r.deleteTask(record.id,record.revision);await r.importBank(bank);
   const restored=await r.getTask('sides');route('bank');
   return [task.diagram,restored.task.diagram];
  });
  assert.deepEqual(model[1],model[0]);
  const loc=s=>p.locator(s);
  await loc('#qw-bank-preview [data-qw-angle-arc]').first().waitFor();
  assert.equal(await loc('[data-angle-warning]').count(),0);
  await loc('[data-bank-edit=sides]').click();await loc('[data-bank-live-figure] figure').click();await loc('[data-ill-action=edit]').click();
  await loc('#qw-visual-stage [data-angle-warning]').waitFor();
  await loc('[data-qw-action=visual-apply]').click();
  await loc('[data-qw-action=bank-edit-save]').click();
  await loc('[data-bank-add=sides]').click();await p.waitForFunction(()=>qwDoc.tasks.some(t=>t.source?.id==='sides'));
  const dl=p.waitForEvent('download');await p.evaluate(()=>qwSaveFile());
  const file=path.join(out,'sides.qwork');await (await dl).saveAs(file);
  p.once('dialog',d=>d.accept());await p.evaluate(()=>{route('work');qwNew();});
  await loc('#qw-file').setInputFiles(file);await p.waitForFunction(()=>qwDoc.tasks.some(t=>t.source?.id==='sides'));
  assert.deepEqual(await p.evaluate(()=>qwDoc.tasks.at(-1).diagram),model[0]);
  const html=await p.evaluate(()=>qwPrintDocumentHTML(qwDoc,false,{format:'booklet'}));
  const paper=await browser.newPage({offline:true});await paper.setContent(html);await paper.evaluate(()=>window.qwPrintReady);
  assert.ok(await paper.locator('[data-qw-angle-arc]').count());
  assert.equal(await paper.locator('[data-angle-warning],[data-qw-editor-only]').count(),0);
  await paper.pdf({path:path.join(out,'disabled-work.pdf'),format:'A4',printBackground:true});
  assert.deepEqual(errors,[]);console.log('PASS bank, editor, QWBANK, QWORK and clean print');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
