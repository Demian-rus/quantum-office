const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');

(async()=>{
 const browser=await chromium.launch();
 try{
  const out=process.env.QO_TEST_OUTPUT_DIR||path.join(os.tmpdir(),'qo-annotations');fs.mkdirSync(out,{recursive:true});
  const page=await browser.newPage({viewport:{width:1600,height:1000},offline:true,colorScheme:'light'});page.setDefaultTimeout(7500);
  const errors=[];page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('pageerror',error=>errors.push(error.message));
  const url=pathToFileURL(path.resolve('Quantum-Office.html')).href;
  await page.goto(url);await page.locator('.global-bar [data-target=studio]').click();await page.locator('[data-ms=list]').waitFor();
  const doc=await page.evaluate(()=>{
   const d=materialNew('script');d.title='Угол и сетка';d.blocks=[{...materialBlock(),title:'Геометрия',items:[
    {id:materialId(),kind:'diagram',model:qwValidateDiagram([]),caption:'Рабочая схема',width:58,align:'center'}
   ]}];d.blocks[0].items=Array.from({length:5},(_,i)=>({...d.blocks[0].items[0],id:materialId(),caption:String(i+1)}));return materialValidate(d);
  });
  await page.locator('#material-file').setInputFiles({name:'geometry.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
  const figure=page.locator('.ms-diagram-object figure');await figure.first().dblclick();
  const stage=page.locator('#qw-visual-stage svg');await stage.waitFor();
  const clickAt=async(x,y)=>{const p=await stage.evaluate((svg,pt)=>{const q=new DOMPoint(pt.x,pt.y).matrixTransform(svg.getScreenCTM());return {x:q.x,y:q.y};},{x,y});await page.mouse.click(p.x,p.y);};
  const toggle=async(selector,checked)=>{const input=page.locator(selector);if(await input.isChecked()!==checked)await input.click();};
  const tool=k=>page.locator('[data-tool="'+k+'"]').click();
  const field=async(sel,v)=>{const el=page.locator(sel);await el.fill(String(v));await el.press('Tab');};
  const label=v=>field('#qw-object-label',v);
  const xy=(x,y)=>stage.evaluate((s,[x,y])=>{const p=new DOMPoint(x,y).matrixTransform(s.getScreenCTM());return [p.x,p.y];},[x,y]);
  const drag=async(a,b)=>{await page.mouse.move(...a);await page.mouse.down();await page.mouse.move(...b,{steps:10});await page.mouse.up();};
  const line=async(k,x,y,u,v)=>{await tool(k);await drag(await xy(x,y),await xy(u,v));};
  const arc=async(a,b,c,l,r)=>{
   await tool('angleArc');await clickAt(...a);await clickAt(...b);
   await page.mouse.move(...await xy(...c));assert.ok(await stage.locator('[data-qw-angle-arc]').count());
   await clickAt(...c);await field('[data-angle-field=radius]',r);if(l)await label(l);
  };
  const linked=async(a,b)=>{await tool('rightAngleMark');await clickAt(...a);await clickAt(...b);await page.locator('[data-angle-mark-size]').waitFor();};
  const center=async el=>{const b=await el.boundingBox();return [b.x+b.width/2,b.y+b.height/2];};
  const names=['incline','forces','triangle','altitude','optics'];
  const save=async i=>{
   await page.screenshot({path:path.join(out,names[i]+'-editor.png')});
   await page.locator('[data-qw-action=visual-apply]').click();await page.evaluate(()=>materialFlush());
   for(const fmt of ['svg','png']){
    const pending=page.waitForEvent('download');
    await page.evaluate(([i,fmt])=>materialScienceExport(materialSession.doc.blocks[0].items[i],fmt),[i,fmt]);
    const file=path.join(out,names[i]+'.'+fmt);await (await pending).saveAs(file);
    if(fmt==='svg')assert.doesNotMatch(fs.readFileSync(file,'utf8'),/data-angle-warning|data-qw-editor-only|data-qw-vertex|qw-geometry-guide/);
   }
   if(i<4)await figure.nth(i+1).dblclick();
  };
  for(const [grid,snap] of [[true,true],[false,true],[false,false],[true,false]]){
   await toggle('#qw-show-grid-geometry',grid);await toggle('#qw-snap-geometry',snap);
   await tool('angleArc');await clickAt(300,240);await clickAt(100,240);await page.keyboard.press('Escape');
   assert.equal(await stage.locator('[data-qw-object]').count(),0);
   await tool('freeRight');await clickAt(160,160);await page.locator('#qw-visual-undo').click();
   assert.equal(await stage.locator('[data-qw-object]').count(),0);
  }
  await toggle('#qw-snap-geometry',true);
  await line('incline',80,60,420,260);
  await toggle('#qw-snap-geometry',false);
  await arc([420,260],[83,258],[420,60],'α',40);
  await page.locator('[data-angle-field=sector]').selectOption('reflex');
  await page.locator('[data-angle-field=sector]').selectOption('minor');
  await drag(await center(stage.locator('[data-angle-resize]')),await xy(138,244));
  assert.ok(Number(await page.locator('[data-angle-field=radius]').inputValue())>50);
  const caption=stage.locator('[data-qw-label]').first(),at=await center(caption);
  await drag(at,[at[0]+22,at[1]-3]);await save(0);
  await toggle('#qw-snap-geometry',true);
  await line('arrow',260,60,260,260);await tool('select');await label('mg');
  await line('arrow',260,60,164,132);
  await line('arrow',260,60,356,188);
  await line('dashed',160,140,260,260);await line('dashed',360,180,260,260);
  await arc([160,140],[260,60],[260,260],'β',35);
  await arc([260,260],[260,60],[360,180],'α',55);await save(1);
  await line('line',100,260,400,260);await line('line',400,260,400,60);await line('line',400,60,100,260);
  for(const [grid,snap] of [[true,true],[false,true],[false,false],[true,false]]){
   await toggle('#qw-show-grid-geometry',grid);await toggle('#qw-snap-geometry',snap);
   await linked([340,260],[400,180]);
   assert.equal(await stage.locator('[data-angle-warning]').count(),0);
   await page.locator('#qw-visual-undo').click();
   await tool('angleArc');await clickAt(340,260);await clickAt(402,258);await clickAt(400,180);
   assert.equal(await page.locator('[data-vertex-index="1"][data-vertex-field=x]').inputValue(),'400');
   await page.locator('#qw-visual-undo').click();
  }
  await toggle('#qw-snap-geometry',true);
  await tool('freeRight');await clickAt(400,260);await field('[data-angle-mark-size]',20);
  await field('#qw-block-rotation',180);
  await drag(await center(stage.locator('[data-angle-resize]')),await xy(375,235));
  await save(2);
  await line('line',80,260,440,260);await line('line',80,260,240,60);await line('line',240,60,440,260);
  await line('dashed',240,60,240,260);await linked([300,260],[240,180]);
  await field('[data-angle-mark-size]',22);
  await page.locator('#qw-visual-undo').click();await page.locator('#qw-visual-redo').click();
  const list=page.locator('.qw-objects-section');
  if(await list.getAttribute('open')===null)await list.locator('summary').click();
  await page.locator('[data-object-select="3"]').click();
  await field('#qw-block-rotation',15);
  await stage.locator('[data-angle-warning]').waitFor();
  await page.screenshot({path:path.join(out,'disabled-editor.png')});
  await page.locator('[data-qw-action=visual-apply]').click();
  assert.equal(await figure.nth(3).locator('[data-angle-warning]').count(),0);
  for(const fmt of ['svg','png']){
   const pending=page.waitForEvent('download');
   await page.evaluate(fmt=>materialScienceExport(materialSession.doc.blocks[0].items[3],fmt),fmt);
   await (await pending).saveAs(path.join(out,'disabled.'+fmt));
  }
  assert.doesNotMatch(fs.readFileSync(path.join(out,'disabled.svg'),'utf8'),/data-angle-warning|#b42318/);
  const clean=await page.evaluate(()=>{
   const d=materialSession.doc,item=d.blocks[0].items[3];
   return [materialStaticItem(item),qwGalleryInk(item),materialPrintHTML(d,false)];
  });
  for(const html of clean)assert.doesNotMatch(html,/data-angle-warning|#b42318.*>!</);
  await figure.nth(3).dblclick();await stage.locator('[data-angle-warning]').waitFor();
  if(await list.getAttribute('open')===null)await list.locator('summary').click();
  await page.locator('[data-object-select="3"]').click();await field('#qw-block-rotation',0);
  await page.locator('#qw-visual-delete').click();
  assert.equal(await stage.locator('[data-qw-object]').count(),3);
  await page.locator('#qw-visual-undo').click();
  assert.equal(await stage.locator('[data-qw-object]').count(),5);
  await page.locator('[data-qw-action=visual-apply]').click();await figure.nth(3).dblclick();
  await tool('select');await drag(await xy(40,20),await xy(480,300));
  await page.locator('#qw-visual-copy').click();
  assert.equal(await stage.locator('[data-qw-object]').count(),10);
  await drag(await xy(320,276),await xy(340,256));
  await page.locator('[data-qw-action=visual-apply]').click();
  const copies=await page.evaluate(()=>materialSession.doc.blocks[0].items[3].model);
  assert.deepEqual(copies[9].sideRefs.map(r=>r.id),[copies[5].id,copies[8].id]);
  assert.equal(copies[9].angleValid,true,JSON.stringify(copies.slice(5)));
  assert.notDeepEqual(copies[9].markerPoints,copies[4].markerPoints);
  await page.evaluate(()=>materialHistory('undo'));await figure.nth(3).dblclick();
  await save(3);
  await line('line',60,240,460,240);await line('dashed',260,240,260,40);
  await line('arrow',100,80,260,240);await line('arrow',260,240,420,80);
  await arc([100,80],[260,240],[260,40],'α_1',48);
  await arc([260,40],[260,240],[420,80],'α_2',68);
  assert.equal(await stage.locator('[data-qw-science-math]').count(),2);
  await arc([260,40],[260,240],[420,80],'',74);await save(4);
  const saved=await page.evaluate(()=>materialSession.doc);
  const models=saved.blocks[0].items.map(i=>i.model);
  assert.deepEqual(models[0][1].vertices[1],{x:80,y:260});
  assert.equal(models[0][1].labelPosition.mode,'manual');
  const square=models[2].at(-1);assert.equal(square.x2,400);assert.equal(square.y2,260);
  assert.equal(models[3].at(-1).angleValid,true);
  const arcs=models[4].slice(4);
  const coords=[{x:100,y:80},{x:260,y:240},{x:260,y:40},{x:420,y:80}];
  const paths=await figure.nth(4).locator('[data-qw-angle-arc]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('d')));
  assert.equal(paths.length,3);
  for(const [i,arc] of arcs.entries()){
   assert.deepEqual(arc.vertices,i?[coords[2],coords[1],coords[3]]:coords.slice(0,3));
   const [x,y,r,ry,rotation,large,sweep,u,v]=paths[i].match(/-?[0-9.]+/g).map(Number);
   assert.deepEqual([r,ry,rotation,large,sweep,arc.reflex],[arc.radius,arc.radius,0,0,1,false]);
   for(const [px,py,angle] of [[x,y,i?-90:-135],[u,v,i?-45:-90]]){
    assert.ok(Math.abs(Math.atan2(py-240,px-260)*180/Math.PI-angle)<.002);
    assert.ok(Math.abs(Math.hypot(px-260,py-240)-r)<.002);
   }
   assert.ok(fs.readFileSync(path.join(out,'optics.svg'),'utf8').includes(paths[i]));
  }
  await page.reload();await figure.first().waitFor();
  assert.deepEqual(await page.evaluate(()=>materialSession.doc),saved);
  const html=await page.evaluate(()=>materialPrintHTML(materialSession.doc,false));
  assert.doesNotMatch(html,/data-angle-warning|data-angle-resize/);
  const print=await browser.newPage({offline:true});await print.setContent(html);
  await print.pdf({path:path.join(out,'figures.pdf'),format:'A4',printBackground:true});
  await figure.nth(2).dblclick();
  await line('regularPolygon',100,20,260,180);await tool('select');
  const sides=page.locator('[data-polygon-sides]');
  await sides.selectOption('4');
  await linked([140,140],[140,60]);
  await page.locator('#qw-visual-undo').click();await page.locator('#qw-visual-redo').click();
  if(await list.getAttribute('open')===null)await list.locator('summary').click();
  await page.locator('[data-object-select="4"]').click();await sides.selectOption('3');
  assert.match(await page.locator('#qw-visual-state').innerText(),/удалите связанный маркер/);
  assert.equal(await sides.inputValue(),'4');
  await page.locator('[data-qw-action=visual-apply]').click();await page.evaluate(()=>materialFlush());
  await page.reload();await figure.nth(2).dblclick();
  assert.equal(await stage.locator('[data-qw-object="5"] path').count(),1);
  assert.deepEqual(errors,[]);console.log('PASS',out);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
