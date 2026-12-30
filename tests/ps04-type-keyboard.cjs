/* C04 left-catalog RED. Open the real stock design and use real Tab/Shift+Tab/Escape/Enter. */
const {fs,path,assert,source,out,hash,launch,fresh,waitPaint,goPhoto}=require('./ps01-qa-harness.cjs');
const {at}=require('./ps01-qa-cover.cjs');
(async()=>{fs.mkdirSync(out,{recursive:true});const b=await launch(),report={sha:hash(fs.readFileSync(source)),engine:b.version()};const {p,ctx,errors,network}=await fresh(b,{width:1366,height:768});
try{
await goPhoto(p);
const kitchen=p.locator('[data-ps-template=kitchen]:visible');if(!await kitchen.count())await p.locator('[data-ps-gallery-search]:visible,[data-ps-query]:visible,.ps-home input[type=search]:visible').first().fill('Физика на кухне');
await kitchen.first().click();const dlg=p.locator('dialog[open]');if(await dlg.count())await dlg.getByRole('button',{name:/Открыть|Отдельный проект|Создать копию|Создать проект|Использовать/}).first().click();
await p.locator('#qo-photo-canvas').waitFor({state:'visible'});await p.evaluate(()=>document.fonts.ready);await waitPaint(p);
const title=await p.evaluate(()=>psCurrentPage().strokes.find(v=>v.tool==='text'&&/кухне/i.test(v.text)));const xy=await at(p,title,.25,.35);await p.mouse.click(xy.x,xy.y);
const rail=p.locator('.qs-rail-btn[data-panel=text]');if(await rail.getAttribute('aria-expanded')!=='true')await rail.click();await p.locator('[data-ps02-tab]:visible').selectOption('fonts');
const name='Pangolin',shelf=p.locator('.ps02-type-panel[data-kind=fonts]'),face=shelf.locator('[data-ps-type=face][data-type-value="'+name+'"]');
const state=()=>p.evaluate(id=>({look:ps02Look?.button?.dataset.typeValue||null,preview:!!ps02Look?.overlay,mode:ps02Look?.mode||null,focus:document.activeElement?.dataset.psType||null,focusName:document.activeElement?.dataset.typeValue||null,visibleFocus:document.activeElement?.matches(':focus-visible'),outline:getComputedStyle(document.getElementById('qo-photo-canvas')).opacity,id:qoPhotoObject()?.id||null,font:qoPhotoStrokes.find(o=>o.id===id)?.font,history:qoPhotoHistory.length,data:JSON.stringify(qoPhotoStrokes)}),title.id);
const tryLook=async(name)=>{await p.waitForFunction(n=>ps02Look?.button?.dataset.typeValue===n&&!!ps02Look.overlay,name,{timeout:3500}).catch(()=>{});await waitPaint(p);};
const observations=report.observations={};observations.baseline=await state();await face.hover();await tryLook(name);observations.pointer=await state();
await p.mouse.move(2,2);await waitPaint(p);observations.leave=await state();
await face.focus();await p.keyboard.press('Tab');await waitPaint(p);observations.star=await state();
await p.keyboard.press('Shift+Tab');await tryLook(name);observations.back=await state();
await p.screenshot({path:path.join(out,'left-keyboard-focus.png')});
await p.keyboard.press('Escape');await waitPaint(p);observations.escape=await state();
await p.screenshot({path:path.join(out,'left-keyboard-escape.png')});
await face.click();await waitPaint(p);observations.commit=await state();
assert.equal(observations.baseline.id,title.id);
assert.ok(observations.pointer.preview&&observations.pointer.mode==='pointer');
assert.ok(!observations.leave.preview);assert.equal(observations.star.focus,'star02');assert.ok(!observations.star.preview);
assert.equal(observations.back.focus,'face');assert.equal(observations.back.focusName,name);assert.ok(observations.back.visibleFocus);
assert.ok(observations.back.preview&&observations.back.mode==='key','Tab then Shift+Tab does not preview left catalog face');
for(const k of ['pointer','leave','star','back','escape']){assert.equal(observations[k].data,observations.baseline.data,k+' model changed');assert.equal(observations[k].history,observations.baseline.history,k+' history changed');}
assert.ok(!observations.escape.preview&&observations.escape.outline==='1');assert.equal(observations.escape.id,title.id,'Escape changed selected target');assert.equal(observations.escape.focus,'face');assert.equal(observations.escape.focusName,name);
assert.equal(observations.commit.font,name);assert.equal(observations.commit.history,observations.baseline.history+1);assert.equal(observations.commit.id,title.id);assert.ok(!observations.commit.preview);
await p.locator('[data-action=photo-undo]:visible').first().click();assert.equal((await state()).data,observations.baseline.data);
await p.locator('[data-action=photo-redo]:visible').first().click();assert.equal((await state()).data,observations.commit.data);
// Separate keyboard commit on another family, including Escape while a star has focus and no audition.
const current=await p.evaluate(id=>qoPhotoStrokes.find(o=>o.id===id),title.id);if((await state()).id!==title.id){const target=await at(p,current,.2,.3);await p.mouse.click(target.x,target.y);}
assert.equal((await state()).id,title.id);
const second='Amatic SC',face2=shelf.locator('[data-ps-type=face][data-type-value="'+second+'"]');
await p.mouse.move(2,2);await face2.scrollIntoViewIfNeeded();await face2.focus();await p.keyboard.press('Tab');await waitPaint(p);
observations.secondStar=await state();assert.equal(observations.secondStar.focus,'star02');assert.ok(!observations.secondStar.preview);await p.keyboard.press('Escape');await waitPaint(p);observations.starEscape=await state();assert.equal(observations.starEscape.id,title.id);assert.equal(observations.starEscape.history,observations.secondStar.history);
await p.keyboard.press('Shift+Tab');await tryLook(second);observations.secondLook=await state();assert.ok(observations.secondLook.preview&&observations.secondLook.mode==='key');
await p.keyboard.press('Enter');await waitPaint(p);observations.keyCommit=await state();assert.equal(observations.keyCommit.font,second);assert.equal(observations.keyCommit.history,observations.secondStar.history+1);assert.equal(observations.keyCommit.id,title.id);assert.ok(!observations.keyCommit.preview);
assert.deepEqual(errors,[]);assert.deepEqual(network,[]);report.pass=true;
}catch(e){report.error=e.stack;await p.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});console.error(e.message);process.exitCode=1;}finally{fs.writeFileSync(path.join(out,'left-keyboard.json'),JSON.stringify(report,null,2));await ctx.close();await b.close();console.log(JSON.stringify({pass:!!report.pass,error:report.error?.split('\n')[0]}));}})();
