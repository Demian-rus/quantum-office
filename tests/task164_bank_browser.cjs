const { toolbarControl } = require('./work_editor_controls.cjs');
/* TASK164: browser acceptance for readable EGE solution editing and enlarged preview. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const os=require('node:os');
const root=path.resolve(__dirname,'..'),out=path.join(root,'evidence/task164-bank');
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'qo-task164-'));
 const launch=()=>chromium.launchPersistentContext(profile,{headless:true,args:['--no-sandbox','--disable-dev-shm-usage'],viewport:{width:1560,height:970}});
 let browser=await launch();
 try{
  const p=await browser.newPage({viewport:{width:1560,height:970}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.join(root,'Quantum-Office.html')).href);
  await p.evaluate(()=>{
   const q=qwTask('extended');q.prompt='Тело массой 2 кг движется с ускорением 3 м/с². Найдите силу.';
   q.answer='6 Н';q.comment='### Обоснование\nПрименим **второй закон Ньютона**.\n\n1. \\(F=ma\\).\n2. \\(F=2\\cdot3=6\\).';q.criteria='Записан закон Ньютона.';
   localStorage.setItem(QW_BANK_KEY,JSON.stringify([qwBankNormalize({id:'task164',bankNumber:1901,subject:'physics',grade:'11',exam:'ege',slot:'27',topic:'Динамика',task:q})]));
  });
  await p.locator('.dc-education [data-action="launcher-bank"]').click();
  await p.locator('#qw-dialog [data-bank-view="task164"]').click();
  await p.locator('#qw-dialog [data-bank-edit="task164"]').last().click();
  const editor=p.locator('.qw-bank-edit-dialog');
  await editor.locator('.qw-bank-rich-editor').first().waitFor({state:'visible'});
  assert.equal(await editor.locator('.qw-bank-rich-editor').count(),4);
  assert.equal(await editor.locator('.qw-bank-rich-tools').count(),1,'one formatting toolbar for all fields');
  await editor.locator('[data-bank-source]').click();
  const prompt=editor.locator('[data-bank-task-field="prompt"]');
  await prompt.fill('Дано: тело **массой 2 кг** имеет ускорение \\(a=3\\). Найдите силу.');
  await editor.locator('[data-bank-preview-toggle="prompt"]').click();
  const print=editor.frameLocator('[data-bank-publish-frame]');
  await print.locator('.qw-print-page').first().waitFor();
  assert.equal(await print.locator('.qw-print-page .qw-task-text strong').count(),1);
  assert.equal(await print.locator('.qw-print-page .qw-task-text math').count(),1);
  await editor.locator('[data-bank-preview-toggle="prompt"]').click();
  await editor.locator('[data-bank-tab="comment"]').click();
  const ink=editor.frameLocator('.qw-ink-embedded iframe'),layer=ink.frameLocator('#publication').locator('.ink-layer').first();
  await layer.waitFor();assert.equal(await editor.locator('[data-bank-task-field="comment"]').isVisible(),false);
  assert.equal(await ink.locator('#save').isVisible(),false);
  await ink.locator('#zoom').selectOption('0.75');const r=await layer.boundingBox();
  await p.mouse.move(r.x+r.width*.12,r.y+r.height*.25);await p.mouse.down();await p.mouse.move(r.x+r.width*.22,r.y+r.height*.28,{steps:6});await p.mouse.up();
  assert.equal(await ink.frameLocator('#publication').locator('[data-stroke]').count(),1);
  assert.equal(await p.evaluate(async()=> (await qwBankRepository.getTask('task164')).revision),1,'no implicit save');
  await editor.locator('[data-bank-tab="criteria"]').click();
  const criteria=editor.locator('[data-bank-task-field="criteria"]');
  await criteria.fill('');
  await (await toolbarControl(editor, '[data-bank-format="rubric"]')).click();
  await editor.locator('[data-bank-preview-toggle="criteria"]').click();
  await print.locator('.qw-print-page .qw-teacher-notes table').waitFor();
  await editor.locator('[data-bank-preview-toggle="criteria"]').click();
  // Hold the asynchronous compatibility-cache refresh AFTER the real
  // unified commit. No sleep and no mocked persistence: this reproduces
  // the exact interval in which the old test read qwBankRead().
  await p.evaluate(()=>{
   const original=qwBankSnapshotSmall;let release;
   const barrier=new Promise(r=>{release=r;});
   window.__task164Release=release;window.__task164RefreshEntered=false;
   qwBankSnapshotSmall=async function(...args){
    window.__task164RefreshEntered=true;await barrier;return original(...args);
   };
  });
  await editor.locator('[data-qw-action="bank-edit-save"]').click();
  await p.waitForFunction(()=>window.__task164RefreshEntered===true);
  const committed=await p.evaluate(async()=>{
   const r=await qwBankRepository.getTask('task164'),ink=await qwBankRepository.readInk('task164');
   return {r,ink:ink.ink,cached:qwBankRead()[0],count:(await qwBankRepository.getStatistics()).count};
  });
  assert.equal(committed.count,1);assert.equal(committed.r.revision,2);
  assert.equal(committed.r.bankNumber,1901);assert.match(committed.r.task.comment,/### Обоснование/);assert.match(committed.r.task.criteria,/Элемент решения/);
  assert.match(committed.r.task.prompt,/Дано:/);assert.equal(committed.ink.ink.pages[0].strokes.length,1);
  assert.equal(committed.cached.task.criteria,'Записан закон Ньютона.','reproduce stale compatibility snapshot after real commit');
  assert.equal(await editor.isVisible(),true,'editor transition must not complete with stale catalogue');
  await p.evaluate(()=>window.__task164Release());
  await editor.waitFor({state:'detached'});
  await p.locator('#qw-dialog [data-bank-view="task164"]').waitFor();
  const saved=await p.evaluate(()=>qwBankRead()[0]);
  assert.match(saved.task.criteria,/Элемент решения/);assert.equal(saved.bankNumber,1901);
  assert.equal(await p.evaluate(()=>qwBankRead().length),1,'existing bank record is updated, not duplicated');
  console.log('PASS TASK164 real repository commit precedes compatibility cache refresh; no lost criteria or Ink');
  const catalog=p.locator('#qw-dialog');
  await catalog.locator('[data-bank-view="task164"]').click();
  assert.equal(await catalog.locator('.qw-bank-video-canvas strong').count()>0,true,'formatted prompt');
  // Legacy rich text remains publishable via the explicit legacy answer publisher,
  // not in the primary Ink solution. Preserve the old math/list/table assertions.
  const legacyHTML=await p.evaluate(async()=>{const r=await qwBankRepository.getTask('task164');return qwPrintDocumentHTML({...qwProject(),layout:'booklet',tasks:[r.task]},true,{format:'answers',keyMode:'detailed',includePrompt:true,includeComments:true,includeCriteria:true});});
  const old=await browser.newPage();await old.setContent(legacyHTML);await old.evaluate(()=>window.qwPrintReady);
  assert.equal(await old.locator('.qw-teacher-notes strong').count(),1);
  assert.equal(await old.locator('.qw-teacher-notes ol li').count(),2);
  assert.equal(await old.locator('.qw-teacher-notes math').count(),2);
  assert.equal(await old.locator('.qw-teacher-notes table').count(),1);await old.close();
  await catalog.locator('[data-bank-enlarge]').click();
  assert.equal(await catalog.evaluate(e=>e.classList.contains('qw-bank-expanded')),true);
  assert.equal(await catalog.locator('[data-bank-ink]').isVisible(),true,'solution remains available when enlarged');
  await p.screenshot({path:path.join(out,'expanded-with-solution.png'),fullPage:true});
  await catalog.locator('[data-bank-enlarge]').click();
  assert.equal(await catalog.evaluate(e=>e.classList.contains('qw-bank-expanded')),false);
  assert.deepEqual(errors,[]);
  console.log('PASS TASK164 Markdown editors, legacy rich text, MathML, criteria table and inline Ink');
  // Reopen the actual editor after the save, then restart Chromium with
  // the same disposable persistent profile and check authoritative storage.
  await catalog.locator('[data-bank-edit="task164"]').last().click();
  await p.locator('.qw-bank-edit-dialog [data-bank-tab="criteria"]').click();
  assert.match(await p.locator('.qw-bank-edit-dialog [data-bank-task-field="criteria"]').inputValue(),/Элемент решения/);
  await browser.close();browser=await launch();
  const restarted=await browser.newPage();
  await restarted.goto(pathToFileURL(path.join(root,'Quantum-Office.html')).href);
  const after=await restarted.evaluate(async()=>{await qwBankRepository.open();return {row:await qwBankRepository.getTask('task164'),ink:(await qwBankRepository.readInk('task164')).ink,count:(await qwBankRepository.getStatistics()).count};});
  assert.equal(after.count,1);assert.equal(after.row.revision,2);assert.equal(after.row.bankNumber,1901);
  assert.equal(after.row.task.criteria,committed.r.task.criteria);assert.equal(after.row.task.prompt,committed.r.task.prompt);assert.equal(after.row.task.comment,committed.r.task.comment);
  assert.equal(after.ink.sha256,committed.ink.sha256);
  console.log('PASS TASK164 reopened editor and persistent Chromium restart preserve criteria, prompt and Ink');
 }finally{await browser.close();fs.rmSync(profile,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
