const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');

async function main(){
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'qo-studio016-'));
 const out=path.resolve(process.env.QO_STUDIO_EVIDENCE||'evidence/studio-checks/016');
 await fs.mkdir(out,{recursive:true});
 let ctx,page;
 const errors=[],records=[];
 const ms=name=>page.locator('[data-ms="'+name+'"]');
 const text=()=>page.locator('[data-ms-text]');
 const summary=cls=>page.locator('.'+cls+' > summary');
 const doc=()=>page.evaluate(()=>structuredClone(materialSession.doc));
 const saved=()=>page.waitForFunction(()=>!materialSession.busy&&!materialSession.dirty&&!materialSession.pending&&!materialSession.error);
 const shot=async name=>{await page.locator('#toast.active').waitFor({state:'hidden'});await page.waitForFunction(()=>{const toast=document.querySelector('#toast');return !toast||Number(getComputedStyle(toast).opacity)===0||!toast.getClientRects().length;});await page.screenshot({path:path.join(out,name+'.png')});};
 async function open(){
  ctx=await chromium.launchPersistentContext(profile,{offline:true,colorScheme:'light',viewport:{width:1600,height:900},permissions:['clipboard-read','clipboard-write']});
  page=ctx.pages()[0];page.setDefaultTimeout(6000);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);await page.locator('.global-bar [data-target=studio]').click();await ms('new').waitFor();
 }
 async function create(type,title){
  await ms('new').click();await ms('newtype').selectOption(type);await ms('new-title').fill(title);await ms('new-title').press('Enter');
  await page.waitForFunction(title=>document.activeElement?.matches('[data-ms-text]')&&materialSession.doc.title===title,title);
  assert.equal(await page.locator('[data-material-id][aria-current=true] strong').innerText(),title);
 }
 async function insert(kind){await ms('insert-kind').selectOption(kind);await ms('insert').click();}
 async function panelCount(n){assert.equal(await page.locator('#material-studio :popover-open').count(),n);}
 async function fits(){
  assert.ok(await page.locator('.ms-flyout:popover-open').evaluate(el=>{
   const box=el.getBoundingClientRect();
   return box.x>=0&&box.y>=0&&box.right<=innerWidth+1&&box.bottom<=innerHeight+1&&el.scrollWidth<=el.clientWidth+1&&
    [...el.querySelectorAll('button,input,select')].every(c=>{const r=c.getBoundingClientRect();return r.left>=box.left&&r.right<=box.right+1;});
  }),'visible controls fit their own panel and viewport');
 }
 async function captureRecord(){
  await saved();const snapshot=await doc(),dl=page.waitForEvent('download');await ms('export').click();
  const file=path.join(profile,snapshot.id+'.qmaterial');await(await dl).saveAs(file);
  assert.deepEqual(JSON.parse(await fs.readFile(file,'utf8')),snapshot);records.push({snapshot,file});
 }
 try{
  await open();
  await ms('search').fill('прежний фильтр');await create('lecture','Свет и энергия фотона');await shot('01-lecture');
  const body=await ms('body').boundingBox();await page.mouse.click(body.x+body.width/2,body.y+body.height-28);
  assert.ok(await text().first().evaluate(el=>document.activeElement===el));
  await page.keyboard.insertText('Энергия одного фотона');await page.keyboard.press('Enter');
  await page.keyboard.insertText('У света большей частоты энергия фотона выше.');await page.keyboard.press('Enter');
  await page.keyboard.insertText('Запишем связь величин. ');await page.keyboard.press('ArrowLeft');await page.keyboard.press('Backspace');await page.keyboard.insertText('.');await page.keyboard.press('End');
  assert.equal(await text().count(),1);
  await insert('formula');await page.locator('[data-eq-code] summary').click();await page.locator('[data-eq-code] textarea').fill('E=hν');await page.locator('[data-eq-apply]').click();await page.keyboard.insertText(' Здесь h — постоянная Планка.');
  assert.match((await doc()).blocks[0].items[0].source,/постоянная Планка/);
  await text().first().press('Control+Home');await text().first().press('Shift+End');await ms('bold').click();
  const selected=await page.evaluate(()=>getSelection().toString());assert.equal(selected,'Энергия одного фотона');
  const styles=summary('qw-author-library'),para=summary('ms-paragraph'),actions=summary('ms-object-menu').first();
  await styles.click();await fits();
  await page.locator('[data-author-name]').fill('Заголовок объяснения');await page.locator('[data-author-operation=create]').click();
  await page.locator('[data-author-operation=update]').click();await page.locator('[data-author-operation=apply]').click();
  await shot('03-styles');await para.click();await panelCount(1);await fits();await ms('line').focus();await panelCount(1);
  await page.keyboard.press('Escape');await panelCount(0);assert.equal(await page.evaluate(()=>getSelection().toString()),selected);
  await styles.click();await styles.click();await panelCount(0);assert.equal(await page.evaluate(()=>getSelection().toString()),selected);
  await styles.click();
  await page.locator('.ms-catalog h2').first().click();await panelCount(0);assert.equal(await page.evaluate(()=>getSelection().toString()),selected);
  await styles.click();await actions.click();await panelCount(1);await fits();await ms('search').click();await panelCount(0);
  await styles.click();await page.locator('[data-author-operation=delete]').click();await page.keyboard.press('Escape');
  assert.ok((await doc()).blocks[0].items[0].style);await captureRecord();
  // Use two local screenshots as independent illustrations.
  const fixture=await ctx.newPage(),pics=[];
  for(const [label,value] of [['Красный свет','650 нм'],['Синий свет','450 нм']]){
   await fixture.setContent('<figure style="box-sizing:border-box;width:460px;margin:0;padding:16px 24px;background:#edf2f6;border-left:6px solid '+(label.startsWith('К')?'#ad433d':'#3e6db7')+';font:20px Georgia;color:#263346">'+label+' · '+value+'</figure>');
   pics.push(await fixture.locator('figure').screenshot());
  }
  await fixture.close();await page.bringToFront();await create('script','Как сравнить два источника света');
  const names=['Вопрос','Наблюдение','Вывод'],voices=['Какой источник испускает фотоны большей энергии?','Сравним длины волн красного и синего света.','У синего света короче длина волны и больше частота.'];
  for(let i=0;i<3;i++){
   if(i)await (i===1?ms('add-section'):ms('outline').getByRole('button',{name:'+ Добавить раздел'})).click();
   const block=page.locator('[data-section]').nth(i);await block.locator('[data-block=title]').fill(names[i]);
   await block.locator('.ms-timing input').fill(['00:00–00:15','00:15–00:45','00:45–01:00'][i]);
   await block.locator('[data-ms-text]').first().fill(voices[i]);
   if(i<2){
    await block.locator('[data-ms-text]').first().press('Control+End');
    await ms('images').setInputFiles({name:'spectrum.png',mimeType:'image/png',buffer:pics[i]});await block.locator('figure').waitFor();
    await page.waitForFunction(()=>document.activeElement?.matches('[data-ms-text]'));
   }
  }
  const middle=page.locator('[data-section]').nth(1);
  for(const [operation,index] of [['above',1],['add',2]]){
   await middle.locator('.ms-section-head summary').click();await middle.locator('[data-block="'+operation+'"]').click();
   const extra=page.locator('[data-section]').nth(index);assert.ok(await extra.locator('[data-block=title]').evaluate(el=>document.activeElement===el));
   await extra.locator('.ms-section-head summary').click();await extra.locator('[data-block=delete]').click();
  }
  const last=page.locator('[data-section]').last();await last.locator('.ms-section-head summary').click();await last.locator('[data-block=up]').click();
  assert.deepEqual((await doc()).blocks.map(b=>b.title),['Вопрос','Вывод','Наблюдение']);
  // Restore chronological order for the reading copy.
  await last.locator('.ms-section-head summary').click();await last.locator('[data-block=up]').click();
  await last.locator('[data-block=collapse]').click();await ms('read').click();
  await ms('chapter').selectOption('2');assert.match(await page.locator('.ms-reading-page').innerText(),/У синего света/);await ms('back').click();
  await page.setViewportSize({width:1920,height:1080});await shot('02-script');await captureRecord();
  await create('post','Почему цвет связан с частотой');await page.keyboard.insertText('Сравним видимый свет двух длин волн.');
  await page.evaluate(async bytes=>{await navigator.clipboard.write([new ClipboardItem({'image/png':new Blob([Uint8Array.from(bytes)],{type:'image/png'})})]);},[...pics[1]]);
  await page.keyboard.press('Control+v');await page.locator('.ms-image-object').waitFor();
  await page.waitForFunction(()=>document.activeElement?.closest('.ms-image-object + .ms-gap + .ms-text-object'));
  await page.keyboard.insertText('При переходе к синему свету частота возрастает.');
  await insert('quote');await page.keyboard.insertText('Чем меньше длина волны в вакууме, тем больше частота.');
  const items=(await doc()).blocks[0].items;assert.deepEqual(items.map(i=>i.kind),['text','image','text','quote']);assert.match(items[2].source,/возрастает/);
  const image=page.locator('.ms-image-object figure');await image.click();assert.ok(await ms('bold').isDisabled());
  await page.locator('[data-img=caption]').fill('Длина волны синего света');await page.locator('[data-img=caption]').press('Tab');await shot('04-image');
  await ms('right').click();await ms('left').click();await page.setViewportSize({width:2048,height:864});await shot('05-wide');await captureRecord();
  await page.setViewportSize({width:760,height:740});await text().first().click();await styles.click();await fits();await para.click();await fits();await page.keyboard.press('Escape');
  await summary('ms-view').click();await ms('editor-zoom').selectOption('150');await page.keyboard.press('Escape');await actions.click();await fits();await page.keyboard.press('Escape');
  assert.ok(await ms('body').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await page.locator('.qo-theme-toggle').click();await page.locator('[data-appearance-theme=dark]').click();
  assert.equal(await page.locator('html').getAttribute('data-qo-theme'),'dark');await styles.click();await fits();await page.keyboard.press('Escape');
  await ctx.close();await open();
  if(await ms('left').getAttribute('aria-expanded')==='false')await ms('left').click();
  for(const {snapshot,file} of records){
   await page.locator('[data-material-id="'+snapshot.id+'"]').click();await page.waitForFunction(id=>materialSession.doc.id===id&&!materialSession.busy,snapshot.id);
   assert.deepEqual(await doc(),snapshot);
   // Remove only this disposable test record so a successful import must recreate it.
   if(!await ms('delete').isVisible())await ms('right').click();await ms('delete').click();
   await page.waitForFunction(id=>!materialSession.busy&&!materialSession.rows.some(r=>r.id===id),snapshot.id);
   await page.locator('#material-file').setInputFiles(file);
   await page.waitForFunction(id=>materialSession.doc?.id===id&&!materialSession.busy,snapshot.id);
   assert.deepEqual(await doc(),snapshot);
  }
  assert.equal(await page.locator('[data-material-id]').count(),3);assert.deepEqual(errors,[]);
  console.log('PASS A–E: immediate typing, formula continuation, three timed chapters, clipboard paste, selected text and popovers, 4 viewport sizes, 3 file round trips and full profile restart');
 }finally{await ctx?.close();await fs.rm(profile,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
