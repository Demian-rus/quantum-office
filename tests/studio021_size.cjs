const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
async function run(){
 const browser=await chromium.launch(),out=path.resolve('evidence/studio-size');
 fs.mkdirSync(out,{recursive:true});
 try{
  async function open(){
   const ctx=await browser.newContext({offline:true,colorScheme:'light',permissions:['clipboard-read','clipboard-write'],viewport:{width:1500,height:950}});
   const p=await ctx.newPage();p.setDefaultTimeout(6500);p.on('dialog',d=>d.accept());
   await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);await p.locator('.global-bar [data-target=studio]').click();return p;
  }
  const p=await open(),ms=k=>p.locator('[data-ms="'+k+'"]');
  await ms('new').click();await ms('new-title').fill('Иллюстрации опыта');await ms('create').click();
  const figures=p.locator('.ms-image-object figure'),doc=()=>p.evaluate(()=>structuredClone(materialSession.doc));
  for(const [w,h,color,clipboard] of [[1440,810,'#17576c',false],[720,1800,'#2c6451',false],[240,120,'#584873',true]]){
   const image=await p.evaluate(async({w,h,color,clipboard})=>{
    const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.fillStyle=color;g.fillRect(0,0,w,h);g.fillStyle='#fff';g.font='28px Georgia';g.fillText(w+' × '+h,18,44);
    if(clipboard){const blob=await new Promise(r=>c.toBlob(r));await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);}
    return c.toDataURL().split(',')[1];
   },{w,h,color,clipboard});
   const n=await figures.count();
   if(clipboard){await p.locator('[data-ms-text]').last().click();await p.keyboard.press('Control+v');}
   else await ms('images').setInputFiles({name:w+'.png',mimeType:'image/png',buffer:Buffer.from(image,'base64')});
   await figures.nth(n).waitFor();await p.waitForFunction(()=>!materialSession.busy);
  }
  const sizes=await figures.locator('img').evaluateAll(imgs=>imgs.map(im=>({w:im.clientWidth,h:im.clientHeight,n:im.naturalWidth})));
  assert.ok(sizes[0].w>sizes[2].w&&sizes[1].h<=p.viewportSize().height*.65&&sizes[2].w<=240);
  // Add the existing annotated object to the very same portable test document.
  const source=JSON.parse(fs.readFileSync('evidence/studio-02/lecture.qmaterial','utf8')),annotated=source.blocks.flatMap(b=>b.items).find(i=>i.illustration?.layers?.length);
  await p.evaluate(i=>materialInsert([i],materialSession.active),annotated);
  const fig=p.locator('[data-ms-object="'+annotated.id+'"] figure'),w=p.locator('[data-img=width]');
  await fig.click({position:{x:40,y:40}});await w.waitFor();assert.equal(Number(await w.inputValue()),annotated.width);
  await fig.scrollIntoViewIfNeeded();await p.screenshot({path:path.join(out,'selected.png')});
  for(const zoom of [75,125]){
   await p.locator('.ms-view summary').click();await ms('editor-zoom').selectOption(String(zoom));await p.keyboard.press('Escape');
   const knob=fig.locator('[data-corner=se]');await knob.scrollIntoViewIfNeeded();const box=await knob.boundingBox(),before=await doc();
   const depth=await p.evaluate(()=>materialSession.undo.length);
   await p.mouse.move(box.x+6,box.y+6);await p.mouse.down();await p.mouse.move(box.x-35,box.y-38,{steps:8});
   const live=Number(await w.inputValue());assert.ok(live<before.blocks[0].items.find(i=>i.id===annotated.id).width);
   await p.mouse.up();assert.equal(await p.evaluate(()=>materialSession.undo.length),depth+1);
   await ms('undo').click();assert.deepEqual((await doc()).blocks,before.blocks);await ms('redo').click();
  }
  await w.fill('32');const actual=await fig.evaluate(n=>100*n.getBoundingClientRect().width/n.parentElement.getBoundingClientRect().width);assert.ok(Math.abs(actual-32)<.2);await w.press('Tab');
  await p.locator('[data-img=standard]').click();assert.ok(Number(await w.inputValue())<=60);
  await w.fill('32');await w.press('Tab');await fig.scrollIntoViewIfNeeded();await p.screenshot({path:path.join(out,'reduced.png')});
  await ms('object-properties').locator('[data-img=edit]').click();await p.locator('[data-ie=apply]').click();
  await p.waitForFunction(()=>!materialSession.dirty&&!materialSession.busy&&!materialSession.pending);
  const expected=await doc(),item=expected.blocks.flatMap(b=>b.items).find(i=>i.id===annotated.id);
  assert.equal(item.width,32);assert.equal(item.illustration.original,annotated.illustration.original);assert.deepEqual(item.illustration.layers,annotated.illustration.layers);
  const file=path.join(out,'size.qmaterial'),arc=path.join(out,'size.qmcatalog');
  let dl=p.waitForEvent('download');await ms('export').click();await (await dl).saveAs(file);
  await p.locator('[data-ms=archive]').click();dl=p.waitForEvent('download');await ms('backup').click();await (await dl).saveAs(arc);
  await p.reload();await p.locator('.global-bar [data-target=studio]').click();await ms('to-catalog').or(p.locator('[data-material-id="'+expected.id+'"]')).first().waitFor();
  if(await ms('to-catalog').isVisible())await ms('to-catalog').click();
  await p.locator('[data-material-id="'+expected.id+'"]').click();await ms('body').waitFor();assert.deepEqual(await doc(),expected);
  for(const [selector,name] of [['#material-file',file],['[data-ms=archive-file]',arc]]){
   const q=await open();await q.locator(selector).setInputFiles(name);await q.waitForFunction(id=>materialSession.rows.some(r=>r.id===id)&&!materialSession.busy,expected.id);
   assert.deepEqual(await q.evaluate(async id=>(await materialStore('get',{id})).doc,expected.id),expected);
  }
  console.log('PASS file, clipboard, 4 images, 75/125% drag, numeric preview, undo, reset, layers, reload, portable file, archive',sizes);
 }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
