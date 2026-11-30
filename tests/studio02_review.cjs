const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process'),os=require('node:os');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
async function main(){
 const browser=await chromium.launch(),dir=path.resolve(process.env.QO_STUDIO02_OUT||'evidence/studio-02/run');
 fs.mkdirSync(dir,{recursive:true});
 try{
  const ctx=await browser.newContext({offline:true,permissions:['clipboard-read','clipboard-write'],viewport:{width:1920,height:1080}});
  const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());p.setDefaultTimeout(6000);
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);await p.locator('.global-bar [data-target=studio]').click();
  const runFile=path.join(dir,'publication.qmaterial');const file=fs.existsSync(runFile)?runFile:'evidence/studio-02/publication.qmaterial',source=JSON.parse(fs.readFileSync(file,'utf8'));
  await p.locator('#material-file').setInputFiles(file);await p.waitForFunction(id=>materialSession.doc?.id===id&&!materialSession.busy,source.id);
  await p.locator('.ms-image-object figure').dblclick();
  const arrowId=source.blocks[0].items[1].illustration.layers.find(o=>o.effect==='arrow').id;
  const dialog=p.locator('.ms-illustration'),ie=k=>dialog.locator('[data-ie="'+k+'"]'),layer=name=>dialog.locator('[data-layer-id]').filter({hasText:name}).first();
  await ie('size').filter({hasText:'px'}).waitFor();await dialog.locator('[data-layer-id="'+arrowId+'"]').click();
  const color=dialog.locator('[data-layer-prop=color]');const arrow=source.blocks[0].items[1].illustration.layers.find(o=>o.effect==='arrow');
  assert.equal(await color.inputValue(),arrow.color);await color.fill('#185d83');await color.dispatchEvent('change');
  const count=await dialog.locator('[data-layer-id]').count();
  await layer('Период одного колебания').click();await dialog.locator('[data-layer-action=delete]').click();assert.equal(await dialog.locator('[data-layer-id]').count(),count-1);
  await ie('crop').click();await ie('ratio').selectOption('1');
  await ie('undo').click();await ie('undo').click();assert.equal(await dialog.locator('[data-layer-id]').count(),count);await ie('undo').click();
  await dialog.locator('[data-layer-id="'+arrowId+'"]').click();assert.equal(await color.inputValue(),arrow.color);
  await ie('zoom-in').click();await dialog.locator('[data-tool=hand]').click();
  for(const [w,h] of [[1600,900],[1920,1080],[2048,864],[760,680]]){
   await p.setViewportSize({width:w,height:h});
   await ie('properties').click();assert.equal(await ie('properties').getAttribute('aria-expanded'),'false');await ie('properties').click();
   await ie('tools').click();await ie('tools').click();await dialog.locator('[data-layer-id="'+arrowId+'"]').click();
   const limits=await dialog.evaluate(d=>{const r=d.getBoundingClientRect();return [r.left>=0,r.right<=innerWidth,d.scrollWidth<=d.clientWidth+1,d.scrollHeight<=d.clientHeight+1];});
   assert.deepEqual(limits,[true,true,true,true]);await p.screenshot({path:path.join(dir,'editor-'+w+'.png')});
  }
  // Drag the tip of the one-way arrow at non-default zoom. Check the stored original-pixel coordinate.
  const tip=await dialog.locator('[data-endpoint="1"]').boundingBox(),r=await dialog.locator('canvas').boundingBox();
  const tx=tip.x+tip.width/2+10,ty=tip.y+tip.height/2-15;
  await p.mouse.move(tip.x+tip.width/2,tip.y+tip.height/2);await p.mouse.down();await p.mouse.move(tx,ty,{steps:5});await p.mouse.up();
  const cropped=source.blocks[0].items[1].illustration.crop;
  await dialog.locator('.ie-export summary').click();const saving=p.waitForEvent('download');
  await dialog.locator('[data-save=project]').click();const tmp=await (await saving).path();
  const record=JSON.parse(fs.readFileSync(tmp)).blocks[0].items[0].illustration.layers.find(o=>o.effect==='arrow');
  const x=Math.round(cropped.x*960)+(tx-r.x)/r.width*Math.round(cropped.w*960),y=Math.round(cropped.y*540)+(ty-r.y)/r.height*Math.round(cropped.h*540);
  assert.ok(Math.abs(record.points[1][0]-x)<3&&Math.abs(record.points[1][1]-y)<3);await ie('undo').click();
  await dialog.locator('.ie-export summary').click();await dialog.locator('[data-save=clipboard]').click();
  await dialog.locator('.ie-status').filter({hasText:'PNG скопирован'}).waitFor();
  const copied=await p.evaluate(async()=>{const [item]=await navigator.clipboard.read();const bitmap=await createImageBitmap(await item.getType('image/png'));return [bitmap.width,bitmap.height];});
  assert.ok(copied[0]>900&&copied[1]<540);
  await ie('apply').click();const reopened=await p.evaluate(()=>structuredClone(materialSession.doc));assert.deepEqual(reopened,source);
  await p.evaluate(()=>route('photo'));await p.locator('#qo-photo-file').setInputFiles('tests/fixtures/task093-legacy.qstudio');
  const old=JSON.parse(fs.readFileSync('tests/fixtures/task093-legacy.qstudio','utf8'));await p.waitForFunction(d=>qoPhotoCanvasW===d.width&&qoPhotoStrokes.some(s=>s.id===d.strokes[0].id),old);
  const dir047=fs.mkdtempSync(path.join(os.tmpdir(),'studio02-047-'));
  try{
   const html=path.join(dir047,'Office-047.html');
   fs.writeFileSync(html,execFileSync('git',['show','v0.4.7:Quantum-Office.html'],{maxBuffer:10*1024*1024}));
   const oldPage=await browser.newPage({offline:true});await oldPage.goto(pathToFileURL(html).href);
   await oldPage.locator('.global-bar [data-target=studio]').click();await oldPage.locator('#material-file').setInputFiles(file);
   await oldPage.waitForFunction(id=>materialSession.doc?.id===id&&!materialSession.busy,source.id);
   assert.equal(await oldPage.locator('.ms-image-object img').getAttribute('src'),source.blocks[0].items[1].data);
   await oldPage.close();
  }finally{fs.rmSync(dir047,{recursive:true,force:true});}
  assert.deepEqual(errors,[]);console.log('PASS imported editable material, individual edits and undo, four viewports, clipboard pixels, original QSTUDIO');
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
