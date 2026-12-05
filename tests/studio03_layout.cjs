const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch();
 try{
  const out=process.env.QO_TEST_OUTPUT_DIR||path.join(os.tmpdir(),'quantum-office-studio03-layout');fs.mkdirSync(out,{recursive:true});
  const url=pathToFileURL(path.resolve('Quantum-Office.html')).href;
  const p=await browser.newPage({viewport:{width:1600,height:1000},offline:true,colorScheme:'light'});p.setDefaultTimeout(7500);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);await p.locator('.global-bar [data-target=studio]').click();await p.locator('[data-ms=list]').waitFor();
  const doc=await p.evaluate(()=>{
   const doc=materialNew('lecture');doc.title='Синусы и косинусы в физике';doc.blocks[0].title='Разложение силы на наклонной плоскости';
   const canvas=document.createElement('canvas');canvas.width=360;canvas.height=200;const ctx=canvas.getContext('2d');
   ctx.fillStyle='#e7f2eb';ctx.fillRect(0,0,360,200);ctx.strokeStyle='#21664c';ctx.lineWidth=7;ctx.beginPath();ctx.arc(180,100,64,0,Math.PI*1.6);ctx.stroke();
   const graph={...qwGraphDefault(),xmax:4,ymax:4,points:[{x:0,y:4,label:''},{x:4,y:0,label:''}]};
   doc.blocks[0].items=[
    {id:materialId(),kind:'graph',model:qwValidateGraph(graph),width:58,align:'center',caption:'График скорости'},
    {id:materialId(),kind:'image',data:canvas.toDataURL(),width:58,align:'center',caption:'Растровая модель'},
    {id:materialId(),kind:'diagram',model:qwValidateDiagram(qwPhysicsPreset('incline')),width:58,align:'center',caption:'Схема наклонной плоскости'},
    {id:materialId(),kind:'diagram',model:qwValidateDiagram([
     {kind:'arrow',x:260,y:100,x2:260,y2:250,label:'mg'},
     {kind:'arrow',x:260,y:100,x2:150,y2:220,label:'mg sin α'},
     {kind:'arrow',x:260,y:100,x2:330,y2:220,label:'mg cos α'}
    ]),width:58,align:'center',caption:'Разложение силы тяжести на составляющие'}
   ];
   doc.blocks.push({...materialBlock(),title:'Синус и косинус угла наклона',items:[{...materialText(),source:'Проекции силы тяжести определяются через sin α и cos α. Отдельная схема помогает сравнить направление силы и её составляющих.'}]});
   return materialValidate(doc);
  });
  assert.equal(doc.title,'Синусы и косинусы в физике');assert.equal(doc.blocks.length,2,'acceptance lecture contains multiple sections');
  const ids=doc.blocks[0].items.map(item=>item.id);
  await p.locator('#material-file').setInputFiles({name:'layout.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
  const join=async(id,label)=>{await p.locator('[data-ms-object="'+id+'"] .ms-object-menu summary').click();await p.getByRole('button',{name:label,exact:true}).click();};
  await join(ids[1],'Ряд с предыдущей иллюстрацией');
  await join(ids[3],'Ряд с предыдущей иллюстрацией');
  await join(ids[1],'Ряд со следующей иллюстрацией');
  const row=p.locator('.ms-illustration-group[data-layout=row]');await row.waitFor();
  assert.equal(await row.locator('.ms-object').count(),4);
  const widths=await row.locator('.ms-object').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().width));
  assert.ok(widths.every(width=>Math.abs(width-widths[0])<2),'row columns should be evenly distributed');
  const rowPrint=await p.evaluate(()=>materialStaticItems(materialSession.doc.blocks[0].items,true,false));
  assert.match(rowPrint,/ms-static-illustration-row/);for(const item of doc.blocks[0].items)assert.ok(rowPrint.includes(item.caption));
  await p.screenshot({path:path.join(out,'illustrations-row.png')});

  await join(ids[0],'Показать карусель');
  const carousel=p.locator('.ms-illustration-group[data-layout=carousel]');await carousel.waitFor();
  const indicator=carousel.locator('.ms-carousel-controls span');assert.equal(await indicator.innerText(),'1 / 4');
  assert.equal(await carousel.locator('.ms-object:visible').count(),1);
  await carousel.locator('[aria-label="Следующая иллюстрация"]').click();assert.equal(await indicator.innerText(),'2 / 4');
  assert.equal(await carousel.locator('.ms-object:visible').getAttribute('data-ms-object'),ids[1]);
  await p.screenshot({path:path.join(out,'illustration-carousel.png')});
  await carousel.locator('[aria-label="Следующая иллюстрация"]').click();assert.equal(await indicator.innerText(),'3 / 4');
  await carousel.locator('[aria-label="Предыдущая иллюстрация"]').click();assert.equal(await indicator.innerText(),'2 / 4');
  await carousel.locator('.ms-object:visible figure').click();
  const caption='Растровая модель с обновлённой подписью';
  await p.locator('[data-img=caption]').fill(caption);await p.locator('[data-img=caption]').press('Tab');
  assert.equal(await carousel.locator('.ms-object:visible figcaption').innerText(),caption);
  await carousel.locator('[aria-label="Предыдущая иллюстрация"]').click();
  await carousel.locator('.ms-object:visible figure').click();
  await p.locator('[data-science=width]').fill('72');await p.locator('[data-science=width]').press('Tab');
  assert.equal(await p.evaluate(id=>materialObjectLocation(id).item.width,ids[0]),72);
  assert.equal(await p.evaluate(id=>materialObjectLocation(id).item.width,ids[1]),58,'editing one group member must leave other widths intact');
  await join(ids[0],'Показать рядом');
  await row.waitFor();assert.equal(await row.locator('.ms-object').count(),4);
  await p.screenshot({path:path.join(out,'illustrations-row-edited.png')});
  await p.locator('[data-ms=read]').click();await p.locator('.ms-static-illustration-row').waitFor();
  const reading=await p.locator('.ms-reading-page').innerText();assert.ok(reading.includes(caption));assert.ok(reading.includes('Схема наклонной плоскости'));assert.ok(reading.includes('sin α')&&reading.includes('cos α'));
  await p.locator('[data-ms=back]').click();await row.waitFor();

  await p.locator('[data-ms-object="'+ids[2]+'"] .ms-object-menu summary').click();
  await p.locator('[data-ms-object="'+ids[2]+'"] [data-ms-layout-action=ungroup]').click();
  assert.equal(await p.locator('.ms-illustration-group[data-layout=row] .ms-object').count(),3);
  await p.locator('[data-ms=undo]').click();assert.equal(await row.locator('.ms-object').count(),4,'undo should restore the complete group');

  await p.locator('[data-ms-object="'+ids[0]+'"] .ms-object-menu summary').click();await p.locator('[data-ms-object="'+ids[0]+'"] [data-ms-object-action=copy]').click();
  const copyId=await p.evaluate(()=>materialSession.active);assert.equal(await row.locator('.ms-object').count(),4);
  p.on('dialog',dialog=>dialog.dismiss());
  await p.locator('[data-ms-object="'+copyId+'"] .ms-object-menu summary').click();await p.locator('[data-ms-object="'+copyId+'"] [data-ms-object-action=remove]').click();
  assert.ok(await p.locator('[data-ms-object="'+copyId+'"]').count(),'cancelling removal must retain the duplicate');
  assert.equal(await row.locator('.ms-object').count(),4);
  await p.locator('[data-ms-object="'+ids[0]+'"] .ms-object-menu summary').click();await p.locator('[data-ms-object="'+ids[0]+'"] [data-ms-object-action=down]').click();
  const order=await p.evaluate(()=>materialSession.doc.blocks[0].items.map(item=>item.id));assert.equal(order[0],copyId);assert.deepEqual(order.slice(1,5),ids);
  await join(ids[0],'Показать карусель');await carousel.waitFor();
  const print=await p.evaluate(()=>materialPrintHTML(materialSession.doc,false));
  const savedCaptions=await p.evaluate(()=>materialSession.doc.blocks[0].items.map(item=>item.caption));
  for(const caption of savedCaptions)assert.ok(print.includes(caption),'print must contain every carousel item and duplicate');
  assert.equal((print.match(/<figure/g)||[]).length,5,'print must emit every carousel frame and standalone duplicate');
  await p.evaluate(()=>materialFlush());
  const saved=await p.evaluate(id=>materialStore('get',{id}).then(record=>record.doc),doc.id);
  assert.equal(saved.blocks[0].items[1].layoutGroup.mode,'carousel');
  assert.deepEqual(saved.blocks[0].items.slice(1,5).map(item=>item.layoutGroup.id),Array(4).fill(saved.blocks[0].items[1].layoutGroup.id));
  assert.equal(saved.blocks[0].items[0].layoutGroup,undefined,'duplicated illustration must remain an independent vertical object');
  assert.equal(saved.blocks[0].items.find(item=>item.id===ids[1]).caption,caption);assert.equal(saved.blocks[0].items.find(item=>item.id===ids[0]).width,72);
  const [download]=await Promise.all([p.waitForEvent('download'),p.locator('[data-ms=export]').click()]);
  const qmaterial=path.join(out,'comparison.qmaterial');await download.saveAs(qmaterial);
  const exported=JSON.parse(fs.readFileSync(qmaterial,'utf8'));assert.equal(exported.blocks[0].items.length,5);assert.equal(exported.blocks[0].items[1].layoutGroup.mode,'carousel');
  const archive=await p.evaluate(()=>materialMakeArchive());const archivePath=path.join(out,'studio.qmcatalog');fs.writeFileSync(archivePath,archive);

  await p.locator('[data-ms=to-catalog]').click();await p.locator('[data-ms=list]').waitFor();
  await p.locator('[data-material-id="'+doc.id+'"]').click();await carousel.waitFor();
  await p.reload();await carousel.waitFor();
  assert.equal(await carousel.locator('.ms-object').count(),4);assert.equal(await carousel.locator('.ms-carousel-controls span').innerText(),'1 / 4');
  const imported=await browser.newPage({viewport:{width:1600,height:1000},offline:true,colorScheme:'light'});imported.on('dialog',dialog=>dialog.accept());
  await imported.goto(url);await imported.locator('.global-bar [data-target=studio]').click();await imported.locator('[data-ms=list]').waitFor();
  await imported.locator('#material-file').setInputFiles(qmaterial);await imported.locator('.ms-illustration-group[data-layout=carousel]').waitFor();
  assert.equal(await imported.evaluate(()=>materialSession.doc.blocks[0].items.length),5);
  assert.equal(await imported.evaluate(id=>materialSession.doc.blocks[0].items.find(item=>item.id===id).caption,ids[1]),caption);
  const archivePage=await browser.newPage({viewport:{width:1600,height:1000},offline:true,colorScheme:'light'});archivePage.on('dialog',dialog=>dialog.accept());
  archivePage.on('pageerror',e=>errors.push(e.message));await archivePage.goto(url);await archivePage.locator('.global-bar [data-target=studio]').click();await archivePage.locator('[data-ms=list]').waitFor();
  await archivePage.locator('[data-ms=archive-file]').setInputFiles(archivePath);await archivePage.waitForFunction(()=>materialSession.rows.length===1&&!materialSession.busy);
  const archived=await archivePage.evaluate(id=>materialStore('get',{id}).then(record=>record.doc),doc.id);
  assert.equal(archived.blocks[0].items[1].layoutGroup.mode,'carousel');assert.equal(archived.blocks[0].items.length,5);
  assert.deepEqual(errors,[]);
  console.log('PASS row/carousel groups, repeated switching, independent edits, cancel, print, QMATERIAL, archive and reopen');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
