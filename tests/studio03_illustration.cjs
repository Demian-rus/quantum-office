const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');

(async()=>{
 const browser=await chromium.launch();
 try{
  const out=process.env.QO_TEST_OUTPUT_DIR||path.join(os.tmpdir(),'quantum-office-studio03-illustration');fs.mkdirSync(out,{recursive:true});
  const page=await browser.newPage({viewport:{width:1600,height:1000},offline:true,colorScheme:'light'});page.setDefaultTimeout(7500);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  const url=pathToFileURL(path.resolve('Quantum-Office.html')).href;
  await page.goto(url);await page.locator('.global-bar [data-target=studio]').click();await page.locator('[data-ms=list]').waitFor();
  const doc=await page.evaluate(()=>{
   const d=materialNew('script');d.title='Разметка опыта';
   const canvas=document.createElement('canvas');canvas.width=960;canvas.height=540;const ctx=canvas.getContext('2d');
   ctx.fillStyle='#f0f3f5';ctx.fillRect(0,0,960,540);ctx.fillStyle='#24384b';ctx.font='bold 34px Arial';ctx.fillText('Измерение периода',72,112);
   ctx.fillStyle='#22714f';ctx.fillRect(72,170,5,280);ctx.fillStyle='#334155';ctx.font='24px Arial';ctx.fillText('T = t / N',105,225);
   d.blocks[0].title='Период колебания';d.blocks[0].items=[{id:materialId(),kind:'image',data:canvas.toDataURL('image/png'),align:'center',width:80,caption:'Фрагмент лабораторной работы'}];
   return materialValidate(d);
  });
  await page.locator('#material-file').setInputFiles({name:'illustration.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
  const figure=page.locator('.ms-image-object figure');await figure.waitFor();await figure.dblclick();
  const editor=page.locator('.ms-illustration'),tool=k=>editor.locator('[data-tool="'+k+'"]'),ie=k=>editor.locator('[data-ie="'+k+'"]'),surface=editor.locator('.ie-surface');
  await ie('size').filter({hasText:'960'}).waitFor();
  assert.deepEqual(await editor.locator('.ie-tool-group>summary').allTextContents(),['Навигация','Рисование','Фигуры','Подписи','Обработка']);
  assert.equal(await tool('select').getAttribute('aria-pressed'),'true','selection is active on first open');
  await tool('brush').click();
  const drawStroke=async(index)=>{
   const b=await surface.boundingBox(),x=.11+(index%8)*.075,y=.36+Math.floor(index/8)*.2;
   await page.mouse.move(b.x+b.width*x,b.y+b.height*y);
   await page.mouse.down();
   assert.equal(await editor.locator('.ie-selection').evaluate(node=>node.hidden),true,'no selection frame appears during a stroke');
   await page.mouse.move(b.x+b.width*(x+.035),b.y+b.height*(y-.055),{steps:5});
   await page.mouse.up();
   assert.equal(await editor.locator('.ie-selection').evaluate(node=>node.hidden),true,'drawing mode keeps the canvas clear after each stroke');
   assert.equal(await tool('brush').getAttribute('aria-pressed'),'true','the pencil stays active for the next stroke');
  };
  for(let i=0;i<10;i++)await drawStroke(i);
  assert.equal(await editor.locator('.ie-layer').count(),10,'ten strokes create ten independent layers without reselecting');
  await page.screenshot({path:path.join(out,'illustration-ten-strokes.png')});
  for(let i=0;i<3;i++){await ie('undo').click();assert.equal(await editor.locator('.ie-layer').count(),9-i);}
  for(let i=0;i<2;i++){await ie('redo').click();assert.equal(await editor.locator('.ie-layer').count(),8+i);}
  await drawStroke(12);assert.equal(await editor.locator('.ie-layer').count(),10);
  assert.equal(await ie('redo').isDisabled(),true,'a new stroke discards later redo states');

  const b=await surface.boundingBox(),beforeCancel=await editor.locator('.ie-layer').count();
  await page.mouse.move(b.x+b.width*.82,b.y+b.height*.36);await page.mouse.down();await page.mouse.move(b.x+b.width*.86,b.y+b.height*.32,{steps:4});
  assert.equal(await editor.locator('.ie-layer').count(),beforeCancel+1);
  await surface.dispatchEvent('pointercancel',{pointerId:1,button:0,buttons:0});
  assert.equal(await editor.locator('.ie-layer').count(),beforeCancel,'pointer cancellation removes only the unfinished stroke');
  assert.equal(await tool('brush').getAttribute('aria-pressed'),'true');

  await page.mouse.move(b.x+b.width*.82,b.y+b.height*.54);await page.mouse.down();await page.mouse.move(b.x+b.width*.87,b.y+b.height*.49,{steps:4});
  await editor.evaluate(dialog=>dialog.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})));
  assert.equal(await editor.locator('.ie-layer').count(),beforeCancel,'Escape cancels the in-progress stroke');
  assert.equal(await tool('brush').getAttribute('aria-pressed'),'true');

  // Pointer capture delivers completion even when the pointer leaves the image.
  await page.mouse.move(b.x+b.width*.96,b.y+b.height*.96);await page.mouse.down();await page.mouse.move(b.x+b.width+2,b.y+b.height+2,{steps:6});await page.mouse.up();
  assert.equal(await editor.locator('.ie-layer').count(),beforeCancel+1);
  assert.equal(await tool('brush').getAttribute('aria-pressed'),'true');
  await tool('select').click();assert.equal(await editor.locator('.ie-selection').evaluate(node=>node.hidden),false);
  await page.screenshot({path:path.join(out,'illustration-selected-stroke.png')});
  await ie('apply').click();await editor.waitFor({state:'detached'});await page.evaluate(()=>materialFlush());
  const saved=await page.evaluate(()=>structuredClone(materialSession.doc)),savedEntry=saved.blocks[0].items[0];
  assert.equal(savedEntry.illustration.layers.length,11);
  assert.ok(savedEntry.illustration.layers.every(layer=>layer.tool==='brush'&&layer.points.length>2));

  await figure.dblclick();await ie('size').filter({hasText:'px'}).waitFor();
  assert.equal(await editor.locator('.ie-layer').count(),11,'saved strokes reopen as editable layers');
  await editor.locator('.ie-export summary').click();
  const [projectFile]=await Promise.all([page.waitForEvent('download'),editor.locator('[data-save=project]').click()]);
  const projectPath=path.join(out,'illustration-edited.qmaterial');await projectFile.saveAs(projectPath);
  const project=JSON.parse(fs.readFileSync(projectPath,'utf8'));
  const withoutLayerIds=layers=>layers.map(({id,...layer})=>layer);
  assert.deepEqual(withoutLayerIds(project.blocks[0].items[0].illustration.layers),withoutLayerIds(savedEntry.illustration.layers),'QMATERIAL retains every brush point and layer');

  await tool('select').click();await editor.locator('[data-layer-id]').first().click();await editor.locator('[data-layer-action=delete]').click();
  page.once('dialog',dialog=>dialog.accept());await ie('cancel').click();await editor.waitFor({state:'detached'});
  assert.deepEqual(await page.evaluate(()=>structuredClone(materialSession.doc)),saved,'cancelling the reopened edit leaves the saved material unchanged');
  await page.reload();await page.locator('.ms-image-object figure').waitFor();
  const reopened=await page.evaluate(()=>structuredClone(materialSession.doc));assert.deepEqual(reopened,saved,'saving and reopening the offline Studio document keeps all strokes');

  const imported=await browser.newPage({viewport:{width:1280,height:800},offline:true});imported.on('pageerror',error=>errors.push(error.message));await imported.goto(url);
  await imported.locator('.global-bar [data-target=studio]').click();await imported.locator('[data-ms=list]').waitFor();
  await imported.locator('#material-file').setInputFiles(projectPath);await imported.waitForFunction(()=>materialSession.doc&&!materialSession.busy);
  const importedLayers=await imported.evaluate(()=>materialSession.doc.blocks[0].items[0].illustration.layers);
  assert.deepEqual(withoutLayerIds(importedLayers),withoutLayerIds(savedEntry.illustration.layers),'edited layers survive QMATERIAL export and re-import');
  const rejectsCorruption=await imported.evaluate(()=>{
   const bad=structuredClone(materialSession.doc);bad.blocks[0].items[0].illustration.layers[0].points[0][0]=1000000000;
   try{materialValidate(bad);return false;}catch{return true;}
  });assert.equal(rejectsCorruption,true,'corrupted layer coordinates are rejected during import validation');
  assert.deepEqual(errors,[]);
  console.log('PASS grouped annotation tools, ten repeat pencil strokes, one-step undo/redo, cancellation, pointer capture, save/reopen and QMATERIAL roundtrip');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
