const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const out=path.resolve('evidence/product-ux-02');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch(),p=await browser.newPage({offline:true,colorScheme:'light',viewport:{width:1480,height:970}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());p.setDefaultTimeout(6500);
 const l=s=>p.locator(s),click=s=>l(s).click(),ms=k=>l('[data-ms="'+k+'"]'),key=k=>p.keyboard.press(k);
 const action=k=>click('[data-qw-action="'+k+'"]:visible'),route=k=>click('.global-bar [data-target='+k+']');
 const insert=async k=>{await ms('insert-kind').selectOption(k);await ms('insert').click();};
 const shot=name=>p.screenshot({path:path.join(out,name+'.png')});
 try{
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  const bytes=await p.evaluate(async()=>{
   qoThemePreference='light';qoApplyAppearance();
   const r=await qwBankOpen();
   for(const id of ['bank','work']){
    const task=qwTask('diagram');task.prompt='Условие '+id;
    task.diagram=[{kind:'rect',x:70,y:50,x2:240,y2:180,label:'Тело'}];
    await r.createTask({id,subject:'physics',task});
   }
   const canvas=document.createElement('canvas');canvas.width=320;canvas.height=180;
   const g=canvas.getContext('2d');g.fillStyle='#347995';g.fillRect(35,15,190,120);
   return canvas.toDataURL().split(',')[1];
  });
  const file={name:'figure.png',mimeType:'image/png',buffer:Buffer.from(bytes,'base64')};
  const script=process.env.QO_UX_SCRIPT==='1';
  for(const mode of script?['studio']:['bank','work','studio']){
   const studio=mode==='studio';
   if(studio){
    await route('studio');await ms('new').click();await ms('newtype').selectOption(script?'script':'lecture');await ms('create').click();
    await ms('title').fill(script?'Сценарий опыта с тележкой':'Графики движения');await insert('section');
   }else{
    await route('bank');await click('[data-bank-view='+mode+']');await click('[data-bank-'+(mode==='bank'?'edit':'add')+'='+mode+']');
   }
   const text=studio?l('[data-ms-text]').last():l('[data-bank-live=prompt]');
   await text.fill('Рассмотрим движение. ');await text.press('End');
   if(studio)await insert('formula');
   else{
    const menu=l('[data-bank-format-select=formula]');
    if(!await menu.isVisible())await p.getByRole('button',{name:/Ещё/}).first().click();
    await menu.selectOption('math');
   }
   await l('[data-eq-build] input').first().fill('v');await key('Control+s');
   await text.locator('math').first().waitFor();await p.keyboard.insertText(' По оси времени.');
   assert.match(await text.innerText(),/По оси времени/);
   if(studio)await insert('graph');else await click('[data-bank-visual=graph]');
   if(!await l('#qw-graph-preset').isVisible())await click('[data-visual-panel=tools]');
   await l('#qw-graph-preset').selectOption('v');await key('Control+s');
   await l('.qw-visual-dialog').waitFor({state:'detached'});
   const chooser=p.waitForEvent('filechooser');
   if(studio)await insert('image');else await click('[data-bank-visual=image]');
   await (await chooser).setFiles(file);
   if(studio){await click('.ms-image-object figure');await click('.ms-image-settings [data-img=edit]');}
   else{await l('[data-edit-figure]:visible').filter({has:l('img')}).click();await click('[data-ill-action=edit]');}
   await l('[data-ie=size]').filter({hasText:'px'}).waitFor();
   await l('[data-ie=ratio]').selectOption('1');await key('Control+s');
   await l('.ms-illustration').waitFor({state:'detached'});
   if(studio){await text.click();await insert('geometry');await action('visual-apply');await l('figure.ms-scientific').last().click({position:{x:25,y:25}});await click('[data-science=edit]');}
   else{await click('[data-bank-live-figure] [data-edit-figure]');await click('[data-ill-action=edit]');}
   await l('#qw-canvas-frame').selectOption('ink');await action('visual-apply');
   await text.locator('p').last().click();await key('End');await p.keyboard.insertText(' Конец разбора.');
   await shot('nested-'+(script?'script':mode));
   if(mode==='bank'){await action('bank-edit-save');await l('#qw-bank-search').waitFor();}
   if(studio){
    await p.evaluate(()=>materialFlush());await ms('to-catalog').click();
    await l('[data-material-id]').first().click();await ms('export').waitFor();
    const download=p.waitForEvent('download');await ms('export').click();
    const filename=path.join(out,script?'script.qmaterial':'lesson.qmaterial');await (await download).saveAs(filename);
    const doc=JSON.parse(fs.readFileSync(filename,'utf8')),items=doc.blocks.flatMap(b=>b.items);
    assert.equal(doc.type,script?'script':'lecture');
    assert.ok(doc.blocks.length>=2);assert.ok(items.find(i=>i.kind==='image').illustration);
    assert.ok(items.some(i=>i.kind==='graph'));assert.equal(items.find(i=>i.kind==='diagram').model[0].canvasFrame,'ink');
    assert.match(items.map(i=>i.source).join(' '),/движение[\s\S]*v[\s\S]*оси времени[\s\S]*Конец разбора/);
   }else{
    const task=await p.evaluate(async mode=>mode==='bank'?(await (await qwBankOpen()).getTask('bank')).task:JSON.parse(localStorage.getItem(QW_KEY)).tasks[0],mode);
    assert.match(task.prompt,/движение[\s\S]*v[\s\S]*оси времени[\s\S]*Конец разбора/);
    assert.equal(task.diagram[0].canvasFrame,'ink');assert.ok(task.illustrations.some(i=>i.kind==='graph'));
    assert.ok(task.illustrations.find(i=>i.kind==='image').illustration);
   }
   console.log('PASS nested',mode);
  }
  assert.deepEqual(errors,[]);
 }catch(e){console.error(errors);await shot('nested-failure');throw e;}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
