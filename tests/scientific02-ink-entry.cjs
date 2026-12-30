// Real packaged Bank → Ink. Uses isolated file:// browser storage, synthetic tasks only.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
(async()=>{
 const file=process.argv[2];if(!file)throw Error('Usage: node tests/scientific02-ink-entry.cjs path/to/Quantum-Office.html');
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage({offline:true,viewport:{width:1460,height:940}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(7500);
  await page.goto(pathToFileURL(file).href);
  await page.evaluate(async()=>{await qwBankRepository.open();const task=qwTask('short');task.prompt='Изолированное испытание Ink';await qwBankRepository.createTask({id:'sciInk2Fixture',subject:'physics',task});await qwOpenInk({id:'sciInk2Fixture'});});
  const ink=page.frameLocator('.qw-ink-dialog iframe'),layers=ink.frameLocator('#publication').locator('.ink-layer'),layer=layers.first(),id=k=>ink.locator('#'+k),click=k=>id(k).click();
  const draw=(points,el=layer)=>el.evaluate((node,pts)=>{
    const fire=(type,p)=>{const xy=new DOMPoint(...p).matrixTransform(node.getScreenCTM());node.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'pen',pointerId:45,isPrimary:true,button:0,buttons:type==='pointerup'?0:1,pressure:type==='pointerup'?0:.64,clientX:xy.x,clientY:xy.y}));};
    fire('pointerdown',pts[0]);pts.slice(1).forEach(p=>fire('pointermove',p));fire('pointerup',pts.at(-1));},points);
  const selected=async()=>Number((await id('selection-count').textContent()).match(/\d+/)[0]);
  const count=el=>el.locator('.ink-strokes > [data-stroke]').count();
  const rectangle=(x,y,u,v)=>[[x,y],[u,y],[u,v],[x,v]];
  const saved=async()=>{await click('save');await id('message').filter({hasText:'Сохранена редакция'}).waitFor();return page.evaluate(async()=>JSON.stringify((await qwBankRepository.readInk('sciInk2Fixture')).ink.ink));};
  await layer.waitFor();await click('pen');
  await draw([[30,80],[62,80],[100,80],[142,80]]);
  await click('select');await id('pro-region').selectOption('center');await draw(rectangle(25,70,43,86));assert.equal(await selected(),0,'old centre mode');
  await id('pro-region').selectOption('lasso');await draw(rectangle(25,70,43,86));assert.equal(await selected(),1,'crossing clip far from object center');
  await click('recognize-ink');assert.equal(await layer.locator('[data-ink-shape=art]').count(),1);
  await click('undo');assert.equal(await layer.locator('[data-ink-shape=art]').count(),0);await click('redo');assert.equal(await layer.locator('[data-ink-shape=art]').count(),1);
  // A hollow closed path is not a painted area; selecting only its interior selects nothing.
  await click('shape');await ink.locator('[data-kind="ellipse"]').click();await draw([[57,145],[138,189]]);await click('select');
  await draw(rectangle(88,158,103,175));assert.equal(await selected(),0);
  await draw(rectangle(53,155,62,178));assert.equal(await selected(),1,'stroke along the left arc');
  // Exercise an actual cross-page copy without switching away and back through the clipboard.
  await click('add');await id('page').selectOption('0');await click('select');await draw(rectangle(26,66,149,91));assert.equal(await selected(),1);
  if(await id('ink-mode').getAttribute('aria-pressed')!=='true')await click('ink-mode');
  await id('copy-page').selectOption('1');await id('page').evaluate(el=>new Promise((res,rej)=>{const t=Date.now();(function poll(){if(el.value==='1')return res();if(Date.now()-t>2500)return rej(Error('copy did not navigate'));setTimeout(poll,20);})();}));
  assert.equal(await count(layers.nth(1)),1);assert.equal(await count(layer),2);
  await click('pen');await id('pro-library').locator('summary').click();await id('style-name').fill('Контур');await click('style-add');
  await id('pro-colors').locator('summary').click();await click('favorite');
  if(await id('ink-mode').getAttribute('aria-pressed')==='true')await click('ink-mode');
  await ink.locator('#pro-styles button').filter({hasText:'Контур'}).click();await ink.locator('#ink-quick-favorites button').first().click();
  await click('eraser');await id('pro-erase-mode').selectOption('pressure');
  const serial=await saved(),model=JSON.parse(serial);assert.equal(model.pages.length,2);
  assert.notEqual(model.pages[0].strokes[0].id,model.pages[1].strokes[0].id);assert.deepEqual(model.pages[0].strokes[0].points,model.pages[1].strokes[0].points);
  await click('back');await page.locator('.qw-ink-dialog').waitFor({state:'detached'});
  await page.reload();await page.evaluate(async()=>{await qwBankRepository.open();await qwOpenInk({id:'sciInk2Fixture'});});await layer.waitFor();
  await click('select');assert.equal(await id('pro-region').inputValue(),'lasso');await click('eraser');assert.equal(await id('pro-erase-mode').inputValue(),'pressure');
  await click('pen');assert(await ink.locator('#pro-styles button').filter({hasText:'Контур'}).isVisible());assert(await ink.locator('#ink-quick-favorites button').first().isVisible());
  assert.equal(serial,await page.evaluate(async()=>JSON.stringify((await qwBankRepository.readInk('sciInk2Fixture')).ink.ink)));assert.deepEqual(errors,[]);
  // A grouped legacy basic shape must not lose membership when rotation upgrades it to art-v3.
  await click('select');if(await id('ink-mode').getAttribute('aria-pressed')!=='true')await click('ink-mode');
  await id('page').selectOption('0');await draw(rectangle(18,65,155,201));assert.equal(await selected(),2);
  await click('group');await id('turn-angle').fill('12');await click('turn');
  const turned=JSON.parse(await saved()).pages[0].strokes;assert(turned[0].groupId&&turned[0].groupId===turned[1].groupId);
  assert.notDeepEqual(turned[0].points,model.pages[0].strokes[0].points);
  await click('undo');const back=JSON.parse(await saved()).pages[0].strokes;assert.deepEqual(back[0].points,model.pages[0].strokes[0].points);
  await click('redo');assert.deepEqual(JSON.parse(await saved()).pages[0].strokes,turned);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({groupRotationExactUndoRedo:true,profile:'offline packaged file / synthetic bank',lassoCrossing:true,hollowInteriorExcluded:true,arcTouches:true,recogniseUndoRedo:true,copyBetweenPages:true,quickStylesAndFavourites:true,pressureModePersisted:true,exactReopen:true,errors}));
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
