const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const out=path.resolve(process.env.QO_STUDIO_EVIDENCE||'evidence/studio-checks');
async function run(){
 await fs.mkdir(out,{recursive:true});
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'quantum-material-'));
 const errors=[];
 let ctx,page;
 const ms=key=>page.locator('[data-ms="'+key+'"]');
 async function open(){
  ctx=await chromium.launchPersistentContext(profile,{offline:true,viewport:{width:1600,height:900},colorScheme:'light'});
  page=await ctx.newPage();page.setDefaultTimeout(5500);
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  await page.locator('.global-bar [data-target="studio"]').click();await ms('new').waitFor();
 }
 const doc=()=>page.evaluate(()=>structuredClone(materialSession.doc));
 const saved=()=>page.waitForFunction(()=>materialSession.doc&&!materialSession.busy&&!materialSession.pending&&!materialSession.dirty&&!materialSession.error);
 const titles=['Фотоэффект и работа выхода электронов','Откуда берётся формула кинетической энергии','Почему нельзя складывать знаменатели дробей','Как проверить научное утверждение'];
 const texts=['При освещении металла электроны могут покинуть его поверхность. Энергия одного фотона зависит от частоты света. Работа выхода задаёт минимальную энергию для выхода электрона.','Работа постоянной силы равна изменению кинетической энергии тела.','Доля целого определяется размером части. Сначала выберем общую единицу измерения.','Сначала запишем проверяемое утверждение и его условия. Затем сравним предсказание с наблюдением.'];
 try{
  await open();
  for(const [i,type] of ['lecture','mini','script','post'].entries()){
   await ms('new').click();await ms('newtype').selectOption(type);await ms('create').click();
   await page.waitForFunction(t=>materialSession.doc?.type===t,type);
   await ms('title').fill(titles[i]);
   await page.locator('[data-ms-text]').first().fill(texts[i]);
   await saved();
  }
  const post=await doc();
  await ms('right').click();await ms('tags').fill('наука, проверка');await ms('tags').press('Tab');await saved();
  await ms('duplicate').click();await page.waitForFunction(id=>materialSession.doc.id!==id,post.id);
  const copy=await doc();assert.notEqual(post.blocks[0].items[0].id,copy.blocks[0].items[0].id);
  await page.locator('[data-ms-text]').first().fill('Только копия');await saved();
  await ms('delete').click();await page.waitForFunction(()=>materialSession.rows.length===4);
  await page.locator('[data-material-id="'+post.id+'"]').click();await saved();
  assert.equal((await doc()).blocks[0].items[0].source,texts[3]);
  await ms('to-catalog').click();
  await ms('filter').selectOption('lecture');await page.locator('[data-material-id]').click();
  await page.waitForFunction(()=>materialSession.doc.type==='lecture');
  const el=page.locator('[data-ms-text]').first();
  await el.focus();await el.press('Control+a');await ms('bold').click();
  assert.match((await doc()).blocks[0].items[0].source,/__/);
  await page.locator('.qw-author-library summary').click();await page.locator('[data-author-name]').fill('Лекционный');await page.locator('[data-author-operation=create]').click();
  await page.locator('[data-author-operation=apply]').click();await page.locator('.qw-author-library summary').click();
  await saved();assert.ok((await doc()).blocks[0].items[0].style);
  const lecture=await doc();const dl=page.waitForEvent('download');await ms('export').click();
  const file=path.join(out,'foundation.qmaterial');await (await dl).saveAs(file);
  assert.deepEqual(JSON.parse(await fs.readFile(file,'utf8')),lecture);
  const broken=structuredClone(lecture);broken.blocks[0].items[0].id=broken.blocks[0].id;
  await page.locator('#material-file').setInputFiles({name:'bad.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(broken))});
  await ms('status').filter({hasText:'ID'}).waitFor();assert.deepEqual(await doc(),lecture);
  await page.locator('#material-file').setInputFiles(file);await saved();
  for(const width of [1920,1600,950]){
   await page.setViewportSize({width,height:width===1920?1080:900});
   assert.ok(await page.locator('#material-studio').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   if(width===1600)await page.screenshot({path:path.join(out,'foundation.png')});
  }
  await ctx.close();await open();
  if(await ms('list').isVisible())await page.locator('[data-material-id="'+lecture.id+'"]').click();
  await saved();assert.deepEqual(await doc(),lecture);
  const state=await page.evaluate(async()=>{
   const doc=structuredClone(materialSession.doc),before=await materialStore('get',{id:doc.id});
   let conflict=false;try{await materialStore('put',{doc,id:doc.id,revision:0});}catch{conflict=true;}
   return {conflict,unchanged:JSON.stringify(await materialStore('get',{id:doc.id}))===JSON.stringify(before)};
  });
  assert.deepEqual(state,{conflict:true,unchanged:true});assert.deepEqual(errors,[]);
  console.log('PASS four types, independent copy, tags/filter, styles, download/import, corruption rejection, restart, IndexedDB CAS and layout');
 }finally{await ctx?.close();await fs.rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:150});}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
