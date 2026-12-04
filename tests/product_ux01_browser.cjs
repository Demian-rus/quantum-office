const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

async function run() {
 const out = path.resolve(process.env.QO_UX_EVIDENCE || 'evidence/product-ux-01');
 fs.mkdirSync(out, {recursive:true});
 const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'qo-product-ux-'));
 const url = pathToFileURL(path.resolve(process.env.QO_UX_HTML || 'Quantum-Office.html')).href;
 const errors = [], metrics = {};
 let context, page, video, accept = true;
 async function open(record=false) {
  context = await chromium.launchPersistentContext(profile, {offline:true, colorScheme:'light',
   viewport:{width:1440,height:960}, ...(record?{recordVideo:{dir:profile,size:{width:1152,height:768}}}:{})});
  page = context.pages()[0]; if(record)video=page.video();
  page.setDefaultTimeout(7500);
  page.on('pageerror', e=>errors.push(e.message));
  page.on('dialog', d=>accept?d.accept():d.dismiss());
  await page.goto(url);
 }
 const click = selector=>page.locator(selector).click();
 const action = name=>click('[data-qw-action="'+name+'"]:visible');
 const shot = name=>page.screenshot({path:path.join(out,name+'.png')});
 const groups = ()=>page.locator('#qw-label-warnings section strong').allTextContents();
 const group = number=>page.locator('#qw-label-warnings section').filter({hasText:String(number).padStart(5,'0')});
 const ready = ()=>page.locator('#qw-dialog #qw-print-preview-frame[data-ready]').waitFor();
 const original = n=>page.evaluate(async n=>(await qwBankOpen()).getTask('ux-'+n),n);
 const order = ()=>page.evaluate(()=>qwDoc.tasks.map(t=>t.id));
 const position = n=>page.evaluate(n=>{
  const frame=document.querySelector('#qw-print-preview-frame'),view=frame.parentElement;
  const task=frame.contentDocument.querySelector('.qw-print-page [data-task="'+n+'"]');
  return task.getBoundingClientRect().top*Number(frame.style.zoom)+frame.getBoundingClientRect().top-view.getBoundingClientRect().top;
 },n);
 async function assemble(){
  await click('[data-bank-select-all]');
  await page.waitForFunction(()=>document.querySelector('#qw-bank-selected-count')?.textContent.includes('300'));
  await action('bank-assemble');await ready();await click('#qw-label-warnings summary');
 }
 try {
  await open(true);
  await page.evaluate(async()=>{
   const r=await qwBankOpen();
   const items=Array.from({length:300},(_,i)=>{
    const n=i+1,graph=[89,189,289].includes(n);
    const task=qwTask(graph?'graph':'short');
    task.prompt=graph?'По графику найдите скорость тела в точке A.':'По результатам опыта определите путь тела за '+n+' с.';
    task.answer='5';task.points=1;task.tags=['механика'];
    if(graph)task.graph.points=[{x:2,y:3,label:'A',labelPosition:{mode:'manual',dx:0,dy:0}},{x:7,y:6,label:''}];
    return {id:'ux-'+n,bankNumber:n,subject:'physics',topic:'Движение',grade:'11',exam:'ege',slot:'6',examYears:[2026],task};
   });
   await r.importBank({format:'quantum-work-bank',version:1,items});
   const org=await r.organization();await r.saveOrganization(org,{...org,favorites:['ux-89'],collections:[{id:'motion',name:'Движение',ids:['ux-89','ux-189']}]});
  });
  await click('.global-bar [data-target=bank]');
  await page.fill('#qw-bank-search','00089');await click('[data-bank-view="ux-89"]');await click('[data-bank-edit="ux-89"]');
  const prompt=page.locator('[data-bank-live=prompt]');
  await prompt.fill('По графику определите скорость в точке A.');
  accept=false;await click('.global-bar [data-target=studio]');accept=true;
  assert.equal(await prompt.innerText(),'По графику определите скорость в точке A.');
  await prompt.press('Control+s');await page.locator('#qw-bank-search').waitFor();
  assert.equal(await page.inputValue('#qw-bank-search'),'00089');
  await page.fill('#qw-bank-search','');await page.locator('[data-bank-view="ux-1"]').waitFor();
  await assemble();
  const ids=await order(), first=await original(89);
  const number=ids.length;assert.equal(number,300);
  const frame=page.locator('#qw-print-preview-frame');
  const zoom=page.locator('.qw-pdf-controls [data-publish-zoom]');await zoom.selectOption('125');
  metrics.before=await groups();assert.equal(metrics.before.length,3);
  metrics.beforeText=await page.locator('#qw-label-warnings').innerText();await shot('01-warnings');
  await group(89).locator('button').first().click();
  if(process.env.QO_UX_BASELINE){
   assert.equal(await page.locator('.qw-visual-dialog').count(),0);
   assert.equal(await page.locator('#qw-print-preview-frame').count(),0);
   await click('[data-ill-action=edit]');await click('#qw-visual-stage [data-qw-label="g:p:0"]');
   await click('#qw-label-reset');await action('visual-apply');await page.reload();
   assert.equal(await page.evaluate(()=>qwDoc.tasks[88].graph.points[0].labelPosition.mode),'auto');
   assert.equal((await original(89)).task.graph.points[0].labelPosition.mode,'manual');
   console.log('Baseline after restart: document corrected, bank still manual.');return;
  }
  await page.locator('#qw-label-reset').waitFor();await shot('02-graph');
  // A concurrent edit of unrelated bank content must survive the correction.
  await page.evaluate(async()=>{
   const r=await qwBankOpen(),record=await r.getTask('ux-89');record.task.comment='Новое решение преподавателя';
   await r.updateTask(record.id,record,record.revision);
  });
  const offset=page.locator('[data-label-offset=dy]');await offset.fill('-32');await offset.press('Tab');
  await action('visual-bank');await ready();
  assert.equal(await zoom.inputValue(),'125');assert.ok(await position(89)>=-1&&await position(89)<800);
  assert.deepEqual(await order(),ids);metrics.afterFirst=await groups();assert.equal(metrics.afterFirst.length,2);
  assert.equal(await group(89).count(),0);await shot('03-return');
  const saved=await original(89);assert.equal(saved.task.comment,'Новое решение преподавателя');
  for(const key of ['id','bankNumber','createdAt','grade','slot','topic','exam','examYears'])assert.deepEqual(saved[key],first[key]);
  assert.deepEqual(saved.task.tags,['механика']);
  const expected=structuredClone(first.task);
  expected.comment='Новое решение преподавателя';expected.graph.points[0].labelPosition={mode:'manual',dx:0,dy:-32};
  assert.deepEqual(saved.task,expected);
  assert.equal(saved.task.graph.points[0].label,'A');assert.equal(saved.task.graph.points[0].labelPosition?.dy,-32);
  const org=await page.evaluate(()=>qwBankRepository.organization());assert.ok(org.favorites.includes(saved.id)&&org.collections[0].ids.includes(saved.id));
  await group(189).locator('button').first().click();await click('#qw-label-reset');
  // Escape clears selection, then asks before discarding the dirty editor.
  await page.locator('#qw-visual-stage').press('Escape');accept=false;
  await page.locator('#qw-visual-stage').press('Escape');accept=true;
  assert.equal(await page.locator('.qw-visual-dialog:visible').count(),1);
  await page.locator('#qw-visual-stage').press('Escape');await ready();assert.equal(await group(189).count(),1);
  await group(189).locator('button').first().click();await click('#qw-label-reset');
  await page.evaluate(()=>{
   const r=qwBankRepository,write=r.updateTask;r.updateTask=async function(){r.updateTask=write;throw Error('Тестовый отказ записи');};
  });
  await action('visual-bank');await page.getByText(/Банк не подтвердил запись/).waitFor();
  assert.equal((await original(189)).task.graph.points[0].labelPosition.mode,'manual');
  await action('visual-bank');await ready();assert.equal(await group(189).count(),0);
  // Same-figure concurrent change cannot be overwritten by the older document.
  await group(289).locator('button').first().click();await click('#qw-label-reset');
  await page.evaluate(async()=>{const r=await qwBankOpen(),rec=await r.getTask('ux-289');
   rec.task.graph.xlabel='Время, с';await r.updateTask(rec.id,rec,rec.revision);});
  await action('visual-bank');await page.getByText(/Рисунок в банке уже изменён/).waitFor();
  await page.evaluate(()=>{
   const write=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){
    if(key===QW_KEY){Storage.prototype.setItem=write;throw Error('Тестовая ошибка черновика');}return write.call(this,key,value);};
  });
  await action('visual-apply');await page.getByText(/Черновик документа не записан/).waitFor();
  await page.locator('#qw-visual-stage').press('Control+s');await ready();assert.equal((await groups()).length,0);
  await shot('04-clean');
  const local=await original(289);assert.equal(local.task.graph.xlabel,'Время, с');assert.equal(local.task.graph.points[0].labelPosition.mode,'manual');
  metrics.afterDocument=await groups();
  // Print the exact HTML submitted by the UI export command with Chromium's PDF backend.
  await page.evaluate(()=>{qwPrintPreparedFrame=frame=>{window.uxPrintFrame=frame;};});
  await action('preview-pdf');await page.waitForFunction(()=>!!window.uxPrintFrame);
  const printHTML=await page.evaluate(()=>window.uxPrintFrame.srcdoc);
  const printer=await context.newPage();await printer.setContent(printHTML);await printer.evaluate(()=>window.qwPrintReady);
  metrics.pages=await printer.evaluate(()=>window.__qwPrintLayout.sheets);
  const pdf=await printer.pdf({path:path.join(out,'collection.pdf'),preferCSSPageSize:true,printBackground:true});
  assert.equal(await page.evaluate(async bytes=>(await PDFLib.PDFDocument.load(bytes)).getPageCount(),pdf.toString('base64')),metrics.pages);
  await printer.close();
  await click('#qw-dialog [data-qw-close]');
  const active=page.locator('.qw-nav-task[aria-current=true]');await active.waitFor();
  assert.equal(await active.evaluate(el=>{
   const list=el.closest('.qw-left').getBoundingClientRect(),box=el.getBoundingClientRect();
   return box.top>=list.top-1&&box.bottom<=list.bottom+1;
  }),true);
  await action('return-bank');
  await page.waitForFunction(()=>document.querySelector('#qw-bank-selected-count')?.textContent.includes('300'));
  const videoFile=await video.path();await context.close();fs.copyFileSync(videoFile,path.join(out,'workflow.webm'));await open();
  assert.deepEqual(await order(),ids);
  assert.equal((await original(89)).task.graph.points[0].labelPosition.dy,-32);
  assert.equal((await original(189)).task.graph.points[0].labelPosition.mode,'auto');
  assert.equal(await page.evaluate(()=>qwDoc.tasks[288].graph.points[0].labelPosition.mode),'auto');
  await click('.global-bar [data-target=bank]');await assemble();
  metrics.afterRestart=await groups();assert.equal(metrics.afterRestart.length,1);assert.equal(await group(289).count(),1);
  await shot('05-reassembled');
  // Force a different page number while a figure is open to exercise the return anchor.
  const warning=group(289).locator('button').first();
  const warningPage=async()=>Number((await warning.innerText()).match(/Стр\. (\d+)/)[1]);
  const oldPage=await warningPage();await warning.click();
  await page.evaluate(()=>{for(const t of qwDoc.tasks.slice(1,6))t.pageBreak=true;});
  await action('visual-cancel');await ready();const newPage=await warningPage();
  assert.ok(newPage>oldPage);assert.ok(await position(289)>=-1&&await position(289)<800);
  metrics.repagination={before:oldPage,after:newPage};
  await warning.click();await click('#qw-label-reset');
  accept=false;await click('.qw-visual-dialog [data-qw-close]');accept=true;
  assert.equal(await page.locator('.qw-visual-dialog:visible').count(),1);
  await page.evaluate(async()=>{const r=await qwBankOpen(),record=await r.getTask('ux-289');await r.deleteTask(record.id,record.revision);});
  await action('visual-bank');await page.getByText(/Исходное задание отсутствует/).waitFor();
  await click('.qw-visual-dialog [data-qw-close]');await ready();assert.equal(await group(289).count(),1);
  await click('#qw-dialog [data-qw-close]');
  await click('.global-bar [data-target=studio]');await click('[data-ms=new]');
  await page.fill('[data-ms=new-title]','Опыт с маятником');await click('[data-ms=create]');
  const textBox=page.locator('[data-ms-text]').first();await textBox.fill('Измерим период колебаний.');
  let downloads=0;page.on('download',()=>downloads++);
  await textBox.press('Control+s');
  await page.waitForFunction(()=>!materialSession.dirty&&!materialSession.pending&&!materialSession.error);
  const savedLesson=await page.evaluate(async()=>(await materialStore('get',{id:materialSession.doc.id})).doc);
  assert.equal(savedLesson.blocks[0].items[0].source,'Измерим период колебаний.');assert.equal(downloads,0);
  const exported=page.waitForEvent('download');await click('[data-ms=export]');
  const material=JSON.parse(fs.readFileSync(await (await exported).path(),'utf8'));
  assert.equal(material.title,'Опыт с маятником');await textBox.press('Escape');
  await click('[data-material-id="'+material.id+'"]');assert.match(await textBox.innerText(),/период колебаний/);
  assert.deepEqual(errors,[]);metrics.saved={id:saved.id,number:saved.bankNumber,revision:saved.revision,position:saved.task.graph.points[0].labelPosition};
  fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(metrics,null,2)+'\n');
  console.log('PASS 300 tasks, two bank corrections, draft-only, cancellation, conflict, failed writes, PDF and restart.',metrics.pages,'pages');
 } finally {
  await context?.close();
  if(path.dirname(profile)===os.tmpdir()&&path.basename(profile).startsWith('qo-product-ux-'))
   fs.rmSync(profile,{recursive:true,force:true});
 }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
