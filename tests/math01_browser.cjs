const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),{execFileSync}=require('node:child_process');
async function run(){
 const browser=await chromium.launch(),out=path.resolve('evidence/math-01'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'qo-math-'));
 const kit=JSON.parse(fs.readFileSync('content/author-kit/math-01-spring.qwbank','utf8')),legacy=structuredClone(kit),record=kit.items[0],id=record.id;
 legacy.items[0].task.choices=['kA²/2','2π√(k/m)','2π√(m/k)','mA²/2'];fs.mkdirSync(out,{recursive:true});
 async function bank(file,pack){
  const c=await browser.newContext({offline:true,colorScheme:'light',viewport:{width:1500,height:950}}),p=await c.newPage();p.setDefaultTimeout(7500);p.on('dialog',d=>d.accept());
  await p.goto(pathToFileURL(file).href);await p.locator('.global-bar [data-target=bank]').click();
  async function upload(){await p.locator('#qw-bank-import-file').setInputFiles({name:'math.qwbank',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(pack))});}
  await upload();await p.locator('[data-bank-view="'+id+'"]').click();await p.locator('#qw-bank-preview .qw-choice-list li').first().waitFor();
  return {c,p,upload,choices:p.locator('#qw-bank-preview .qw-choice-list')};
 }
 const app=path.resolve('Quantum-Office.html'),old=path.join(temp,'before.html');
 try{
  fs.writeFileSync(old,execFileSync('git',['show','68d272b:Quantum-Office.html'],{maxBuffer:10e6}));
  const baseline=await bank(old,legacy);assert.equal(await baseline.choices.locator('mfrac').count(),0);
  await baseline.p.screenshot({path:path.join(out,'before.png')});
  const prior=baseline,stored=await prior.p.evaluate(async id=>qwBankRepository.getTask(id),id);
  fs.copyFileSync(app,old);await prior.p.reload();await prior.p.locator('.global-bar [data-target=bank]').click();
  await prior.p.locator('[data-bank-view="'+id+'"]').click();assert.deepEqual(await prior.p.evaluate(async id=>qwBankRepository.getTask(id),id),stored);
  assert.equal(await prior.choices.locator('mfrac').count(),4);assert.equal(await prior.choices.locator('msqrt').count(),2);
  assert.deepEqual(await prior.p.evaluate(async id=>(await qwBankRepository.getTask(id)).task.choices,id),legacy.items[0].task.choices);
  const projections=await prior.p.evaluate(async id=>{
   const task=(await qwBankRepository.getTask(id)).task;
   const host=document.createElement('template');host.innerHTML=qwConstructorStudyTask(task,0);
   const list=host.content.querySelector('.qw-choice-list');
   const source=task.choices.map((choice,i)=>(i+1)+'. '+choice).join('\n');
   const explicit='\\(a+\nb\\)',code='\x60\x60\x60\n2π√(m/k)\n\x60\x60\x60';
   return {fractions:list.querySelectorAll('mfrac').length,roots:list.querySelectorAll('msqrt').length,
    printed:qwPrintTokens(source).filter(t=>t.t==='math').map(t=>t.v),
    multiline:qwPrintTokens(explicit),original:qwTokens(explicit),code:qwPrintTokens(code).some(t=>t.t==='math')};
  },id);
  assert.equal(projections.fractions,4);assert.equal(projections.roots,2);
  assert.deepEqual(projections.printed.map(v=>v.replace(/\\pi /g,'\\pi')),record.task.choices.map(c=>c.slice(2,-2)));
  assert.deepEqual(projections.multiline,projections.original);assert.equal(projections.code,false);
  const cases=await prior.p.evaluate(()=>{
   const skip=['02/12/2026','км/ч','m²/s','k/m','https://a/b','ID_A2/2','1.2','(m)/(s)','(m²)/(s)','plain text x^2','2025/26','\\(x^{2}\\)','sqrt(x)','T⁻¹','√(a+b/c)','√(a/b-c)'];
   const rich=qwRichMarkdownHTML('1. kA²/2\n2. 2π√(m/k)');
   const el=document.createElement('div');qwLiveMount(el,'1. kA²/2\n2. 2π√(m/k)');
   return {skip:skip.map(qwLegacyFormula),nested:qwLegacyFormula('√((a/b)/(c/d))'),groups:qwLegacyFormula('(a+b)/(c-d)'),power:qwLegacyFormula('x^2'),list:rich,source:qwLiveSource(el)};
  });
  assert.ok(cases.skip.every(x=>x===null));assert.equal(cases.nested,'\\sqrt{\\frac{\\frac{a}{b}}{\\frac{c}{d}}}');assert.equal(cases.groups,'\\frac{a+b}{c-d}');assert.equal(cases.power,'x^{2}');assert.match(cases.list,/<li><math/);assert.equal(cases.source,'1. kA²/2\n2. 2π√(m/k)');
  await prior.p.screenshot({path:path.join(out,'after.png')});await prior.c.close();
  const {p,upload,choices}=await bank(app,kit),get=()=>p.evaluate(async id=>qwBankRepository.getTask(id),id);
  const original=await get();assert.equal(original.task.answer,'31');assert.deepEqual(original.task.choices,record.task.choices);
  await upload();await p.waitForFunction(()=>document.querySelector('#qw-bank-save-status')?.textContent.includes('пропущено совпадений: 1'));assert.deepEqual(await get(),original);
  assert.equal(await choices.locator('mfrac').count(),4);assert.equal(await choices.locator('msup').count(),2);
  // The catalogue shows only the prompt. The constructor owns the solution disclosure.
  assert.equal(await p.locator('#qw-bank-preview .qw-bank-solution').count(),0);
  const proof=await p.context().newPage();
  await proof.setContent(await p.evaluate(t=>qwConstructorStudyTask(t,0),original.task));
  const solution=proof.locator('.qw-bank-solution');await solution.locator('summary').click();
  assert.ok(await solution.locator('li mfrac').count()>=3);assert.ok(await solution.locator('section').last().locator('mfrac').count());
  await proof.close();
  await p.locator('[data-bank-edit="'+id+'"]').click();await p.locator('[data-bank-choice-preview] mfrac').first().waitFor();await p.screenshot({path:path.join(out,'editor.png')});
  await p.locator('[data-qw-action=bank-edit-save]').click();await p.locator('[data-bank-select="'+id+'"]').check();assert.deepEqual((await get()).task.choices,record.task.choices);
  await p.locator('[data-qw-action=bank-assemble]').click();await p.waitForFunction(()=>qwDoc.tasks.length===1&&!!document.querySelector('#qw-print-preview-frame')?.dataset.ready);
  const work=await p.evaluate(()=>structuredClone(qwDoc));assert.equal(work.tasks[0].source.number,original.bankNumber);
  for(const [name,profile,opts] of [['print','exam',{format:'booklet'}],['practice','practice',{format:'worksheet'}],['key','exam',{format:'answers',keyMode:'detailed',includePrompt:true,includeCriteria:true}]]){
   const html=await p.evaluate(({work,profile,opts})=>qwPrintDocumentHTML({...work,layout:profile==='exam'?'booklet':'worksheet',printSettings:{...work.printSettings,profile,orientation:profile==='exam'?'landscape':'portrait'}},false,opts),{work,profile,opts});
   const q=await p.context().newPage();await q.setContent(html);await q.evaluate(()=>window.qwPrintReady);assert.equal(await q.evaluate(()=>window.__qwPrintError),undefined);
   const sets=q.locator('.qw-choice-list');assert.ok(await sets.count());assert.equal(await sets.first().locator('mfrac').count(),4);
   const space=await sets.first().locator('li').evaluateAll(nodes=>nodes.every((n,i)=>!i||n.getBoundingClientRect().top>=nodes[i-1].getBoundingClientRect().bottom-.5));assert.ok(space);
   if(name==='key')assert.match(await q.locator('body').innerText(),/31/);
   await q.pdf({path:path.join(out,name+'.pdf'),preferCSSPageSize:true,printBackground:true});await q.close();
  }
  console.log('PASS plain and marked bank, bounded recognition, numbered lists, editor/save, repeat import, constructor, practice/exam/key PDFs');
 }finally{await browser.close();fs.rmSync(temp,{recursive:true,force:true});}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
