const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
async function main(){
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'qo-studio017-'));
 const out=path.resolve(process.env.QO_STUDIO_EVIDENCE||'evidence/studio-checks/017');await fs.mkdir(out,{recursive:true});
 let ctx,p;const errors=[];
 const ms=name=>p.locator('[data-ms="'+name+'"]'),documentCopy=()=>p.evaluate(()=>structuredClone(materialSession.doc));
 const idle=()=>p.waitForFunction(()=>!materialSession.busy&&!materialSession.pending&&!materialSession.dirty&&!materialSession.error);
 const shot=name=>p.screenshot({path:path.join(out,name+'.png'),caret:'initial',animations:'disabled'});
 async function open(){
  ctx=await chromium.launchPersistentContext(profile,{offline:true,viewport:{width:1600,height:900}});
  p=ctx.pages()[0];p.setDefaultTimeout(6000);p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);await p.locator('.global-bar [data-target=studio]').click();await ms('new').waitFor();
 }
 async function create(title){
  await ms('new').click();await ms('new-title').fill(title);await ms('new-title').press('Enter');
  await p.waitForFunction(t=>materialSession.doc?.title===t&&document.activeElement?.matches('[data-ms-text]'),title);
  return (await documentCopy()).id;
 }
 const row=id=>p.locator('.ms-catalog-row').filter({has:p.locator('[data-material-id="'+id+'"]')});
 async function command(id,key,right=false){
  if(right)await row(id).click({button:'right'});else await row(id).locator('summary').click();
  await row(id).locator('[data-row-action="'+key+'"]').click();await idle();
 }
 async function deleteRow(id,title){p.once('dialog',d=>{assert.ok(d.message().includes(title));return d.accept();});await command(id,'delete');}
 try{
  await open();const a=await create('От наблюдения к закону');await shot('01-empty');
  await p.keyboard.insertText('Измерим период колебаний маятника.');await idle();
  const geometry=()=>ms('body').evaluate(body=>{const b=body.getBoundingClientRect(),t=body.querySelector('[data-ms-text]').getBoundingClientRect();
   return {inset:t.left-b.left,width:t.width,page:b.width,overflow:body.scrollWidth-body.clientWidth};});
  for(const [width,height] of [[1600,900],[1920,1080],[2048,864],[760,740]]){
   await p.setViewportSize({width,height});
   for(const mode of ['compact','wide']){
    await p.locator('.ms-view summary').click();await ms('page-width').selectOption(mode);await p.keyboard.press('Escape');
    const g=await geometry();assert.ok(g.inset>=20&&g.inset<=42&&g.page-g.width<=84&&g.overflow<=1,JSON.stringify(g));
   }
  }
  const w=(await geometry()).width;await ms('left').click();assert.ok((await geometry()).width>w);await ms('left').click();
  await p.setViewportSize({width:1600,height:900});const b=await create('Опыт с пружиной'),c=await create('Черновик');
  p.once('dialog',d=>d.accept('Колебания пружины'));await command(b,'rename',true);assert.equal((await documentCopy()).id,c);
  await row(a).locator('summary').click();await shot('03-catalog');await p.keyboard.press('Escape');
  await command(a,'duplicate');const copy=await documentCopy();assert.notEqual(copy.id,a);
  const dl=p.waitForEvent('download');await command(b,'export');const backup=path.join(profile,'saved.qmaterial');await(await dl).saveAs(backup);
  await deleteRow(b,'Колебания пружины');assert.equal((await documentCopy()).id,copy.id);
  await p.locator('[data-ms-text]').first().fill('Правка перед удалением');await deleteRow(copy.id,copy.title);
  await ctx.close();await open();assert.equal(await p.locator('[data-material-id]').count(),2);
  for(const id of [b,copy.id])assert.equal(await p.evaluate(id=>materialStore('get',{id}),id),null);
  assert.equal(JSON.parse(await fs.readFile(backup,'utf8')).title,'Колебания пружины');
  await command(a,'open');assert.match((await documentCopy()).blocks[0].items[0].source,/период/);
  const first=p.locator('[data-ms-text]').first();await first.focus();await first.press('Control+End');
  await first.press('Enter');await p.keyboard.insertText('Запишем длительность десяти колебаний.');
  await first.press('Control+a');await ms('underline').click();await ms('align').selectOption('left');
  await ms('bullet').click();assert.match((await documentCopy()).blocks[0].items[0].source,/- /);
  await ms('numbered').click();assert.match((await documentCopy()).blocks[0].items[0].source,/1\. /);
  await first.press('Control+End');await ms('insert-kind').selectOption('text');await ms('insert').click();
  await p.keyboard.insertText('Сравним полученное значение с расчётом.');
  const gap=p.locator('.ms-gap').first();
  await gap.locator('summary').click();await shot('04-insert');
  const fixture=await ctx.newPage();await fixture.setContent('<div style="width:420px;padding:14px;background:#eff5f1;font:24px Georgia">Десять колебаний · 14,2 с</div>');
  const png=await fixture.locator('div').screenshot();await fixture.close();await p.bringToFront();
  const chooser=p.waitForEvent('filechooser');await gap.locator('[data-insert-here=image]').click();
  await(await chooser).setFiles({name:'measurement.png',mimeType:'image/png',buffer:png});await p.locator('.ms-image-object figure').waitFor();
  await gap.locator('summary').click();await gap.locator('[data-insert-here=formula]').click();await p.locator('[data-ms-formula]').fill('T=t/n');await p.locator('[data-ms-apply]').click();
  const composed=(await documentCopy()).blocks[0].items;
  assert.deepEqual(composed.map(i=>i.kind),['text','text','image','text']);assert.match(composed[1].source,/T=t\/n/);assert.match(composed[3].source,/Сравним/);
  const image=p.locator('.ms-image-object figure'),picture=image.locator('img');
  await image.click();await picture.evaluate(el=>el.decode());const preDrag=await documentCopy();
  const size=await picture.boundingBox(),knob=await image.locator('[data-corner=se]').boundingBox();
  const history=()=>p.evaluate(()=>materialSession.undo.length);
  const depth=await history();await p.mouse.move(knob.x+6,knob.y+6);await p.mouse.down();
  await p.mouse.move(knob.x-135,knob.y-16,{steps:10});await shot('05-resize');
  const resized=await picture.boundingBox(),field=Number(await p.locator('[data-img=width]').inputValue());
  assert.ok(field<75&&field>=10);assert.ok(Math.abs(resized.width/resized.height-size.width/size.height)<0.03);assert.equal(await history(),depth);
  await p.mouse.up();assert.equal(await history(),depth+1);const afterDrag=await documentCopy();
  await ms('undo').click();assert.deepEqual((await documentCopy()).blocks,preDrag.blocks);await ms('redo').click();assert.deepEqual((await documentCopy()).blocks,afterDrag.blocks);
  const original=p.waitForEvent('download');await p.locator('[data-img=export]').click();const file=path.join(profile,'original.png');await(await original).saveAs(file);assert.ok(png.equals(await fs.readFile(file)));
  await ms('right').click();await ms('left').click();await ms('right').click();await idle();
  const stable=await documentCopy(),viewDepth=await history();await p.locator('.ms-view summary').click();await ms('page-width').selectOption('compact');await ms('editor-zoom').selectOption('125');await p.keyboard.press('Escape');
  await ms('read').click();await ms('zoom').selectOption('175');await ms('back').click();
  assert.equal(await history(),viewDepth);assert.deepEqual(await documentCopy(),stable);
  await ctx.close();await open();assert.deepEqual(await documentCopy(),stable);
  assert.equal(await ms('left').getAttribute('aria-expanded'),'false');assert.equal(await ms('right').getAttribute('aria-expanded'),'true');
  assert.equal(await ms('page-width').inputValue(),'compact');assert.equal(await ms('editor-zoom').inputValue(),'125');
  await ms('read').click();assert.equal(await ms('zoom').inputValue(),'175');await ms('back').click();
  assert.deepEqual(errors,[]);console.log('PASS geometry, catalogue, anchored insertion, lists, image drag/undo/redo/original and preference restart');
 }finally{await ctx?.close();await fs.rm(profile,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
