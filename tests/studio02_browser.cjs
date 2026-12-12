const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
async function main(){
 const out=path.resolve(process.env.QO_STUDIO02_OUT||'evidence/studio-02/run');
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage({viewport:{width:1600,height:900},offline:true});
  page.setDefaultTimeout(7000);page.on('dialog',d=>d.accept());
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  await page.locator('.global-bar [data-target=studio]').click();
  const doc=async()=>page.evaluate(()=>structuredClone(materialSession.doc));
  const demo=JSON.parse(fs.readFileSync('evidence/studio-01/publication.qmaterial','utf8'));
  await page.locator('#material-file').setInputFiles('evidence/studio-01/publication.qmaterial');
  await page.waitForFunction(id=>materialSession.doc?.id===id&&!materialSession.busy,demo.id);
  assert.deepEqual(await doc(),demo);
  const figures=page.locator('.ms-image-object figure'),first=figures.first(),photos=d=>d.blocks.flatMap(b=>b.items).filter(i=>i.kind==='image');
  const original=photos(demo)[0].data;
  await first.dblclick();
  const editor=page.locator('.ms-illustration'),ie=k=>editor.locator('[data-ie="'+k+'"]');
  await ie('size').filter({hasText:'px'}).waitFor();
  await ie('ratio').selectOption('1');
  const grip=await editor.locator('[data-handle=se]').boundingBox();
  await page.mouse.move(grip.x+5,grip.y+5);await page.mouse.down();await page.mouse.move(grip.x-45,grip.y-45,{steps:6});await page.mouse.up();
  const f=await editor.locator('.ie-crop').boundingBox(),board=await editor.locator('canvas').boundingBox();
  await page.mouse.move(f.x+f.width/2,f.y+f.height/2);await page.mouse.down();
  await page.mouse.move(board.x+board.width*.18,board.y+board.height*.62,{steps:6});await page.mouse.up();
  await page.screenshot({path:path.join(out,'crop.png')});
  await ie('preview').click();
  const dims=await editor.locator('canvas').evaluate(c=>[c.width,c.height]);
  assert.ok(Math.abs(dims[0]-dims[1])<=1);await ie('apply').click();
  await page.evaluate(()=>materialFlush());
  const saved=await doc(),photo=photos(saved)[0];
  assert.equal(photo.illustration.original,original);assert.notEqual(photo.data,original);assert.deepEqual(photos(saved)[1],photos(demo)[1]);
  const bad=structuredClone(saved);photos(bad)[0].illustration.crop.w=-1;
  assert.equal(await page.evaluate(d=>{try{materialValidate(d);return false;}catch{return true;}},bad),true);
  await first.click({button:'right'});await page.locator('.ms-object-menu[open] [data-img=edit]').click();
  await ie('reset').click();await ie('cancel').click();assert.deepEqual(await doc(),saved);
  await page.reload();await page.waitForFunction(()=>materialSession.ready);
  if(!await page.evaluate(id=>materialSession.doc?.id===id,saved.id)){
   if(!await page.locator('[data-ms=list]').count())await page.locator('.global-bar [data-target=studio]').click();
   await page.locator('[data-ms=list]').waitFor();await page.locator('[data-material-id="'+saved.id+'"]').click();
  }
  await first.click();await page.locator('.ms-image-settings [data-img=edit]').click();
  await ie('size').filter({hasText:'px'}).waitFor();await ie('preview').click();
  assert.deepEqual(await editor.locator('canvas').evaluate(c=>[c.width,c.height]),dims);
  await ie('cancel').click();assert.deepEqual(await doc(),saved);
  assert.deepEqual(errors,[]);console.log('PASS legacy QMATERIAL, three entry points, dragged square crop, cancel, independent originals, corruption rejection and restart');
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
