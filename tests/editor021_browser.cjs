const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const out=path.resolve('evidence/editor-02-1'),html=pathToFileURL(path.resolve('Quantum-Office.html')).href;
async function main(){
 await fs.mkdir(out,{recursive:true});const profile=await fs.mkdtemp(path.join(os.tmpdir(),'qo-editor021-'));
 let context,page;const errors=[];
 async function open(){
  context=await chromium.launchPersistentContext(profile,{headless:true,offline:true,colorScheme:'light',viewport:{width:1540,height:960}});
  page=await context.newPage();page.setDefaultTimeout(6000);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());await page.goto(html);
 }
 const pilot=JSON.parse(await fs.readFile('content/pilot-olympiad-001.qwbank','utf8'));
 const loc=s=>page.locator(s),field=k=>loc('[data-editor-style="'+k+'"]'),library=()=>loc('.qw-author-library'),op=k=>loc('[data-author-operation="'+k+'"]');
 const source=async()=>page.evaluate(()=>structuredClone(qwDoc));
 async function render(name,work,teacher=false){
  const text=JSON.stringify(work,null,2);await fs.writeFile(path.join(out,name+'.qwork'),text);
  const markup=await page.evaluate(({work,teacher})=>qwPrintDocumentHTML(work,teacher,teacher?{format:'answers',keyMode:'detailed',includePrompt:true,includeCriteria:true}:{format:work.layout}),{work,teacher});
  const print=await context.newPage();await print.setContent(markup);await print.evaluate(()=>window.qwPrintReady);await print.evaluate(()=>document.fonts.ready);
  const content=print.locator('.qw-page-content').first();assert.ok((await content.innerText()).length>50);
  if(name==='exam')assert.ok((await print.locator('body').innerText()).includes('№ 1 (00001).'));
  if(name==='olympiad')assert.ok(await content.locator('[data-qw-text-style]').evaluateAll(els=>els.some(el=>Math.abs(parseFloat(getComputedStyle(el).fontSize)*.75-11.5)<.02)));
  await print.pdf({path:path.join(out,name+'.pdf'),preferCSSPageSize:true,printBackground:true});await print.close();
 }
 async function openWork(work){
  await page.evaluate(()=>route('work'));
  await loc('#qw-file').setInputFiles({name:'example.qwork',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(work))});
  await page.waitForFunction(title=>qwDoc.title===title,work.title);
  await loc('[data-bank-live=prompt]').waitFor();
 }
 async function setVal(key,value){
  const control=field(key);
  if(!await control.isVisible())await control.locator('xpath=ancestor::details[1]').locator('summary').click();
  if(await control.evaluate(el=>el.tagName==='SELECT'))await control.selectOption(String(value));
  else await control.evaluate((el,v)=>{el.value=String(v);el.dispatchEvent(new Event('change',{bubbles:true}));},value);
 }
 try{
  await open();await page.evaluate(()=>route('bank'));
  const standard=await page.evaluate(async pack=>{
   await qwBankOpen();await qwBankRepository.importBank(pack);const tasks=[];
   for(const name of ['ice','river']){const row=await qwBankRepository.getTask('pilot-001-'+name);tasks.push({...row.task,source:qwBankSource(row)});}
   return qwValidate({...qwProject(),title:'Физика · тренировочный вариант',grade:'7,8',layout:'booklet',exam:'general',tasks,printSettings:{profile:'exam',fontPt:10.5,showMeta:false}});
  },pilot);
  await render('exam',standard);const work={...standard,title:'Олимпиадная физика',layout:'worksheet',printSettings:{profile:'notes',showMeta:false,showVariant:false,numbering:'continuous'}};
  await openWork(work);
  const scope=loc('[data-editor-scope]'),surface=loc('[data-bank-live=prompt]');
  await surface.click();assert.ok(await field('font').inputValue());assert.ok(Number(await field('size').inputValue())>0);
  await scope.selectOption('task');await setVal('font','georgia');
  await field('size').fill('11,5');await field('size').press('Enter');
  await setVal('color','#20435a');await setVal('line',1.5);
  await setVal('before',2);await setVal('after',5);await setVal('indent',9);await setVal('headingsize',15);await setVal('headingcolor','#275d54');
  await page.locator('.qw-editor-popover[open] summary').evaluateAll(els=>els.forEach(el=>el.click()));
  const expected=(await source()).tasks[0].publishing.text;assert.equal(expected.size,11.5);assert.equal(expected.indent,9);
  await library().locator('summary').click();await loc('[data-author-name]').fill('Олимпиадная физика');await op('create').click();
  assert.equal(await page.evaluate(()=>qwReadAuthorStyles().length),1,await loc('[data-author-status]').innerText());
  assert.equal(await loc('[data-author-list] option:checked').textContent(),'Олимпиадная физика');
  await op('apply').click();await page.screenshot({path:path.join(out,'library.png')});await library().locator('summary').click();
  await page.evaluate(()=>{qwSelected=qwDoc.tasks[1].id;qwRender();});
  await library().locator('summary').click();await op('apply').click();await library().locator('summary').click();
  const applied=await source();assert.equal(applied.tasks[1].publishing.text.size,11.5);assert.equal(applied.tasks[1].publishing.text.font,'georgia');
  await render('olympiad',applied);
  const selection=()=>surface.evaluate(el=>{el.focus();const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);walker.nextNode();const n=walker.currentNode,r=new Range();r.setStart(n,0);r.setEnd(n,Math.min(n.length,14));getSelection().removeAllRanges();getSelection().addRange(r);});
  await selection();await setVal('size','12.5');await page.waitForFunction(()=>qwCurrent().prompt.includes('size=12.5'));
  await selection();await loc('[data-bank-format=bold]').click();await selection();await loc('[data-bank-format=italic]').click();await selection();
  await page.waitForFunction(()=>document.querySelector('[data-bank-format=bold]').getAttribute('aria-pressed')==='true');
  assert.equal(await field('size').inputValue(),'12.5');
  await surface.evaluate(el=>{const r=getSelection().getRangeAt(0);r.collapse(true);getSelection().removeAllRanges();getSelection().addRange(r);});
  await loc('.qw-editor-context').waitFor({state:'hidden'});await page.screenshot({path:path.join(out,'toolbar.png')});
  await surface.evaluate(el=>{const r=new Range();r.selectNodeContents(el);getSelection().removeAllRanges();getSelection().addRange(r);});
  await page.waitForFunction(()=>document.querySelector('[data-editor-style=size]').placeholder==='—');
  assert.equal(await field('font').inputValue(),'georgia');await selection();
  const local=(await source()).tasks[1].prompt;
  await library().locator('summary').click();await op('apply').click();assert.equal((await source()).tasks[1].prompt,local);
  await op('copy').click();await loc('[data-author-name]').fill('Решение учителя');await op('rename').click();
  await op('update').click();await loc('[data-author-target]').selectOption('document');await op('apply').click();assert.equal((await source()).printSettings.text.font,'georgia');await op('reset').click();assert.equal((await source()).printSettings.text,undefined);await op('delete').click();assert.equal(await page.evaluate(()=>qwReadAuthorStyles().length),1);
  const solution=await source();solution.title='Подробное решение · плавание тел';solution.tasks=solution.tasks.slice(0,1);
  solution.tasks[0].comment='# Решение\n\n'+solution.tasks[0].comment.replace('80 см³','[[style color=#8b402c weight=bold]]80 см³[[/style]]');
  await openWork(solution);await render('solution',solution,true);
  await context.close();await open();await page.evaluate(()=>route('work'));
  assert.equal(await page.evaluate(()=>qwReadAuthorStyles()[0].name),'Олимпиадная физика');assert.equal((await source()).tasks[0].publishing.text.size,11.5);
  await library().locator('summary').click();await op('delete').click();assert.equal(await page.evaluate(()=>qwReadAuthorStyles().length),0);
  assert.equal((await source()).tasks[0].publishing.text.size,11.5);
  await page.evaluate(()=>qwBankSave());await loc('[data-qw-action=confirm-bank-save]').click();
  await page.waitForFunction(async()=>qwBankRepository.db&&(await qwBankRepository.getStatistics()).count===13);
  const portable=await page.evaluate(async()=>{const data=await qwBankRepository.exportBank();return data.items.find(x=>x.task.comment.includes('color=#8b402c'));});
  assert.deepEqual(portable.task.publishing.text,solution.tasks[0].publishing.text);
  const imported=await page.evaluate(async row=>{const repo=new BankRepository({dbName:'editor021-import',legacyStorage:{getItem:()=>null},normalize:qwBankNormalize});await repo.open();await repo.importBank({version:1,format:'quantum-work-bank',items:[row]});return (await repo.getTask(row.id)).task;},portable);
  assert.deepEqual(imported.publishing,portable.task.publishing);assert.equal(imported.comment,portable.task.comment);
  assert.deepEqual(errors,[]);console.log('PASS effective typography, fractional size, library lifecycle, persistence, reuse, portable QWORK/QWBANK and 3 PDF examples');
 }finally{if(context)await context.close();await fs.rm(profile,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
