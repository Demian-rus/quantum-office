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
  const cropFrame=editor.locator('.ie-crop'),cropBeforeBlur=await cropFrame.boundingBox(),cropHandle=await editor.locator('.ie-crop [data-handle=se]').boundingBox();
  await page.mouse.move(cropHandle.x+cropHandle.width/2,cropHandle.y+cropHandle.height/2);await page.mouse.down();
  await page.mouse.move(cropHandle.x+cropHandle.width/2-72,cropHandle.y+cropHandle.height/2-48,{steps:4});
  assert.notDeepEqual(await cropFrame.boundingBox(),cropBeforeBlur,'crop changes during an active crop gesture');
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  assert.deepEqual(await cropFrame.boundingBox(),cropBeforeBlur,'window blur restores the crop that existed before the gesture');await page.mouse.up();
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
  const drawToolStroke=async(index)=>{
   const b=await surface.boundingBox(),x=.12+(index%4)*.18,y=.14+Math.floor(index/4)*.18;
   await page.mouse.move(b.x+b.width*x,b.y+b.height*y);await page.mouse.down();
   assert.equal(await editor.locator('.ie-selection').evaluate(node=>node.hidden),true,'drawing tools keep the selection frame hidden during a gesture');
   await page.mouse.move(b.x+b.width*(x+.045),b.y+b.height*(y+.035),{steps:4});await page.mouse.up();
   assert.equal(await editor.locator('.ie-selection').evaluate(node=>node.hidden),true,'drawing tools keep the selection frame hidden after a gesture');
  };
  for(let i=0;i<10;i++)await drawStroke(i);
  assert.equal(await editor.locator('.ie-layer').count(),10,'ten strokes create ten independent layers without reselecting');
  await page.screenshot({path:path.join(out,'illustration-ten-strokes.png')});
  for(let i=0;i<3;i++){await ie('undo').click();assert.equal(await editor.locator('.ie-layer').count(),9-i);}
  for(let i=0;i<2;i++){await ie('redo').click();assert.equal(await editor.locator('.ie-layer').count(),8+i);}
  await drawStroke(12);assert.equal(await editor.locator('.ie-layer').count(),10);
  assert.equal(await ie('redo').isDisabled(),true,'a new stroke discards later redo states');

  await page.locator('[data-layer-prop=color]').evaluate(input=>{input.value='#123456';input.dispatchEvent(new Event('change',{bubbles:true}));});
  await page.locator('[data-layer-prop=size]').fill('7');await page.locator('[data-layer-prop=size]').press('Tab');
  await drawStroke(13);assert.equal(await editor.locator('.ie-layer').count(),11);
  assert.equal(await page.locator('[data-layer-prop=color]').inputValue(),'#123456','the changed brush color remains active for the next stroke');
  assert.equal(await page.locator('[data-layer-prop=size]').inputValue(),'7','the changed brush size remains active for the next stroke');
  await ie('undo').click();assert.equal(await editor.locator('.ie-layer').count(),10);
  await ie('redo').click();assert.equal(await editor.locator('.ie-layer').count(),11);
  assert.equal(await tool('brush').getAttribute('aria-pressed'),'true','undo and redo leave the selected tool active');

  const b=await surface.boundingBox(),beforeCancel=await editor.locator('.ie-layer').count();
  await page.mouse.move(b.x+b.width*.82,b.y+b.height*.36);await page.mouse.down();await page.mouse.move(b.x+b.width*.86,b.y+b.height*.32,{steps:4});
  assert.equal(await editor.locator('.ie-layer').count(),beforeCancel+1);
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  assert.equal(await editor.locator('.ie-layer').count(),beforeCancel,'window blur cancels only the unfinished stroke');
  assert.equal(await tool('brush').getAttribute('aria-pressed'),'true');await page.mouse.up();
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

  for(const [index,key] of ['marker','line','arrow','both','rect','ellipse'].entries()){
   await tool(key).click();const count=await editor.locator('.ie-layer').count();
   await drawToolStroke(index*2);await drawToolStroke(index*2+1);
   assert.equal(await editor.locator('.ie-layer').count(),count+2,key+' creates two separate layers without reselecting the tool');
   assert.equal(await tool(key).getAttribute('aria-pressed'),'true',key+' remains active between gestures');
   await ie('undo').click();assert.equal(await editor.locator('.ie-layer').count(),count+1,key+' supports one-stroke undo');
   await ie('redo').click();assert.equal(await editor.locator('.ie-layer').count(),count+2,key+' supports one-stroke redo');
  }
  await page.screenshot({path:path.join(out,'illustration-repeated-tools.png')});

  for(let i=0;i<4;i++)await ie('zoom-in').click();
  const stage=editor.locator('.ie-stage'),beforePan=await stage.evaluate(node=>({left:node.scrollLeft,top:node.scrollTop}));
  await tool('hand').click();const zoomed=await surface.boundingBox();
  await page.mouse.move(zoomed.x+zoomed.width*.2,zoomed.y+zoomed.height*.2);await page.mouse.down();
  await page.mouse.move(zoomed.x+zoomed.width*.2-100,zoomed.y+zoomed.height*.2-80,{steps:6});await page.mouse.up();
  const afterPan=await stage.evaluate(node=>({left:node.scrollLeft,top:node.scrollTop}));
  assert.ok(afterPan.left>beforePan.left&&afterPan.top>beforePan.top,'hand tool pans the zoomed image in both directions');
  await tool('brush').click();
  const target={x:.37,y:.44},panned=await surface.boundingBox();
  await page.mouse.move(panned.x+panned.width*target.x,panned.y+panned.height*target.y);await page.mouse.down();
  await page.mouse.move(panned.x+panned.width*(target.x+.025),panned.y+panned.height*(target.y+.02),{steps:4});await page.mouse.up();
  assert.equal(await editor.locator('.ie-layer').count(),25,'zoomed and panned stroke remains one layer');
  await tool('select').click();assert.equal(await editor.locator('.ie-selection').evaluate(node=>node.hidden),false);
  await page.screenshot({path:path.join(out,'illustration-selected-stroke.png')});
  await ie('apply').click();await editor.waitFor({state:'detached'});await page.evaluate(()=>materialFlush());
  const saved=await page.evaluate(()=>structuredClone(materialSession.doc)),savedEntry=saved.blocks[0].items[0];
  assert.equal(savedEntry.illustration.layers.length,25);
  assert.equal(savedEntry.illustration.original,doc.blocks[0].items[0].data,'editing annotations preserves the original raster');
  const savedLayers=savedEntry.illustration.layers,brushLayers=savedLayers.filter(layer=>layer.tool==='brush'&&!layer.effect);
  assert.equal(brushLayers.length,13);assert.ok(brushLayers.slice(10).every(layer=>layer.color==='#123456'&&layer.size===7&&layer.points.length>2),'brush settings persist across repeated strokes');
  for(const [effect,count] of [['marker',2],['arrow',2],['both',2]])assert.equal(savedLayers.filter(layer=>layer.effect===effect).length,count);
  for(const [shape,count] of [['line',2],['rect',2],['ellipse',2]])assert.equal(savedLayers.filter(layer=>layer.tool===shape&&!layer.effect).length,count);
  const mapped=savedLayers.at(-1).points[0];assert.ok(Math.abs(mapped[0]-960*.37)<1&&Math.abs(mapped[1]-540*.44)<1,'zoom and pan keep brush coordinates in original image pixels');

  await figure.dblclick();await ie('size').filter({hasText:'px'}).waitFor();
  assert.equal(await editor.locator('.ie-layer').count(),25,'saved strokes reopen as editable layers');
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
  let lightPanelColor='';
  for(const [index,[width,height,theme]] of [[1366,768,'light'],[1920,1080,'dark'],[2560,1440,'light']].entries()){
   await imported.setViewportSize({width,height});
   await imported.evaluate(theme=>document.documentElement.setAttribute('data-qo-theme',theme),theme);
   await imported.locator('.ms-image-object figure').dblclick();await imported.locator('.ms-illustration [data-ie=size]').waitFor();
   const layout=await imported.locator('.ms-illustration').evaluate(dialog=>{
    const box=node=>{const r=node.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
    const tools=dialog.querySelector('.ie-tools'),stage=dialog.querySelector('.ie-stage'),properties=dialog.querySelector('.ie-properties');
    return {viewport:{width:innerWidth,height:innerHeight},dialog:box(dialog),tools:box(tools),stage:box(stage),properties:box(properties),toolsOverflow:tools.scrollWidth-tools.clientWidth,propertiesOverflow:properties.scrollWidth-properties.clientWidth,background:getComputedStyle(dialog).backgroundColor};
   });
   assert.ok(layout.dialog.left>=0&&layout.dialog.top>=0&&layout.dialog.right<=width&&layout.dialog.bottom<=height,'illustration dialog fits '+width+'×'+height);
   assert.ok(layout.tools.right<=layout.stage.left+1&&layout.stage.right<=layout.properties.left+1,'editor panels stay in their columns');
   assert.ok(layout.toolsOverflow<=1&&layout.propertiesOverflow<=1,'tool and layer panels do not overflow horizontally');
   if(theme==='light'){if(!lightPanelColor)lightPanelColor=layout.background;else assert.equal(layout.background,lightPanelColor);}
   else assert.notEqual(layout.background,lightPanelColor,'dark theme changes the editor surface');
   await imported.screenshot({path:path.join(out,'illustration-viewport-'+width+'-'+theme+'.png')});
   await imported.locator('.ms-illustration [data-ie=cancel]').click();await imported.locator('.ms-illustration').waitFor({state:'detached'});
  }
  assert.deepEqual(errors,[]);
  console.log('PASS grouped annotation tools, ten repeat pencil strokes, one-step undo/redo, cancellation, pointer capture, save/reopen and QMATERIAL roundtrip');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
