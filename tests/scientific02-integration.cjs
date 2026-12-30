/* Run against actual standalone (not a dev server); isolated Chromium profile and synthetic tasks only. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url'),{spawnSync}=require('node:child_process'),{chromium}=require('playwright');
(async()=>{
 const html=path.resolve(process.argv[2]||'Quantum-Office.html'),out=process.argv[3]&&path.resolve(process.argv[3]);if(out)await fs.mkdir(out,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
 const ctx=await b.newContext({acceptDownloads:true,viewport:{width:1440,height:960}}),p=await ctx.newPage(),errors=[];p.setDefaultTimeout(16000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
 try{
  await p.goto(pathToFileURL(html).href);
  const title='Шаблон · два пересечения',f=p.frameLocator('.qw-ink-embedded iframe'),s=f.frameLocator('#publication'),g=p.locator('dialog.qw-visual-graph'),objects=s.locator('[data-ink-image]');
  const first='sci02-template-source',second='sci02-template-target',routeBank=async()=>{await p.locator('.global-bar [data-target="bank"]').first().click();await p.locator('main[aria-label="Банк заданий"]').waitFor();};
  await p.evaluate(async ids=>{await qwBankRepository.open();for(const id of ids){const task=qwTask('short');task.prompt='Датчики определяют скорость. Площадь круга измерена дважды. Почему результаты различны?';task.answer='СЕКРЕТНЫЙОТВЕТ';await qwBankRepository.createTask({id,subject:'physics',topic:'Контрольный пример',task});}},[first,second]);
  await p.reload();await routeBank();
  async function open(id){await p.locator('[data-bank-view="'+id+'"]').click();await p.locator('[data-bank-ink="'+id+'"]').click();await s.locator('.ink-layer').first().waitFor();}
  async function save(id){await p.locator('[data-qw-action="bank-edit-save"]').click();await p.locator('[data-bank-view="'+id+'"]').waitFor();}
  async function graph(expr){const details=g.locator('[data-qg-panel]');if(!(await details.evaluate(e=>e.open)))await details.locator(':scope > summary').click();await g.locator('[data-qg-input]').fill(expr);await g.locator('[data-qg-build]').click();await g.locator('[data-qw-action=visual-apply]').click();await g.waitFor({state:'detached'});await objects.first().waitFor({state:'attached'});}
  await open(first);
  // Real keyboard gesture from the paper iframe, not an invocation of an app method.
  await s.locator('.ink-layer').first().click({position:{x:50,y:250}});await p.keyboard.press('Shift+g');await g.waitFor({state:'visible'});assert.ok(await g.locator('[data-qg-input]').evaluate(el=>el===el.ownerDocument.activeElement),'shortcut focuses formula');await graph('x^2-4');
  await f.locator('#ink-bank-template').click();await f.locator('#ink-template-name input').fill(title);await f.locator('#ink-template-name [type=submit]').click();await f.locator('#ink-template-name').waitFor({state:'hidden'});
  const src=await p.evaluate(async title=>{const row=(await qoIllustrationList()).find(r=>r.title===title);return (await qoIllustrationRead(row.id,row)).doc},title);
  assert.equal(src.title,title);assert.equal(src.type,'illustration');const model=src.blocks[0].items[0].model;assert.deepEqual([model.xlabel,model.ylabel,model.xmin,model.xmax,model.ymin,model.ymax],['x','y',-5,5,-5,5]);assert.deepEqual(src.tags,['Научный шаблон']);
  // A repeated save may not overwrite earlier names, metadata or models.
  await f.locator('#ink-bank-template').click();await f.locator('#ink-template-name input').fill('Дубликат');await f.locator('#ink-template-name [type=submit]').click();await f.locator('#ink-template-name [data-note]').filter({hasText:'уже есть'}).waitFor();await f.locator('#ink-template-name [data-cancel]').click();await save(first);
  await open(second);await f.locator('#ink-bank-science').click();await f.locator('[data-science=library]').click();
  const picker=p.locator('dialog.qo-il-picker');await picker.locator('[data-il-search]').fill(title);await picker.locator('[data-il-card=preview]').first().waitFor();
  await picker.locator('[data-il-card=preview]').first().click();await picker.locator('[data-il-action=use]').click();await picker.waitFor({state:'detached'});await objects.first().waitFor({state:'attached'});assert.equal(await objects.count(),1);
  await f.locator('#ink-bank-edit-science').click();await g.waitFor({state:'visible'});await graph('x^2-9');assert.equal(await objects.count(),1);
  assert.deepEqual(await p.evaluate(async id=>(await qoIllustrationRead(id)).doc,src.id),src,'editing target leaves reusable original intact');
  if(out)await p.screenshot({path:path.join(out,'template-in-second-task.png')});
  async function savePdf(mode,name){await f.locator('#ink-science-export').click();await f.locator('#ise-format').selectOption('pdf');await f.locator('#ise-layer').selectOption(mode);await f.locator('#ise-save:not([disabled])').waitFor();const result=p.waitForEvent('download',{timeout:45000});await f.locator('#ise-save').click();const dl=await result;if(out)await dl.saveAs(path.join(out,name));const pdfPath=await dl.path(),py=process.env.QO_PYTHON||path.join(process.env.USERPROFILE||'','.cache','codex-runtimes','codex-primary-runtime','dependencies','python','python.exe'),pdft=process.env.QO_PDFTOTEXT?spawnSync(process.env.QO_PDFTOTEXT,['-enc','UTF-8','-layout',pdfPath,'-'],{encoding:'utf8'}):spawnSync(py,['-c',"import pypdf,sys; print(chr(10).join(p.extract_text() for p in pypdf.PdfReader(sys.argv[1]).pages))",pdfPath],{encoding:'utf8',env:{...process.env,PYTHONIOENCODING:'utf-8'}});assert.equal(pdft.status,0,pdft.stderr);return pdft.stdout;}
  const full=await savePdf('full','condition-selectable.pdf'),only=await savePdf('solution','solution-only.pdf');
  assert.match(full,/Датчики\s+определяют\s+скорость/);const number=await s.locator('.qw-task-number').first().textContent();assert.ok(full.includes(number));assert.match(full,/результаты\s+различны/);assert.doesNotMatch(full,/СЕКРЕТНЫЙОТВЕТ/);assert.doesNotMatch(only,/Датчики|СЕКРЕТНЫЙОТВЕТ/);assert.deepEqual(errors,[]);
  await save(second);await p.reload();await routeBank();await open(second);await objects.first().waitFor({state:'attached'});assert.equal(await objects.count(),1);
  const targetRecord=await p.evaluate(async id=>{await qwBankRepository.open();const r=await qwBankRepository.readInk(id);return {rev:r.ink.revision,objects:r.ink.ink.pages.flatMap(p=>p.strokes).length};},second);assert.ok(targetRecord.rev>=1);assert.equal(targetRecord.objects,1);
  assert.deepEqual(errors,[]);
  if(out)await fs.writeFile(path.join(out,'integration-proof.json'),JSON.stringify({directHotkey:'Shift+G',libraryTitle:src.title,originalHash:src.library.modelHash,objectsInTarget:await objects.count(),conditionText:full.trim(),omittedInSolution:true,jsErrors:errors},null,2));
  console.log('PASS: shortcut, save/deduplicate → second real Ink task → library clone/edit; readable Cyrillic PDF search, no hidden answer or condition in solution-only.');
 }finally{await ctx.close();await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
