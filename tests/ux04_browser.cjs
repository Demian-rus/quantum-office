const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const out=path.resolve(process.env.QO_UX04_OUT||'evidence/ux-04/run');
async function main(){
 fs.mkdirSync(out,{recursive:true});const dir=fs.mkdtempSync(path.join(os.tmpdir(),'studio-ux04-'));
 let ctx,p;const results=[],errors=[];
 const ms=k=>p.locator('[data-ms="'+k+'"]'),obj=id=>p.locator('[data-ms-object="'+id+'"]');
 const sample=id=>p.evaluate(id=>window.measureStudio(id),id);
 async function enter(resume=false){
  ctx=await chromium.launchPersistentContext(dir,{offline:true,viewport:{width:1600,height:900},permissions:['clipboard-read','clipboard-write']});p=ctx.pages()[0];
  p.setDefaultTimeout(6500);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  if(resume)await ms('outline').waitFor();
  else{await p.locator('.global-bar [data-target=studio]').click();await ms('list').waitFor();}
  await p.evaluate(()=>{window.measureStudio=id=>{
   const sc=document.querySelector('.ms-scroll'),box=sc?.getBoundingClientRect(),el=sc?.querySelector('[data-ms-object="'+id+'"]');
   const visible=sc&&[...sc.querySelectorAll('[data-ms-object]')].find(n=>n.getBoundingClientRect().bottom>box.top+4);
   const sel=getSelection(),text=(sel.anchorNode?.nodeType===1?sel.anchorNode:sel.anchorNode?.parentElement)?.closest('[data-ms-text]');
   return {scroll:sc?.scrollTop,visible:visible?.dataset.msObject,y:el?el.getBoundingClientRect().top-box.top:null,id,caret:text?{id:text.dataset.msText,range:qwLiveBookmark(text),length:sel.toString().length}:null};
  };});
 }
 async function measure(label,id,action,tolerance=3){
  const before=await sample(id);
  await p.evaluate(()=>{window.trace=[];const loop=()=>{const s=document.querySelector('.ms-scroll');if(s?.getBoundingClientRect().height)trace.push(s.scrollTop);window.traceFrame=requestAnimationFrame(loop);};loop();});
  await action();
  await p.waitForFunction(()=>!materialSession.dirty&&!materialSession.pending&&!materialSession.busy);
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const after=await sample(id),min=await p.evaluate(()=>{cancelAnimationFrame(traceFrame);return Math.min(...trace);});
  const row={label,before,after,min,delta:Math.round((after.y-before.y)*100)/100};results.push(row);
  fs.writeFileSync(path.join(out,'positions.json'),JSON.stringify(results,null,2));
  assert.ok(min>100,label+' jumped to '+min);if(tolerance!==null)assert.ok(Math.abs(row.delta)<=tolerance,label+' drift '+row.delta);
  return row;
 }
 async function locate(id){
  await obj(id).evaluate(n=>{const s=n.closest('.ms-scroll');s.scrollTop+=n.getBoundingClientRect().top-s.getBoundingClientRect().top-160;});
 }
 async function gap(id,kind){
  await obj(id).locator('+ .ms-gap summary').click();await obj(id).locator('+ .ms-gap [data-insert-here="'+kind+'"]').click();
 }
 const source=JSON.parse(fs.readFileSync('evidence/studio-02/lecture.qmaterial','utf8'));
 const script='ux04-script';
 try{
  await enter();
  await ms('new').click();await ms('new-title').fill('Репетиция');await ms('new-title').press('Enter');await ms('to-catalog').click();
  await p.evaluate(async({source,script})=>{
   const titles=['Что измеряет секундомер','Равновесие и амплитуда','Выбираем начало отсчёта','Одна полная фаза','План наблюдения','Запись серии','Сравнение измерений','Разбор графика','Погрешность времени','Обсуждение результата','Проверка единиц','Итоги опыта'];
   const d=materialNew('script');d.id=script;d.title='Эксперимент с маятником · съёмочный сценарий';d.tags=['практикум'];
   const assets=source.blocks.flatMap(b=>b.items);d.blocks=titles.map((title,i)=>{
    const b=materialBlock();b.id='s'+i;b.title=title;b.time=String(i).padStart(2,'0')+':00';b.collapsed=i===1;
    b.items=Array.from({length:6},(_,j)=>({id:'t'+i+'-'+j,kind:j===4?'quote':j===5?'note':'text',source:('Мы отмечаем полные колебания, записываем время серии и проверяем число периодов. ').repeat(j===2?22:3)+' Раздел '+(i+1)+'.'}));
    if(i===6){b.items.push({...structuredClone(assets.find(x=>x.kind==='image')),id:'picture'});b.items.push({...structuredClone(assets.find(x=>x.kind==='graph')),id:'graph'});}
    if(i===8)b.items[1].source+=' Формула: \\(T=t/N\\).';return b;
   });
   const docs=Array.from({length:52},(_,i)=>{const x=materialNew(i%2?'mini':'script');x.title=titles[i%titles.length]+' · '+['Маятник','Пружина','Тележка','Свободное падение','Наклонная плоскость'][Math.floor(i/titles.length)];x.tags=['практикум'];return x;});
   await materialStore('restore',{documents:[...docs,d]});materialSession.rows=await materialStore('list');materialCatalog();
  },{source,script});
  await ms('search').fill('практикум');await ms('filter').selectOption('script');await ms('sort').selectOption('title');
  await ms('filter').selectOption('');await p.screenshot({path:path.join(out,'catalog.png')});await ms('filter').selectOption('script');
  const row=p.locator('[data-material-id="'+script+'"]');await row.scrollIntoViewIfNeeded();
  const listTop=await ms('list').evaluate(n=>n.scrollTop);assert.ok(listTop>100);await row.click();await ms('outline').waitFor();
  assert.equal(await p.locator('[data-material-id]').count(),0);assert.equal(await p.locator('[data-outline-id]').count(),12);
  await p.locator('[data-outline-id=s6]').click();const id='t6-1',text=obj(id).locator('[data-ms-text]');await locate(id);
  await text.evaluate(n=>{n.focus({preventScroll:true});const r=document.createRange();r.setStart(n.querySelector('p').firstChild,12);r.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(r);});
  await measure('typing',id,()=>p.keyboard.type('123'));
  await measure('enter',id,()=>p.keyboard.press('Enter'));await measure('backspace',id,()=>p.keyboard.press('Backspace'));
  await measure('paste',id,async()=>{await p.evaluate(()=>navigator.clipboard.writeText('Время серии'));await p.keyboard.press('Control+v');});
  await text.evaluate(n=>{qwLiveRestore(n,null);const s=getSelection(),r=document.createRange();r.selectNodeContents(n);s.removeAllRanges();s.addRange(r);n.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));});
  const fmt=await measure('bold selection',id,()=>ms('bold').click());assert.ok(fmt.before.caret.length>100);assert.equal(fmt.after.caret.length,fmt.before.caret.length);
  await measure('point size',id,async()=>{await ms('size').fill('14');await ms('size').press('Tab');});
  await measure('font',id,()=>ms('font').selectOption('georgia'));
  await measure('collapse above',id,()=>p.evaluate(()=>materialBlockOperation(materialSession.doc.blocks[2],'collapse')));
  await measure('expand above',id,()=>p.evaluate(()=>materialBlockOperation(materialSession.doc.blocks[2],'collapse')));
  await measure('delete section above',id,()=>p.evaluate(()=>materialBlockOperation(materialSession.doc.blocks[2],'delete')));
  await measure('undo section deletion',id,()=>ms('undo').click());
  await measure('redo section deletion',id,()=>ms('redo').click());
  const undo=await measure('undo again',id,()=>ms('undo').click());assert.equal(undo.after.caret?.length,fmt.before.caret.length);
  const outlineRow=p.locator('.ms-outline-row').filter({has:p.locator('[data-outline-id=s2]')});
  async function sectionCommand(row,key){await row.locator('summary').click();await row.locator('[data-outline-action="'+key+'"]').click();}
  await measure('duplicate section above',id,()=>sectionCommand(outlineRow,'duplicate'));
  await measure('move section above',id,()=>sectionCommand(outlineRow,'down'));
  await measure('undo movement',id,()=>ms('undo').click());
  await measure('undo duplication',id,()=>ms('undo').click());
  await obj(id).locator('+ .ms-gap summary').hover();await p.screenshot({path:path.join(out,'insert.png')});
  for(const [label,object] of [['note','t6-4'],['image','picture']]){
   const lane=obj(object).locator('+ .ms-gap');await lane.scrollIntoViewIfNeeded();
   const metrics=()=>lane.evaluate(n=>({y:n.getBoundingClientRect().y,height:n.offsetHeight,scroll:n.closest('.ms-scroll').scrollTop}));
   const before=await metrics();await lane.locator('summary').hover();assert.deepEqual(await metrics(),before);assert.equal(before.height,24);
   await p.screenshot({path:path.join(out,'long-'+label+'.png')});
  }
  await locate(id);
  await measure('formula between blocks',id,async()=>{await gap(id,'formula');await p.locator('[data-eq-code] summary').click();await p.locator('[data-eq-code] textarea').fill('T=t/N');await p.locator('[data-eq-apply]').click();});
  const inserted=await p.evaluate(id=>{const l=materialObjectLocation(id);return l.block.items[l.index+1];},id);assert.match(inserted.source,/T=t\/N/);
  await measure('remove formula block',id,async()=>{const w=obj(inserted.id);await w.locator('.ms-object-menu summary').click();await w.locator('[data-ms-object-action=remove]').click();});
  await measure('properties',id,()=>ms('right').click(),null);
  await measure('close properties',id,()=>ms('right').click(),null);
  await locate('picture');await measure('apply illustration','picture',async()=>{
   await obj('picture').locator('figure').dblclick({position:{x:35,y:35}});const e=p.locator('.ms-illustration');await e.locator('[data-ie=size]').filter({hasText:'px'}).waitFor();await e.locator('[data-ie=ratio]').selectOption('1');await e.locator('[data-ie=apply]').click();
  },3);
  const width=p.locator('[data-img=width]');await measure('resize image','picture',async()=>{await width.fill('56');await width.press('Tab');});
  await locate('graph');await obj('graph').locator('figure').click({position:{x:25,y:25}});
  await measure('graph editor','graph',async()=>{await p.locator('[data-science=edit]').click();await p.locator('[data-graph-field=xmax]').fill('12');await p.locator('[data-graph-field=xmax]').dispatchEvent('change');await p.locator('[data-qw-action=visual-apply]').click();});
  assert.equal(await p.evaluate(()=>materialObjectLocation('graph').item.model.xmax),12);
  const gapId='t7-1';await locate(gapId);
  await measure('image between blocks',gapId,async()=>{const chooser=p.waitForEvent('filechooser');await gap(gapId,'image');await (await chooser).setFiles(path.resolve('evidence/studio-02/pendulum-annotated.png'));});
  const insertedImage=await p.evaluate(id=>{const l=materialObjectLocation(id);return l.block.items[l.index+1];},gapId);assert.equal(insertedImage.kind,'image');
  await measure('delete image',gapId,async()=>{const w=obj(insertedImage.id);await w.locator('.ms-object-menu summary').click();await w.locator('[data-ms-object-action=remove]').click();},null);
  await locate(gapId);
  const move=obj('t7-0');await measure('move object above text',gapId,async()=>{await move.locator('.ms-object-menu summary').click();await move.locator('[data-ms-object-action=up]').click();},3);
  await locate('t7-3');await p.waitForFunction(()=>materialControl('outline').querySelector('[aria-current=location]').dataset.outlineId==='s7');
  await measure('reading and back',gapId,async()=>{await ms('read').click();await ms('back').click();});
  await p.screenshot({path:path.join(out,'editor.png')});
  const at=await sample(gapId);await ms('to-catalog').click();assert.equal(await ms('search').inputValue(),'практикум');assert.equal(await ms('filter').inputValue(),'script');assert.equal(await ms('sort').inputValue(),'title');assert.ok(Math.abs(await ms('list').evaluate(n=>n.scrollTop)-listTop)<2);
  await row.click();await ms('outline').waitFor();assert.ok(Math.abs((await sample(gapId)).y-at.y)<4);
  await p.locator('[data-outline-id=s8]').click();await p.locator('[data-outline-add]').click();const newTitle=p.locator('[data-block=title]:focus');await newTitle.fill('Дополнительный дубль');
  await p.keyboard.press('Tab');const current=await p.evaluate(()=>materialObjectLocation(materialSession.active).block.id);
  await p.locator('[data-section="'+current+'"] [data-ms-text]').fill('Остановить секундомер.');
  await p.evaluate(()=>materialFlush());const saved=await p.evaluate(()=>structuredClone(materialSession.doc));
  const closed=p.waitForEvent('close');await p.close({runBeforeUnload:true});await closed;
  await ctx.close();await enter(true);assert.deepEqual(await p.evaluate(()=>structuredClone(materialSession.doc)),saved);
  assert.deepEqual(errors,[]);console.log('PASS',results.length,'measured edits, separate catalog, insertion, persistence after process restart');
 }finally{await ctx?.close();fs.rmSync(dir,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
