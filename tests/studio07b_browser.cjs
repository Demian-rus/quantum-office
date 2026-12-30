/* Run after npm run build. A fresh offline profile, no imported user records. */
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch();
 try{
  const ctx=await browser.newContext({offline:true,viewport:{width:1366,height:840}});
  await ctx.addInitScript(()=>{window.print=()=>{window.top.__printed=document.documentElement.outerHTML;};});
  const p=await ctx.newPage(),errors=[];
  p.setDefaultTimeout(7500);p.on('pageerror',e=>{errors.push(e.message);console.error(e);});p.on('dialog',d=>d.accept());
  const ms=k=>p.locator('[data-ms="'+k+'"]'),ink=p.frameLocator('.ms-ink-frame'),sheet=ink.frameLocator('#publication');
  const layer=sheet.locator('.ink-layer').first(),images=sheet.locator('[data-ink-image]');
  const button=id=>ink.locator('#'+id),insert=type=>button('ink-insert').selectOption(type);
  const item=()=>p.evaluate(()=>structuredClone(materialSession.doc.blocks[0].items[0]));
  const saved=()=>p.waitForFunction(()=>!materialSession.pending&&!materialSession.dirty&&!materialSession.busy&&!materialSession.error&&!materialInkBusy());
  const open=async()=>{await p.locator('[data-material-id]').filter({hasText:'Проверка Ink'}).first().click();await layer.waitFor();};
  const url=pathToFileURL(path.resolve('Quantum-Office.html')).href;
  await p.goto(url);await p.locator('.global-bar [data-target=studio]').click();
  await ms('new').click();await ms('newtype').selectOption('handwriting');await ms('new-title').fill('Проверка Ink');
  await ms('orientation').selectOption('landscape');await ms('create').click();await layer.waitFor();
  assert.equal(await layer.getAttribute('viewBox'),'0 0 297 210');assert.equal(await sheet.locator('.qw-task-number,.qw-task-heading').count(),0);
  await button('ink-title').click();await p.locator('input[name=topic]').fill('Механика');
  await p.locator('input[name=tags]').fill('опыт, динамика');await p.locator('.ms-new-form button').click();
  const drag=async(x,y,u,v)=>{
   const r=await layer.boundingBox(),k=r.width/297;
   await p.mouse.move(r.x+x*k,r.y+y*k);await p.mouse.down();await p.mouse.move(r.x+u*k,r.y+v*k,{steps:8});await p.mouse.up();
  };
  const click=id=>button(id).click(),mode=()=>button('ink-mode').getAttribute('aria-pressed');
  const objects=async i=>(await item()).model.pages[i||0].strokes;
  const choose=k=>ink.locator('[data-kind="'+k+'"]').click(),option=(id,v)=>button(id).selectOption(v);
  const number=async(id,v)=>{await button(id).fill(String(v));await button(id).press('Tab')};
  assert.equal(await mode(),'true');
  await click('brush');await number('width',4);await ink.locator('#pro-library summary').click();await button('style-name').fill('Лекция');await click('style-add');
  await click('pencil');await ink.locator('#pro-colors summary').click();await ink.locator('#pro-set button').nth(3).click();await click('favorite');
  await ink.locator('#pro-styles button').first().click();assert.equal(await button('width').inputValue(),'4');
  for(const [i,t] of ['brush','pencil','nib','flat','marker','pen'].entries()){
   await click(t);await drag(50,30+i*10,86,36+i*10);
   assert.equal((await objects()).at(-1).tool,t);
  }
  await click('shape');await choose('roundRect');await click('filled');await option('pro-paint','cross');await number('pro-spacing',4);
  await drag(103,45,138,70);await click('select');await drag(122,62,132,72);
  assert.equal(await button('selection-count').innerText(),'Выбрано: 1');
  await option('pro-paint','linear');assert.equal((await objects()).at(-1).paint,'linear');
  await click('shape');await choose('polygon');await number('pro-sides',6);await drag(160,45,190,75);
  await click('select');await drag(170,65,171,66);
  assert.equal(await layer.locator('[data-vertex]').count(),6);
  await click('vertex-add');assert.equal((await objects()).at(-1).points.length,7);
  await click('vertex-drop');assert.equal((await objects()).at(-1).points.length,6);
  const vertex=await layer.locator('[data-vertex]').first().boundingBox(),v=vertex;
  await p.mouse.move(v.x+4,v.y+4);await p.mouse.down();await p.mouse.move(v.x+14,v.y+16);await p.mouse.up();
  assert.ok((await objects()).at(-1).points[0][1]>46);
  await p.keyboard.press('Control+a');await click('group');assert.equal(new Set((await objects()).map(s=>s.groupId)).size,1);assert.ok((await objects())[0].groupId);
  await click('turn');const before=await item();assert.notEqual(before.model.pages[0].strokes[0].points[0][0],50);
  await option('zoom','1.25');
  const view=()=>layer.evaluate(el=>[el.ownerDocument.body.style.zoom,el.ownerDocument.scrollingElement.scrollTop,el.getBoundingClientRect().x]);
  const firstView=await view();await click('ink-mode');assert.equal(await mode(),'false');assert.deepEqual(await item(),before);assert.deepEqual(await view(),firstView);
  assert.equal(await button('selection-count').innerText(),'Выбрано: 8');
  await click('undo');assert.notDeepEqual(await item(),before);await click('redo');assert.deepEqual(await item(),before);
  await click('ink-mode');await p.keyboard.press('Control+a');await p.keyboard.press('Control+c');await click('add');
  await p.keyboard.press('Control+v');await p.waitForTimeout(300);
  assert.equal((await objects(1)).length,8);assert.notEqual((await objects(1))[0].groupId,(await objects())[0].groupId);
  await click('ungroup');await option('pro-align','left');await option('move-page','0');await p.waitForTimeout(300);
  assert.equal((await objects()).length,16);assert.equal((await objects(1)).length,0);
  await click('undo');await saved();const final=await item();await click('back');await open();assert.deepEqual(await item(),final);
  await ink.locator('#pro-styles button').first().click();assert.equal(await button('width').inputValue(),'4');
  const archived=await p.evaluate(async()=>{const a=await materialReadArchive(new Blob([await materialMakeArchive()]));return a.documents[0].blocks[0].items[0]});
  assert.deepEqual(archived,final);
  await option('zoom','sheet');await option('page','0');await click('shape');await click('snap');
  for(const [i,k] of ['circle','arc','angle','rightAngle','curve','polyline','doubleArrow','ellipse','triangle','rectangle'].entries()){
   await choose(k);const x=17+i*24;
   if(k==='doubleArrow'){await option('pro-head','solid');await option('line-style','dashDot')}
   if(['circle','ellipse','triangle','rectangle'].includes(k)){
    await click('filled');await option('pro-paint',({circle:'radial',ellipse:'horizontal',triangle:'vertical',rectangle:'diagonal'})[k]);
   }
   await drag(x,113,x+17,143);const obj=(await objects()).at(-1);
   assert.equal(obj.kind,k);assert.equal(obj.points[0][1]%5,0);
  }
  await click('snap');await option('zoom','1.5');await click('select');
  const box=await layer.boundingBox(),x=box.x+42,y=box.y+55;
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+440,y+235,{steps:10});
  const rect=layer.locator('[data-marquee]'),height=()=>rect.evaluate(el=>Number(el.getAttribute('height')));
  const h=await height();await p.mouse.wheel(0,320);await p.waitForTimeout(330);
  assert.ok((await height())>h+35,'marquee follows the document under a stationary pointer');
  await p.mouse.up();assert.ok(await button('selection-count').isVisible());await saved();
  await click('back');await p.goto(url);await p.evaluate(async()=>{
    await qwBankRepository.open();const task=qwTask('short');task.prompt='Шар лежит на горизонтальном столе. Изобразите силы, действующие на шар.';task.answer='Сила тяжести и реакция опоры';
    await qwBankRepository.createTask({id:'pro',subject:'physics',task});await qwOpenInk({id:'pro'});
  });
  const f=p.frameLocator('dialog.qw-ink-dialog iframe'),pub=f.frameLocator('#publication'),svg=pub.locator('.ink-layer').first();
  const act=id=>f.locator('#'+id).click();await svg.waitFor();assert.equal(await f.locator('#ink-mode').getAttribute('aria-pressed'),'false');
  await act('ink-mode');await act('brush');
  const r=await svg.boundingBox();
  async function draw(x,y,u,v){await p.mouse.move(r.x+x,r.y+y);await p.mouse.down();await p.mouse.move(r.x+u,r.y+v,{steps:10});await p.mouse.up();}
  await draw(160,430,490,430);await act('shape');await f.locator('[data-kind=circle]').click();assert.ok(await f.locator('#filled').isChecked(),'circle fill persisted from Studio');await f.locator('#pro-paint').selectOption('cross');
  await draw(260,300,390,430);
  await f.locator('[data-kind=arrow]').click();await f.locator('#pro-head').selectOption('solid');
  await f.locator('#colors button').nth(3).click();await draw(325,365,325,490);
  await f.locator('#colors button').nth(2).click();await draw(325,365,325,240);
  await act('ink-mode');await act('save');await f.getByText('Сохранена редакция 1',{exact:true}).waitFor();
  const result=await p.evaluate(async()=>{
   const r=await qwBankRepository.readInk('pro');await qwBankRepository.createVerifiedBackup();return r.ink.ink.pages[0].strokes;
  });
  assert.equal(result[0].tool,'brush');assert.equal(result[1].paint,'cross');
  await act('back');await p.locator('dialog.qw-ink-dialog').waitFor({state:'detached'});await p.evaluate(()=>qwOpenInk({id:'pro'}));await svg.locator('pattern').waitFor({state:'attached'});
  await act('back');await p.locator('dialog.qw-ink-dialog').waitFor({state:'detached'});
  const student=await p.evaluate(async()=>{
   const row=await qwBankRepository.getTask('pro'),task={...row.task,source:{kind:'bank',id:row.id,createdAt:row.createdAt,number:row.bankNumber}};
   const work={...qwProject(),layout:'booklet',tasks:[task]};
   await qwOpenInk({work});return qwPrintDocumentHTML(work,false,{format:'booklet'});
  });
  assert.doesNotMatch(student,/ink-layer|ink-strokes|qiPaint/);
  await f.locator('#print').waitFor();await pub.locator('pattern[id^=qiPaint]').first().waitFor({state:'attached'});
  if(process.env.QO_PROOF){
   for(const [id,html] of [['teacher',await pub.locator('html').evaluate(el=>el.outerHTML)],['student',student]]){
    const tab=await ctx.newPage();await tab.setContent(html);await tab.pdf({path:path.join(process.env.QO_PROOF,id+'.pdf'),preferCSSPageSize:true,printBackground:true});await tab.close();
   }
  }
  assert.deepEqual(errors,[]);console.log('PASS Ink modes, drawing, fills, nodes, group, rotation, clipboard, history, persistence, backup and publications');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
