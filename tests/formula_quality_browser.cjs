const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const stix=process.argv.includes('--typeface');
const out=stix?'evidence/formula-readability/':'evidence/formula-quality/';
const url=pathToFileURL(path.resolve(out+'Quantum-Office-FORMULA-QUALITY-01'+(stix?'.2':'')+'.html')).href;
(async()=>{
 const b=await chromium.launch();
 const ctx=await b.newContext({offline:true,viewport:{width:1540,height:960}});
 await ctx.addInitScript(()=>{window.print=()=>{}});
 const p=await ctx.newPage(),errors=[];p.setDefaultTimeout(6200);
 const l=s=>p.locator(s),click=s=>l(s).click(),key=k=>p.keyboard.press(k);
 const ink=p.frameLocator('.ms-ink-frame'),sheet=ink.frameLocator('#publication'),layer=sheet.locator('.ink-layer').first();
 const btn=id=>ink.locator('#'+id),act=id=>btn(id).click(),eq=l('.qw-equation-editor'),code=eq.locator('textarea');
 const shot=name=>p.screenshot({path:out+name+'.png'}),dialogShot=name=>eq.screenshot({path:out+name+'.png'});
 const model=()=>p.evaluate(()=>structuredClone(materialSession.doc.blocks[0].items[0]));
 const saved=()=>p.waitForFunction(()=>!materialSession.pending&&!materialSession.dirty&&!materialSession.error&&!materialInkBusy());
 const open=name=>l('[data-material-id]').filter({hasText:name}).first().click();
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});p.on('dialog',d=>d.accept());
 async function latex(v){
  await eq.locator('summary').click();await code.fill(v);await eq.locator('summary').click();
  await eq.locator('[data-eq-build] input').first().waitFor();
 }
 const apply=async()=>{await click('[data-eq-apply]');await eq.waitFor({state:'detached'})};
 try {
  await p.goto(url);await open('Формулы на листе');await layer.waitFor();await saved();await shot('Notebook');
  const before=await model();assert.equal(before.resources.length,7);
  for(const entry of before.resources)assert.equal(JSON.parse(entry.data).model.version,stix?3:1);
  const archive=await p.evaluate(async stix=>{
   const raw=await materialMakeArchive(),a=await materialReadArchive(new Blob([raw]));
   if(a.documents.length!==(stix?4:3))throw Error('catalog');return raw;
  },stix);
  fs.writeFileSync(out+'Examples.qmcatalog',archive);
  await btn('ink-export').selectOption('pdf');
  const print=ink.frameLocator('#measure');await print.locator('section').nth(1).waitFor({state:'attached'});
  assert.equal(await print.locator('[data-ink-equation]').count(),7);
  const tab=await ctx.newPage();await tab.setContent(await print.locator('html').evaluate(el=>el.outerHTML));
  await tab.pdf({path:out+'Notebook.pdf',printBackground:true,preferCSSPageSize:true});await tab.close();
  const [dl]=await Promise.all([p.waitForEvent('download'),btn('ink-export').selectOption('png')]);
  await dl.saveAs(out+'Kinematics.png');
  assert.equal(fs.readFileSync(out+'Kinematics.png').readUInt32BE(16),3508);
  await act('select');
  const formula=layer.locator('[data-ink-equation]').first(),r=await formula.boundingBox();
  await p.mouse.dblclick(r.x+r.width/2,r.y+r.height/2);
  await eq.waitFor();assert.equal(await code.inputValue(),'\\vec{a}=\\frac{\\vec{v}-\\vec{v}_{0}}{t}');
  assert.equal(await eq.locator('[data-eq-preview] svg').getAttribute('aria-label'),await code.inputValue());
  await dialogShot('Ink-editor');
  await latex('\\vec{a}=\\frac{Δ\\vec{v}}{Δt}');
  await eq.locator('input[type=color]').evaluate(el=>{el.value='#994633';el.dispatchEvent(new Event('input',{bubbles:true}))});
  assert.equal(await eq.locator('[data-eq-preview] svg').getAttribute('fill'),'#994633');
  await apply();await saved();assert.notDeepEqual(await model(),before);
  assert.ok((await model()).resources.some(r=>JSON.parse(r.data).model.color==='#994633'));
  await act('undo');assert.deepEqual(await model(),before);await act('redo');
  await act('ink-equation');await eq.waitFor();await latex('E_{k}=\\frac{mv^{2}}{2}');await apply();await saved();
  const added=await model();assert.equal(added.resources.length,8);
  assert.ok(added.resources.some(r=>JSON.parse(r.data).model.version===3));
  const editNumber=async(id,n)=>{await btn(id).fill(String(n));await btn(id).press('Tab')};
  await editNumber('image-width',52);await editNumber('image-angle',25);
  const obj=(await model()).model.pages[0].strokes.at(-1);
  assert.equal(obj.rotation,25);assert.ok(Math.abs(obj.width-52)<.02);
  assert.ok(Math.abs(obj.width/obj.height-obj.resource.width/obj.resource.height)<1e-6);
  const target=await layer.locator('[data-ink-equation]').last().boundingBox();
  const x=target.x+target.width/2,y=target.y+target.height/2;
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+79,y-46,{steps:8});await p.mouse.up();
  await saved();const moved=(await model()).model.pages[0].strokes.at(-1);
  assert.ok(moved.x>obj.x+1&&moved.y<obj.y-1);
  await key('Control+c');await key('Control+v');
  await p.waitForFunction(count=>materialSession.doc.blocks[0].items[0].model.pages[0].strokes.length===count+1,added.model.pages[0].strokes.length);
  assert.equal((await model()).model.pages[0].strokes.length,added.model.pages[0].strokes.length+1);
  await saved();const edited=await model();await act('back');await p.reload();await open('Формулы на листе');await layer.waitFor();await saved();assert.deepEqual(await model(),edited);
  console.log('PASS Ink');
  await act('select');await key('Control+a');await act('group');await saved();
  const grouped=(await model()).model.pages[0].strokes;
  assert.ok(grouped[0].groupId);assert.equal(new Set(grouped.map(item=>item.groupId)).size,1);
  await act('undo');await saved();assert.deepEqual(await model(),edited);
  await act('back');
  await open('Школьные формулы');await l('[data-ms-text] math').first().waitFor();await shot('Lecture');
  await l('[data-ms-text] math').first().dblclick();await eq.waitFor();await click('[data-eq-cancel]');
  await p.evaluate(()=>{
   const observer=new MutationObserver(records=>records.flatMap(r=>[...r.addedNodes]).forEach(node=>{
    if(node instanceof HTMLIFrameElement&&node.classList.contains('ms-print-frame'))node.contentWindow.print=()=>{};
   }));observer.observe(document.body,{childList:true,subtree:true});
  });
  await click('.ms-export summary');await click('[data-ms=print]');
  const frame=l('.ms-print-frame');
  await frame.contentFrame().locator('figure.ms-scientific svg [data-qw-math-rule]').first().waitFor({state:'attached'});
  const lectureTab=await ctx.newPage();await lectureTab.setContent(await frame.evaluate(f=>'<!doctype html>'+f.contentDocument.documentElement.outerHTML));
  await lectureTab.evaluate(()=>document.fonts.ready);await lectureTab.pdf({path:out+'Lecture.pdf',format:'A4',printBackground:true});await lectureTab.close();
  await click('[data-ms=to-catalog]');await open('Как читать график скорости');
  await l('[data-ms-text] math').first().dblclick();await eq.waitFor();await click('[data-eq-cancel]');
  await click('[data-ms=to-catalog]');
  console.log('PASS lecture and script');
  await p.evaluate(()=>{qwEquationEditor('',v=>window.testValue=v)});
  await click('[data-eq-tool=frac]');await p.keyboard.insertText('x+1');
  assert.ok(await eq.locator('[data-eq-apply]').isDisabled());assert.equal(await eq.locator('mfrac .qw-eq-hole').count(),1);
  await key('Tab');await dialogShot('Partial');
  await p.keyboard.insertText('2');assert.equal(await code.inputValue(),'\\frac{x+1}{2}');
  await key('ArrowUp');assert.equal(await p.evaluate(()=>document.activeElement.value),'x+1');
  await key('Alt+ArrowUp');await click('[data-eq-tool=sqrt]');
  assert.equal(await code.inputValue(),'\\sqrt{\\frac{x+1}{2}}');
  await key('Control+z');assert.equal(await code.inputValue(),'\\frac{x+1}{2}');await key('Control+y');
  await click('[data-eq-group="2"]');await click('[data-eq-star]');
  const tg='[data-eq-item="Тригонометрия|tg"]';await click(tg);await click('[data-eq-group="9"]');await click(tg);
  await p.keyboard.insertText('α');assert.ok(await eq.locator('[data-eq-apply]').isEnabled());
  await click('[data-eq-group="8"]');assert.equal(await eq.locator(tg).count(),1);
  await latex('\\log_{2}\\left(\\sqrt{1+\\frac{1}{x}}\\right)=3');await click('[data-eq-group="1"]');await dialogShot('Algebra');
  await apply();assert.equal(await p.evaluate(()=>window.testValue),'\\log_{2}\\left(\\sqrt{1+\\frac{1}{x}}\\right)=3');
  await p.evaluate(()=>{qwEquationEditor('\\frac{x}{y}',()=>{})});
  await key('Control+a');await key('Control+c');await key('ArrowRight');await key('Control+v');
  await p.waitForFunction(()=>document.querySelector('.qw-equation-editor textarea').value==='\\frac{x}{y}\\frac{x}{y}');
  await key('Control+z');assert.equal(await code.inputValue(),'\\frac{x}{y}');
  await latex('(1+\\frac{a}{b})^2');assert.equal(await eq.locator('[data-node=sup] [data-node=fence]').count(),1);
  await eq.locator('[data-eq-zoom]').selectOption({label:'150%'});
  assert.equal(await code.inputValue(),'(1+\\frac{a}{b})^2');await click('[data-eq-cancel]');
  await p.evaluate(()=>{const task=qwTask('graph');task.graph.points=[{x:0,y:1},{x:6,y:9}];qwVisualEditor('graph',task,(_,model)=>window.demoGraph=model)});
  await click('[data-axis-equation=xlabel]');await latex('t_{1}');await apply();await click('[data-qw-action=visual-apply]');
  assert.equal(await p.evaluate(()=>window.demoGraph.xlabelMath),3);
  assert.equal(await p.evaluate(()=>window.demoGraph.xlabel),'\\(t_{1}\\), с');
  console.log('PASS graph and keyboard');
  await click('.qo-theme-toggle');await click('[data-appearance-theme=dark]');await key('Escape');
  await p.evaluate(()=>{qwEquationEditor('\\sin^{2}\\alpha+\\cos^{2}\\alpha=1',()=>{})});
  await click('[data-eq-group="2"]');await dialogShot('Trigonometry-dark');await click('[data-eq-cancel]');
  await p.evaluate(async()=>{
   const r=await qwBankOpen(),task=qwTask('extended');task.prompt='Запишите формулу.';
   await r.createTask({id:'eqfields',subject:'physics',task});route('bank');
  });
  await click('[data-bank-edit=eqfields]');
  for(const field of ['answer','criteria']){
   await click('[data-bank-tab='+field+']');await click('[data-bank-live='+field+']');
   await l('[data-bank-format-select=formula]').selectOption('math');await eq.waitFor();
   await latex('F=\\frac{mv^2}{R}');await apply();
   await l('[data-bank-live='+field+'] math').first().dblclick();await eq.waitFor();await click('[data-eq-cancel]');
  }
  await click('[data-qw-action=bank-edit-save]');await l('[data-bank-edit=eqfields]').waitFor();
  const task=await p.evaluate(async()=>(await qwBankRepository.getTask('eqfields')).task);
  for(const value of [task.answer,task.criteria]){assert.ok(value.includes('\\frac'));assert.match(value,/\[\[eq:\d+:inline:3\]\]/);}
  console.log('PASS answers and criteria');
  await p.evaluate(async()=>{
   await qwBankRepository.open();const task=qwTask('short');task.prompt='Найдите кинетическую энергию тела массой 2 кг при скорости 3 м/с.';task.answer='9 Дж';
   await qwBankRepository.createTask({id:'eqproof',subject:'physics',task});await qwOpenInk({id:'eqproof'});
  });
  const f=p.frameLocator('dialog.qw-ink-dialog iframe'),pub=f.frameLocator('#publication'),proof=pub.locator('[data-ink-equation]').first();
  const bank=id=>f.locator('#'+id).click(),exit=async()=>{await bank('back');await l('dialog.qw-ink-dialog').waitFor({state:'detached'})};
  await pub.locator('.ink-layer').first().waitFor();await bank('ink-equation');await latex('E_{k}=\\frac{mv^{2}}{2}=9\\,\\mathrm{Дж}');await apply();
  await proof.waitFor({state:'attached'});await bank('save');await f.getByText('Сохранена редакция 1',{exact:true}).waitFor();
  await p.evaluate(async()=>{await qwBankRepository.createVerifiedBackup()});
  await exit();await p.evaluate(()=>qwOpenInk({id:'eqproof'}));await proof.waitFor({state:'attached'});await exit();
  const student=await p.evaluate(async()=>{
   const row=await qwBankRepository.getTask('eqproof'),task={...row.task,source:{kind:'bank',id:row.id,createdAt:row.createdAt,number:row.bankNumber}};
   const work={...qwProject(),layout:'booklet',tasks:[task]};
   await qwOpenInk({work});return qwPrintDocumentHTML(work,false,{format:'booklet'});
  });
  assert.doesNotMatch(student,/ink-layer|ink-strokes|data-ink-equation/);
  await f.locator('#print').waitFor();await proof.waitFor({state:'attached'});
  for(const [name,html] of [['Teacher',await pub.locator('html').evaluate(el=>el.outerHTML)],['Student',student]]){
   const tab=await ctx.newPage();await tab.setContent(html);
   await tab.pdf({path:out+name+'.pdf',preferCSSPageSize:true,printBackground:true});await tab.close();
  }
  console.log('PASS bank, backup and publication isolation');
  assert.deepEqual(errors,[]);console.log('PASS FORMULA-QUALITY-01');
 }catch(e){console.log((await l('body').innerText()).slice(-320));await shot('Failure');throw e}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
