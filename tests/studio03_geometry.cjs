const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');

(async()=>{
 const browser=await chromium.launch();
 try{
  const out=process.env.QO_TEST_OUTPUT_DIR||path.join(os.tmpdir(),'quantum-office-studio03-geometry');fs.mkdirSync(out,{recursive:true});
  const page=await browser.newPage({viewport:{width:1600,height:1000},offline:true,colorScheme:'light'});page.setDefaultTimeout(7500);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  const url=pathToFileURL(path.resolve('Quantum-Office.html')).href;
  await page.goto(url);await page.locator('.global-bar [data-target=studio]').click();await page.locator('[data-ms=list]').waitFor();
  const doc=await page.evaluate(()=>{
   const d=materialNew('script');d.title='Угол и сетка';d.blocks=[{...materialBlock(),title:'Геометрия',items:[
    {id:materialId(),kind:'diagram',model:qwValidateDiagram([]),caption:'Рабочая схема',width:58,align:'center'}
   ]}];return materialValidate(d);
  });
  await page.locator('#material-file').setInputFiles({name:'geometry.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
  const figure=page.locator('.ms-diagram-object figure');await figure.waitFor();await figure.dblclick();
  const stage=page.locator('#qw-visual-stage svg');await stage.waitFor();
  const clickAt=async(x,y)=>{const p=await stage.evaluate((svg,pt)=>{const q=new DOMPoint(pt.x,pt.y).matrixTransform(svg.getScreenCTM());return {x:q.x,y:q.y};},{x,y});await page.mouse.click(p.x,p.y);};
  const toggle=async(selector,checked)=>{const input=page.locator(selector);if(await input.isChecked()!==checked)await input.click();};
  const properties=page.locator('#qw-visual-properties');
  const objectList=properties.locator('.qw-objects-section');
  assert.equal(await objectList.getAttribute('open'),null,'object list starts collapsed and leaves inspector room for properties');
  assert.match(await objectList.locator('summary').innerText(),/Объекты \(0\)/);

  await page.locator('[data-tool=angle]').click();
  await clickAt(100,160);await clickAt(200,160);
  await stage.locator('[data-qw-angle-arc=true]').waitFor();
  await page.screenshot({path:path.join(out,'diagram-angle-preview.png')});
  await clickAt(200,60);
  await properties.locator('[data-vertex-index="2"][data-vertex-field=x]').waitFor();
  assert.match(await objectList.locator('summary').innerText(),/Объекты \(1\)/);
  await objectList.locator('summary').click();
  const selectedAngle=properties.locator('[data-object-select="0"]');
  assert.equal(await selectedAngle.getAttribute('aria-pressed'),'true','the object list follows the selection made on canvas');

  const arc=stage.locator('[data-qw-object="0"] [data-qw-angle-arc=true]');
  const originalArc=await arc.getAttribute('d');
  for(const [grid,snap] of [[true,true],[true,false],[false,true],[false,false]]){
   await toggle('#qw-show-grid-geometry',grid);await toggle('#qw-snap-geometry',snap);
   assert.equal(await stage.locator('#qw-geometry-guide').count(),grid?1:0,'grid visibility is independent from snapping');
   assert.equal(await arc.getAttribute('d'),originalArc,'grid preference changes do not move existing geometry');
  }
  await toggle('#qw-show-grid-geometry',true);await toggle('#qw-snap-geometry',false);
  await page.locator('#qw-grid-step-geometry').selectOption('40');
  assert.equal(await page.locator('#qw-grid-step-geometry').inputValue(),'40');
  await page.screenshot({path:path.join(out,'diagram-grid-settings.png')});

  await page.locator('[data-tool=point]').click();await clickAt(137,97);
  const rawPoint=await stage.locator('[data-qw-object="1"] circle').first().evaluate(node=>({x:Number(node.getAttribute('cx')),y:Number(node.getAttribute('cy'))}));
  assert.ok(Math.abs(rawPoint.x-137)<.02&&Math.abs(rawPoint.y-97)<.02,'turning snapping off preserves an unsnapped point');
  await page.locator('[data-tool=rightAngleMark]').click();await clickAt(200,160);
  await stage.locator('[data-qw-object="2"] path').waitFor();
  assert.equal(await stage.locator('[data-qw-object="2"] [data-angle-warning]').count(),0);
  assert.match(await objectList.locator('summary').innerText(),/Объекты \(3\)/);
  await page.screenshot({path:path.join(out,'diagram-linked-right-angle.png')});
  await properties.locator('[data-angle-mark-size]').fill('20');await properties.locator('[data-angle-mark-size]').press('Tab');
  assert.match(await properties.innerText(),/связан с углом 90°/);
  await properties.locator('[data-object-select="0"]').click();
  await properties.locator('[data-style=stroke]').evaluate(input=>{input.value='#2563eb';input.dispatchEvent(new Event('change',{bubbles:true}));});
  assert.equal(await stage.locator('[data-qw-object="0"] [data-qw-angle-arc=true]').getAttribute('stroke'),'#2563eb','angle outline style is editable');
  await objectList.locator('summary').click();
  assert.equal(await properties.locator('[data-object-select="0"]').getAttribute('aria-pressed'),'true','collapsing the list does not clear selection');
  await objectList.locator('summary').click();
  await page.locator('[data-qw-action=visual-apply]').click();
  await page.locator('.ms-diagram-object figure').waitFor();

  // A second editing session reads its independent grid preferences from local storage.
  await page.locator('.ms-diagram-object figure').dblclick();await stage.waitFor();
  assert.equal(await page.locator('#qw-show-grid-geometry').isChecked(),true);
  assert.equal(await page.locator('#qw-snap-geometry').isChecked(),false);
  assert.equal(await page.locator('#qw-grid-step-geometry').inputValue(),'40');
  const reopenedList=properties.locator('.qw-objects-section');
  if(await reopenedList.getAttribute('open')===null)await reopenedList.locator('summary').click();
  await properties.locator('[data-object-select="0"]').click();
  await properties.locator('[data-vertex-index="2"][data-vertex-field=x]').fill('240');
  await properties.locator('[data-vertex-index="2"][data-vertex-field=x]').press('Tab');
  assert.equal(await stage.locator('[data-qw-object="2"] [data-angle-warning]').count(),1,'a changed angle disables and warns on its linked marker');
  await page.screenshot({path:path.join(out,'diagram-invalid-right-angle.png')});
  await page.locator('[data-tool=rightAngleMark]').click();await clickAt(200,160);
  assert.match(await page.locator('#qw-visual-state').innerText(),/выберите угол 90°/);
  assert.match(await properties.locator('.qw-objects-section summary').innerText(),/Объекты \(3\)/,'an invalid angle does not add a marker or alter the source');
  await page.locator('[data-qw-action=visual-cancel]').click();
  await page.locator('.qw-visual-close-confirm').getByRole('button',{name:'Выйти без сохранения',exact:true}).click();

  await page.locator('.ms-diagram-object figure').dblclick();await stage.waitFor();
  assert.equal(await stage.locator('[data-qw-object="2"] [data-angle-warning]').count(),0,'cancelling restores the last applied geometry');
  const cancelReopenList=properties.locator('.qw-objects-section');
  if(await cancelReopenList.getAttribute('open')===null)await cancelReopenList.locator('summary').click();
  await properties.locator('[data-object-select="0"]').click();
  assert.equal(await properties.locator('[data-vertex-index="2"][data-vertex-field=x]').inputValue(),'200');
  await page.locator('[data-qw-action=visual-apply]').click();
  await page.evaluate(()=>materialFlush());const saved=await page.evaluate(()=>structuredClone(materialSession.doc));
  assert.equal(saved.blocks[0].items[0].model[0].vertices[2].x,200);
  assert.equal(saved.blocks[0].items[0].model[2].size,20);
  assert.equal(saved.blocks[0].items[0].model[0].style.stroke,'#2563eb');
  await page.reload();await page.locator('.ms-diagram-object figure').waitFor();
  const reopened=await page.evaluate(()=>structuredClone(materialSession.doc));assert.deepEqual(reopened,saved,'applied diagram survives reopening the Studio document');
  await page.locator('.ms-diagram-object figure').dblclick();await stage.waitFor();
  assert.equal(await properties.locator('[data-object-select="1"]').count(),1);
  assert.equal(await stage.locator('[data-qw-object="1"] [data-angle-warning]').count(),0);
  const finalList=properties.locator('.qw-objects-section');
  if(await finalList.getAttribute('open')===null)await finalList.locator('summary').click();
  await properties.locator('[data-object-select="0"]').click();await page.locator('#qw-visual-delete').click();
  assert.match(await finalList.locator('summary').innerText(),/Объекты \(1\)/,'deleting a source angle also removes its linked marker');
  assert.deepEqual(errors,[]);
  console.log('PASS three-point angles, linked right-angle markers, independent grid controls, inspector selection and apply/cancel/reopen');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
