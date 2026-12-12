const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const out=path.resolve('evidence/product-ux-02');
fs.mkdirSync(out,{recursive:true});
async function exercise(browser,size){
 const context=await browser.newContext({offline:true,colorScheme:'light',viewport:{width:1440,height:960},
  ...(size===3000?{recordVideo:{dir:out,size:{width:1152,height:768}}}:{})});
 const p=await context.newPage(),errors=[],times={};
 p.setDefaultTimeout(12000);p.on('dialog',d=>d.accept());p.on('pageerror',e=>errors.push(e.message));
 const l=s=>p.locator(s),click=s=>l(s).click(),action=k=>click('[data-qw-action="'+k+'"]:visible');
 const view=n=>'[data-bank-view="n'+n+'"]',edit=n=>'[data-bank-edit="n'+n+'"]';
 const check=n=>l('[data-bank-select="n'+n+'"]').check();
 const shot=name=>p.screenshot({path:path.join(out,name+'-'+size+'.png')});
 const ready=async n=>{await l(view(n)).waitFor();await l('.qw-bank-catalogue-results[aria-busy=false]').waitFor();};
 async function measure(key,run,n){
  const start=performance.now();await run();await ready(n);
  times[key]=Math.round(performance.now()-start);
 }
 try{
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  await p.evaluate(async count=>{
   qoThemePreference='light';qoApplyAppearance();
   const r=await qwBankOpen();
   for(let start=0;start<count;start+=300){
    const items=Array.from({length:300},(_,i)=>{
     const n=start+i+1,task=qwTask(n===31?'graph':'short');
     task.prompt='Определите путь тела за '+n+' с.';task.answer='5';
     if(n===31)task.graph.points=[{x:2,y:3,label:'A',labelPosition:{mode:'manual',dx:0,dy:0}},{x:7,y:6,label:''}];
     return {id:'n'+n,bankNumber:n,subject:'physics',grade:'11',exam:n%2?'ege':'oge',topic:'Движение',task};
    });
    await r.importBank({format:'quantum-work-bank',version:1,items});
   }
   const org=await r.organization();await r.saveOrganization(org,{...org,collections:[{id:'lesson',name:'Урок',ids:['n31']}]});
  },size);
  await measure('open',()=>click('.global-bar [data-target=bank]'),1);
  await check(1);await measure('next',()=>click('[data-bank-page=next]'),31);await check(31);
  await measure('reverse',()=>l('#qw-bank-sort').selectOption('reverse'),size);
  await measure('filter',()=>l('#qw-bank-exam').selectOption('ege'),size-1);
  assert.equal(await l('[data-bank-view]').first().getAttribute('data-bank-view'),'n'+(size-1));
  await measure('search',()=>l('#qw-bank-search').fill('00089'),89);
  await click('[data-bank-select-all]');
  await p.waitForFunction(()=>document.querySelector('#qw-bank-selected-count').textContent.includes('Выбрано: 3'));
  assert.match(await l('#qw-bank-selected-count').innerText(),/3 .*2/);
  await l('#qw-bank-search').fill('');await ready(size-1);
  const target=size-49;
  await click(view(target));await l(edit(target)).waitFor();
  const scroll=()=>l('#qw-bank-list').evaluate(e=>e.scrollTop);
  const top=await scroll();assert.ok(top>0);
  await click(edit(target));await l('[data-bank-live=prompt]').click();await p.keyboard.press('End');
  const formula=l('[data-bank-format-select=formula]');
  if(!await formula.isVisible())await p.getByRole('button',{name:/Ещё/}).first().click();
  await formula.selectOption('math');await l('[data-eq-build] input').first().fill('v');await click('[data-eq-apply]');
  await click('[data-bank-visual=graph]');
  if(!await l('#qw-graph-preset').isVisible())await click('[data-visual-panel=tools]');
  await l('#qw-graph-preset').selectOption('v');await action('visual-apply');
  await measure('saveReturn',()=>action('bank-edit-save'),target);
  await l(edit(target)).waitFor();assert.ok(Math.abs(await scroll()-top)<4);
  assert.equal(await l(view(target)).getAttribute('aria-current'),'true');
  const stored=await p.evaluate(async n=>(await (await qwBankOpen()).getTask('n'+n)).task,target);
  assert.ok(stored.prompt.includes('v'));assert.equal(stored.illustrations[0].kind,'graph');
  await shot('catalogue');
  await click(view(target-2));await click(edit(target-2));
  await l('[data-bank-edit-field=exam]').selectOption('oge');await action('bank-edit-save');
  await p.getByText(/сохранено. Оно больше не входит/).waitFor();await shot('filtered');
  assert.equal(await l(view(target-2)).count(),0);
  await click('[data-scope=lesson]');await ready(31);
  assert.match(await l('#qw-bank-selected-count').innerText(),/3 .*2/);
  await action('bank-assemble');const preview=()=>l('#qw-print-preview-frame[data-ready]').waitFor();
  await preview();await click('#qw-dialog [data-qw-close]');
  assert.deepEqual(await p.evaluate(()=>qwDoc.tasks.map(t=>t.source.id).sort()),['n1','n31','n89']);
  await l('[data-bank-live=prompt]').fill('По графику определите скорость.');
  await click('[data-bank-tab=comment]');await l('[data-bank-live=comment]').fill('Сравним значения.');
  await click('[data-work-update-original]');
  await p.waitForFunction(async()=>(await (await qwBankOpen()).getTask('n31')).task.comment==='Сравним значения.');
  await click('[data-action=work-preview]');await preview();await click('#qw-label-warnings summary');
  await l('#qw-label-warnings section button').first().click();await click('#qw-label-reset');await action('visual-bank');await preview();
  assert.equal(await l('#qw-label-warnings section').count(),0);
  await p.evaluate(()=>{qwPrintPreparedFrame=frame=>{window.printSource=frame.srcdoc;};});
  await action('preview-pdf');await p.waitForFunction(()=>!!window.printSource);
  const printer=await browser.newPage();await printer.setContent(await p.evaluate(()=>window.printSource));
  await printer.evaluate(()=>window.qwPrintReady);
  const pdf=await printer.pdf({path:path.join(out,'collection-'+size+'.pdf'),preferCSSPageSize:true,printBackground:true});
  assert.ok(pdf.length>1000);await printer.close();
  const original=await p.evaluate(async()=>(await (await qwBankOpen()).getTask('n31')).task);
  assert.equal(original.graph.points[0].labelPosition.mode,'auto');assert.equal(original.comment,'Сравним значения.');
  assert.equal(original.prompt,'По графику определите скорость.');
  assert.deepEqual(errors,[]);console.log('PASS A/B',size,times);
  fs.writeFileSync(path.join(out,'times-'+size+'.json'),JSON.stringify(times,null,2));
 }catch(e){await shot('failure');console.error(errors,times);throw e;}
 finally{await context.close();if(p.video())await p.video().saveAs(path.join(out,'bank-work.webm'));}
}
(async()=>{const browser=await chromium.launch();try{for(const n of [300,3000])await exercise(browser,n);}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
