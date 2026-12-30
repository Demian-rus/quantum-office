// Pass one standalone HTML. Real bank -> Ink -> publication surface -> bank save/open.
// This disposable anonymous Chromium profile never uses the installed bank.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
(async()=>{
 const file=process.argv[2];if(!file)throw Error('Usage: node tests/scientific01_ink_packaged.cjs path/to/Quantum-Office.html [--without-partial]');
 const partial=!process.argv.includes('--without-partial'),browser=await chromium.launch();
 try{
  const page=await browser.newPage({offline:true,viewport:{width:1460,height:940}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(7500);
  await page.goto(pathToFileURL(file).href);
  await page.evaluate(async()=>{await qwBankRepository.open();const task=qwTask('short');task.prompt='Проверочный рисунок';await qwBankRepository.createTask({id:'sciInkFixture',subject:'physics',task});await qwOpenInk({id:'sciInkFixture'});});
  const ink=page.frameLocator('.qw-ink-dialog iframe'),layer=ink.frameLocator('#publication').locator('.ink-layer').first(),click=id=>ink.locator('#'+id).click();
  await layer.waitFor();await click('pen');await ink.locator('#pro-stabilization').selectOption('2');
  const draw=points=>layer.evaluate((el,points)=>{const fire=(type,p)=>{const xy=new DOMPoint(...p).matrixTransform(el.getScreenCTM());el.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'pen',pointerId:45,isPrimary:true,button:0,buttons:type==='pointerup'?0:1,pressure:type==='pointerup'?0:.64,clientX:xy.x,clientY:xy.y}));};fire('pointerdown',points[0]);points.slice(1).forEach(p=>fire('pointermove',p));fire('pointerup',points.at(-1));},points);
  const count=()=>layer.locator('[data-stroke]').count();
  await draw([[40,80],[80,80],[120,80]]);await draw([[44,150],[54,150]]);
  await click('select');await ink.locator('#pro-region').selectOption('lasso');await draw([[25,65],[132,65],[130,96],[28,98]]);
  assert.equal((await ink.locator('#selection-count').textContent()).trim(),'Выбрано: 1');await click('duplicate');assert.equal(await count(),3);
  await click('undo');assert.equal(await count(),2);await click('redo');assert.equal(await count(),3);
  if(partial){
   await click('eraser');await ink.locator('#pro-erase-mode').selectOption('partial');await draw([[86,69],[86,100]]);
   assert.equal(await count(),5);await click('undo');assert.equal(await count(),3);await click('redo');assert.equal(await count(),5);
  }
  await click('save');await ink.locator('#message').filter({hasText:'Сохранена редакция'}).waitFor();
  const persisted=() => page.evaluate(async()=>JSON.stringify((await qwBankRepository.readInk('sciInkFixture')).ink.ink));
  const saved=await persisted();assert.equal(JSON.parse(saved).pages[0].strokes.length,partial?5:3);
  await click('back');await page.locator('.qw-ink-dialog').waitFor({state:'detached'});
  await page.reload();await page.evaluate(async()=>{await qwBankRepository.open();await qwOpenInk({id:'sciInkFixture'});});await layer.waitFor();assert.equal(await count(),partial?5:3);assert.equal(await persisted(),saved);
  await click('pen');assert.equal(await ink.locator('#pro-stabilization').inputValue(),'2');await click('select');assert.equal(await ink.locator('#pro-region').inputValue(),'lasso');
  assert.deepEqual(errors,[]);console.log(JSON.stringify({profile:'offline Chromium / packaged bank and embedded Ink',partial,strokes:partial?5:3,coldSave:true,exactReopen:true,preferencesRetained:true,errors}));
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
