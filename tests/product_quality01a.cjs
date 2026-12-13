/* Synthetic catalogue and real UI queue, plus stale-attachment publication guard. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),{chromium}=require('playwright');
(async()=>{
 const html=await fs.readFile('Quantum-Office.html'),server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const browser=await chromium.launch();
 try{
  const ctx=await browser.newContext({viewport:{width:1600,height:1000}}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  const out='evidence/ink-quality02/product-quality01';await fs.mkdir(out,{recursive:true});
  await p.goto('http://127.0.0.1:'+server.address().port);
  await p.evaluate(async()=>{
   route('work');await qwBankRepository.open();
   for(const [i,prompt] of ['Тело прошло 120 м за 15 с. Найдите среднюю скорость.','На графике изображена зависимость скорости от времени. Найдите путь за первые 6 с.','Решите квадратное уравнение \\(x^2-5x+6=0\\).','Найдите сопротивление участка цепи.','Вычислите площадь треугольника.'].entries()){
    const t=qwTask(i===1?'graph':'short');t.prompt=prompt;t.answer='Скрытое поле ответа';t.comment='Старое решение';
    await qwBankRepository.createTask({id:'quality-'+i,subject:i===2||i===4?'math':'physics',topic:'Демонстрационные задания',task:t});
   }
   await qwBank();
  });
  const list=p.locator('#qw-bank-list'),row=id=>list.locator('[data-bank-entry="quality-'+id+'"]'),state=id=>row(id).locator('[data-ink-state]');
  await row(0).waitFor();assert.equal(await state(0).getAttribute('data-ink-state'),'missing');
  await p.locator('#qw-bank-search').fill('');await row(0).waitFor();
  await p.locator('#qw-bank-inkReady').selectOption('missing');await p.waitForFunction(()=>document.querySelector('.qw-bank-catalogue-results').getAttribute('aria-busy')==='false');
  await row(0).locator('input').check();await row(1).locator('input').check();
  await p.locator('[data-qw-action="bank-solve-selection"]').click();
  const f=p.frameLocator('.qw-ink-embedded iframe'),sheet=f.frameLocator('#publication'),layer=sheet.locator('.ink-layer').first();
  const draw=async()=>{await layer.waitFor();await f.locator('#zoom').selectOption('0.75');const r=await layer.boundingBox();await p.mouse.move(r.x+r.width*.15,r.y+r.height*.27);await p.mouse.down();await p.mouse.move(r.x+r.width*.4,r.y+r.height*.31,{steps:8});await p.mouse.up();assert.ok(await sheet.locator('[data-stroke]').count()>0);};
  await draw();assert.match(await p.locator('[data-bank-edit-state]').innerText(),/Решение 1 из 2.*несохранённые/);assert.equal(await p.locator('.qw-ink-focus .qw-bank-edit-side:visible').count(),0);
  assert.equal(await f.locator('#remove-page').isDisabled(),true);
  const initial=await sheet.locator('main>.qw-print-page').count();assert.equal(Number(await f.locator('#remove-page').getAttribute('data-condition-pages')),initial);
  await f.locator('#add').click();await sheet.locator('main>.qw-print-page').nth(initial).waitFor();assert.equal(await sheet.locator('main>.qw-print-page').count(),initial+1);
  await f.locator('body:not([inert])').waitFor();
  assert.equal(await f.locator('#page').inputValue(),String(initial),'new page is active');
  assert.equal(await f.locator('#remove-page').isDisabled(),false);
  await f.locator('#zoom').selectOption('0.5');
  await f.locator('#page').selectOption({value:'0'});assert.equal(await f.locator('#remove-page').isDisabled(),true);
  await f.locator('#page').selectOption({value:String(initial)});
  // A string selector also matches a visible label: '1' is the FIRST sheet's
  // label but the SECOND sheet's value. Always use an exact value object.
  // Wait for queued layout/scroll events, not just the select's synchronous change.
  await sheet.locator('body').evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(await f.locator('#page').inputValue(),String(initial),'explicit page survives zoom and queued scroll');
  assert.equal(await f.locator('#remove-page').isDisabled(),false);
  console.log('Additional page navigation',await f.locator('body').evaluate(b=>({selected:b.querySelector('#page').value,protected:b.querySelector('#remove-page').dataset.conditionPages,disabled:b.querySelector('#remove-page').disabled,sheets:[...b.querySelector('#publication').contentDocument.querySelectorAll('main>.qw-print-page')].map(e=>({top:e.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom}))})));
  await f.locator('#remove-page').click();await sheet.locator('main>.qw-print-page').nth(initial).waitFor({state:'detached'});
  await f.locator('#undo').click();await sheet.locator('main>.qw-print-page').nth(initial).waitFor();
  await f.locator('#page').selectOption({value:String(initial)});assert.equal(await f.locator('#remove-page').isDisabled(),false);
  await f.locator('#redo').click();await sheet.locator('main>.qw-print-page').nth(initial).waitFor({state:'detached'});
  assert.equal(await f.locator('#remove-page').isDisabled(),true);await f.locator('#page').selectOption({value:'0'});
  assert.match(await p.locator('[data-bank-edit-state]').innerText(),/Решение 1 из 2/);assert.match(await p.locator('[data-qw-action="bank-edit-save"]').innerText(),/далее/);
  await p.screenshot({path:out+'/queue.png'});
  await p.locator('[data-qw-action="bank-edit-save"]').click();await p.waitForFunction(()=>document.querySelector('[data-bank-edit-state]')?.textContent.includes('2 из 2'));
  await draw();await p.locator('[data-qw-action="bank-edit-save"]').click();await row(2).waitFor();
  assert.equal(await p.locator('#qw-bank-inkReady').inputValue(),'missing');assert.equal(await row(0).count(),0);assert.match(await p.locator('#qw-bank-selected-count').innerText(),/Выбрано: 2/);
  const old=await p.evaluate(async()=>{const r=await qwBankRepository.getTask('quality-1'),old={...r.task,source:qwBankSource(r)};r.task.prompt+=' Изменённое условие.';await qwBankRepository.updateTask(r.id,r,r.revision);return old;});
  const readiness=await p.evaluate(()=>qwBankRepository.inkReadiness(['quality-0','quality-1','quality-2']));
  assert.deepEqual(readiness,{'quality-0':'ready','quality-1':'review','quality-2':'missing'});
  for(const [filter,id,count] of [['ready',0,1],['review',1,1],['missing',2,3],['all',0,5]]){
   await p.locator('#qw-bank-inkReady').selectOption(filter);await row(id).waitFor();await p.waitForFunction(()=>document.querySelector('.qw-bank-catalogue-results').getAttribute('aria-busy')==='false');
   assert.equal(await list.locator('[data-bank-entry]').count(),count);
   if(filter==='review')await p.screenshot({path:out+'/filter-review.png'});
  }
  await row(0).locator('[data-bank-view]').click();await p.locator('[data-bank-ink="quality-0"]').waitFor();await p.screenshot({path:out+'/catalogue.png'});
  // Old work copy must NOT allow a solution which no longer matches its bank original.
  await p.evaluate(async old=>{
   const r=await qwBankRepository.getTask('quality-0');qwDoc={...qwProject(),title:'Физика · тренировочная работа',layout:'compact',tasks:[{...r.task,source:qwBankSource(r)},old]};
   window.__printedPair=[];window.__missing=[];window.confirm=text=>{window.__missing.push(text);return true;};
   qwPrintPreparedFrame=frame=>{window.__printedPair.push(frame.contentDocument.documentElement.outerHTML);frame.contentWindow.dispatchEvent(new Event('afterprint'));};await qwPreview();
  },old);
  await p.locator('[data-ink-export=teacher]').check();await p.locator('[data-qw-action=preview-pdf]').click();
  await p.waitForFunction(()=>window.__printedPair.length===2);
  const outputs=await p.evaluate(()=>({html:window.__printedPair,missing:window.__missing}));assert.ok(outputs.missing.some(s=>/сверки решения заданий 2/.test(s)));
  for(const [i,name] of ['student','teacher'].entries()){
   const tab=await ctx.newPage();await tab.setContent(outputs.html[i]);await tab.evaluate(()=>document.fonts.ready);
   assert.doesNotMatch(await tab.locator('body').innerText(),/Скрытое поле ответа|Старое решение/);
   assert.equal(await tab.locator('.ink-layer > path:not(.lab-grid), .ink-layer > circle').count(),i===1?1:0,'only current vector pen stroke is published');
   await tab.pdf({path:out+'/'+name+'.pdf',preferCSSPageSize:true,printBackground:true});await tab.close();
  }
  assert.deepEqual(errors,[]);await fs.writeFile(out+'/result.json',JSON.stringify({readiness,warning:outputs.missing,status:'PASS'},null,2));
  console.log('PASS product quality 01A: queue, selection, filter, exact readiness, stale bank-copy exclusion, paired PDFs');
  await require('./product_quality01b.cjs').run({p,ctx,out});
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
