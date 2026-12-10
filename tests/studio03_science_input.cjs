const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');

(async()=>{
 const browser=await chromium.launch();
 try{
  const out=process.env.QO_TEST_OUTPUT_DIR||path.join(os.tmpdir(),'qo-science-input');fs.mkdirSync(out,{recursive:true});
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
  const loc=s=>page.locator(s),click=s=>loc(s).click(),key=k=>page.keyboard.press(k);
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const field=loc('[data-new-caption]'),count=()=>stage.locator('[data-qw-object]').count();
  async function begin(x,y){
   await click('[data-tool=text]');await clickAt(x,y);await field.waitFor();
   assert.ok(await field.evaluate(e=>document.activeElement===e));
  }
  async function add(x,y,t,k){
   await begin(x,y);
   if(k){
    await click('#qw-caption-dialog [data-formula]');
    await click('[data-eq-tool='+k+']');await page.keyboard.insertText(t);
    if(k==='frac'){await key('Tab');await page.keyboard.insertText('t');}
    await click('[data-eq-apply]');
   }else await field.fill(t);
   await click('#qw-caption-dialog [data-add]');await field.waitFor({state:'detached'});
  }
  await begin(100,60);await key('Escape');assert.equal(await count(),0);
  await add(60,60,'Скорость');await loc('#qw-object-label').fill('Скорость тела');await key('Tab');
  await loc('[data-diagram-field=labelSize]').fill('26');await key('Tab');
  await loc('[data-style=text]').evaluate(e=>{e.value='#135599';e.dispatchEvent(new Event('change',{bubbles:true}));});
  const first=stage.locator('[data-qw-label]').first(),b=await first.boundingBox();
  await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await page.mouse.move(b.x+b.width/2+34,b.y+b.height/2+24,{steps:6});await page.mouse.up();
  await add(60,130,'A');await add(140,130,'α');await add(220,130,'s','frac');
  await add(300,130,'AB','vec');await add(380,130,'F_1');
  await click('#qw-visual-delete');assert.equal(await count(),5);
  await click('#qw-visual-undo');await click('#qw-visual-redo');await click('#qw-visual-undo');
  assert.equal(await count(),6);
  await page.screenshot({path:path.join(out,'captions.png')});
  const apply=()=>click('[data-qw-action=visual-apply]');
  await apply();await page.evaluate(()=>materialFlush());
  const model=await page.evaluate(()=>materialSession.doc.blocks[0].items[0].model);
  assert.equal(model[0].label,'Скорость тела');assert.equal(model[0].labelSize,26);
  assert.equal(model[0].style.text,'#135599');assert.ok(model[0].x>60);
  await page.reload();await figure.waitFor();assert.deepEqual(await page.evaluate(()=>materialSession.doc.blocks[0].items[0].model),model);
  for(const fmt of ['svg','png']){
   const dl=page.waitForEvent('download');await page.evaluate(fmt=>materialScienceExport(materialSession.doc.blocks[0].items[0],fmt),fmt);
   await (await dl).saveAs(path.join(out,'captions.'+fmt));
  }
  const svg=fs.readFileSync(path.join(out,'captions.svg'),'utf8');
  assert.match(svg,/font-size="26"/);assert.match(svg,/#135599/);assert.match(svg,/data-qw-science-math/);
  const paper=await browser.newPage({offline:true});await paper.setContent(await page.evaluate(()=>materialPrintHTML(materialSession.doc,false)));
  await paper.pdf({path:path.join(out,'captions.pdf'),format:'A4'});
  await page.evaluate(async()=>{
   const r=await qwBankOpen(),task=qwTask('diagram');task.prompt='Задача';task.figure='diagram';task.diagram=qwPhysicsPreset('surface');
   await r.createTask({id:'caption',subject:'physics',grade:'9',task});route('bank');
  });
  const edit=async()=>{await click('[data-bank-live-figure] figure');await click('[data-ill-action=edit]');await stage.waitFor();};
  await click('[data-bank-edit=caption]');await edit();await add(40,40,'B');await apply();await click('[data-qw-action=bank-edit-save]');
  await loc('[data-bank-edit=caption]').waitFor();
  assert.equal(await page.evaluate(async()=>(await (await qwBankOpen()).getTask('caption')).task.diagram.at(-1).label),'B');
  await page.evaluate(()=>route('work'));await click('[data-qw-action=quick-add][data-type=diagram]');await edit();
  await add(40,40,'u','vec');await apply();await edit();assert.ok(await stage.locator('[data-qw-science-math]').count());
  assert.deepEqual(errors,[]);console.log('PASS captions');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
