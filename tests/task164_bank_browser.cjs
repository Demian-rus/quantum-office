const { toolbarControl } = require('./work_editor_controls.cjs');
/* TASK164: browser acceptance for readable EGE solution editing and enlarged preview. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),out=path.join(root,'evidence/task164-bank');
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const p=await browser.newPage({viewport:{width:1560,height:970}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.join(root,'Quantum-Office.html')).href);
  await p.evaluate(()=>{
   const q=qwTask('extended');q.prompt='Тело массой 2 кг движется с ускорением 3 м/с². Найдите силу.';
   q.answer='6 Н';q.comment='### Обоснование\nПрименим **второй закон Ньютона**.\n\n1. \\(F=ma\\).\n2. \\(F=2\\cdot3=6\\).';q.criteria='Записан закон Ньютона.';
   localStorage.setItem(QW_BANK_KEY,JSON.stringify([qwBankNormalize({id:'task164',bankNumber:1901,subject:'physics',grade:'11',exam:'ege',slot:'27',topic:'Динамика',task:q})]));
  });
  await p.locator('[data-action="launcher-bank"]').click();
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
  await editor.locator('[data-qw-action="bank-edit-save"]').click();
  assert.equal(await p.evaluate(()=>qwBankRead().length),1,'existing bank record is updated, not duplicated');
  await p.waitForFunction(async()=>!!(await qwBankRepository.readInk('task164')).ink);
  const saved=await p.evaluate(()=>qwBankRead()[0]);
  assert.equal(saved.bankNumber,1901);assert.match(saved.task.comment,/### Обоснование/);assert.match(saved.task.criteria,/Элемент решения/);
  assert.equal((await p.evaluate(()=>qwBankRepository.readInk('task164'))).ink.ink.pages[0].strokes.length,1);
  const catalog=p.locator('#qw-dialog');
  await catalog.locator('[data-bank-view="task164"]').click();
  assert.equal(await catalog.locator('.qw-bank-video-canvas strong').count()>0,true,'formatted prompt');
  // Legacy rich text remains publishable via the explicit legacy answer publisher,
  // not in the primary Ink solution. Preserve the old math/list/table assertions.
  const legacyHTML=await p.evaluate(async()=>{const r=await qwBankRepository.getTask('task164');return qwPrintDocumentHTML({...qwProject(),layout:'booklet',tasks:[r.task]},true,{format:'answers',keyMode:'detailed',includePrompt:true,includeComments:true,includeCriteria:true});});
  const old=await p.context().newPage();await old.setContent(legacyHTML);await old.evaluate(()=>window.qwPrintReady);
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
  await p.close();
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
