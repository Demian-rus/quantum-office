/* Real-browser acceptance. No simulated screenshots. Build first: npm run build. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES?process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES+'/playwright':'playwright'));
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
(async()=>{
 const root=path.resolve(__dirname,'..'),out=process.argv[2]||fs.mkdtempSync(path.join(os.tmpdir(),'studio-design-'));
 fs.mkdirSync(out,{recursive:true});const browser=await chromium.launch({headless:true}),p=await browser.newPage({viewport:{width:1366,height:768},acceptDownloads:true});const errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.goto(pathToFileURL(path.join(root,'dist/index.html')).href);
  await p.evaluate(()=>route('photo'));await p.locator('#qo-photo-file').setInputFiles(path.join(root,'content/author-kit/examples/vector-projections.qstudio'));
  await p.waitForFunction(()=>qoPhotoFile==='Вектор и две проекции');await p.locator('[data-action="photo-fit"]').click();
  const stamp=()=>p.evaluate(()=>[document.getElementById('qo-photo-canvas').toDataURL(),JSON.stringify(qoPhotoState()),qoPhotoHistory.length]);
  await p.evaluate(()=>{window.__qdCanvas=document.getElementById('qo-photo-canvas')});await p.locator('[data-action="photo-panel"][data-panel="layers"]').click();await p.locator('[data-action="photo-panel"][data-panel="layers"]').click();assert.ok(await p.evaluate(()=>window.__qdCanvas===document.getElementById('qo-photo-canvas')));
  const before=await stamp();await p.locator('[data-action="photo-screen-grid"]').click();assert.deepEqual(await stamp(),before);
  await p.locator('[data-action="photo-zoom-in"]').click();
  const grid=await p.evaluate(()=>[getComputedStyle(document.querySelector('.qs-stage-inner'),'::after').backgroundSize,25*qoPhotoZoom]);assert.ok(Math.abs(parseFloat(grid[0])-grid[1])<.01);
  await p.locator('[data-action="photo-fit"]').click();await p.screenshot({path:path.join(out,'studio-projections.png')});
  await p.locator('[data-action="photo-reveal"][data-panel="layers"]').click();
  await p.locator('#qs-layer-filter').fill('вектор направление');
  assert.equal(await p.locator('.qs-layer-row').count(),1);
  const oldDraft=await p.evaluate(()=>localStorage.getItem(qoPhotoStorageKey));
  await p.locator('.qs-layer').first().click();assert.ok(await p.evaluate(()=>document.activeElement?.classList.contains('qs-layer')&&document.getElementById('qo-photo-canvas')===window.__qdCanvas));
  assert.equal(await p.locator('.qs-context-object span').textContent(),'ΔX 500 · ΔY 300 · длина 583.1 px');
  assert.equal(await p.evaluate(()=>localStorage.getItem(qoPhotoStorageKey)),oldDraft);
  await p.locator('[data-action="photo-reveal"][data-panel="science"]').click();await p.locator('#qs-vector-dx').fill('-180');await p.locator('#qs-vector-dy').fill('90');
  const layerCount=await p.evaluate(()=>qoPhotoStrokes.length);await p.locator('[data-action="photo-construct"][data-kind="components"]').click();
  assert.equal(await p.evaluate(()=>qoPhotoStrokes.length),layerCount+4);assert.equal(await p.locator('#qs-vector-dx').inputValue(),'-180');
  await p.locator('[data-action="photo-undo"]').click();assert.equal(await p.evaluate(()=>qoPhotoStrokes.length),layerCount);
  await p.locator('[data-action="photo-redo"]').click();assert.equal(await p.evaluate(()=>qoPhotoStrokes.length),layerCount+4);await p.screenshot({path:path.join(out,'studio-science.png')});
  await p.locator('[data-editor="photo"][data-tab="file"]').click();
  const waiting=p.waitForEvent('download');await p.locator('[data-action="photo-export"]').click();const png=await waiting;assert.match(png.suggestedFilename(),/\.png$/i);
  await png.saveAs(path.join(out,'illustration.png'));assert.equal(fs.readFileSync(path.join(out,'illustration.png')).readUInt32BE(16),1000);
  await p.setViewportSize({width:768,height:600});await p.locator('[data-action="photo-screen-grid"]').click();await p.screenshot({path:path.join(out,'studio-compact.png')});
  await p.evaluate(()=>qwEquationEditor('x^2',()=>{}));await p.locator('[data-eq-search]').fill('корень');
  const results=p.locator('.eq-shelf [data-eq-item]');assert.ok(await results.count()>0);await p.locator('[data-eq-search]').press('Escape');assert.equal(await p.locator('[data-eq-search]').inputValue(),'');
  await p.locator('[data-eq-cancel]').click();assert.deepEqual(errors,[]);console.log('PASS real Studio and equation palette:',out);
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});
