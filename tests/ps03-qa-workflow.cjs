/* Part of the independent full acceptance walk, optional QO_QA_FULL=1 in ps03-qa-word.cjs. */
const {fs,path,assert,hash,fresh,waitPaint,goPhoto}=require('./ps01-qa-harness.cjs');const {exportUI,visibleModel}=require('./ps01-qa-templates.cjs');
const click=(p,s)=>p.locator(s+':visible').first().click();
async function panel(p,name,group){
 const rail=p.locator('.qs-rail-btn[data-panel='+name+']:visible');if(await rail.getAttribute('aria-pressed')!=='true')await rail.click();if(group)await p.locator('[data-ps02-tab]:visible').selectOption(group);
}
async function dock(p,name){
 const dock=p.locator('[data-ps02-dock='+name+']:visible').first();if(await dock.getAttribute('aria-selected')!=='true'&&await dock.getAttribute('aria-expanded')!=='true')await dock.click();
}
async function shapeWalk(p,out,report){
 await click(p,'[data-ps-act=continue]');await p.locator('#qo-photo-canvas').waitFor({state:'visible'});await panel(p,'elements');await click(p,'[data-ps03-cat=fig]');await click(p,'[data-ps03-group=stars] [data-ps03-all=stars]');
 const card=p.locator('[data-ps02-card="shape-star-5"]:visible').first();await card.locator('[data-ps-element]').click();await p.waitForFunction(()=>qoPhotoStrokes.some(o=>o.psShape?.id==='shape-star-5'));
 let rays=p.locator('input[data-ps03-shape-param=rays]:visible');if(!await rays.count())await dock(p,'properties');await rays.fill('11');await rays.press('Tab');await p.waitForFunction(()=>qoPhotoStrokes.find(o=>o.psShape?.id==='shape-star-5').psShape.params.rays===11);
 const current=await p.evaluate(()=>({model:JSON.stringify(psCurrentPage()),history:qoPhotoHistory.length}));const star=card.locator('[data-ps02-star]');await star.click();assert.equal(await star.getAttribute('aria-pressed'),'true');assert.deepEqual(await p.evaluate(()=>({model:JSON.stringify(psCurrentPage()),history:qoPhotoHistory.length})),current);
 await click(p,'[data-ps02-scope=favorites]');assert.ok(await p.locator('[data-ps02-card="shape-star-5"]:visible').count());await p.screenshot({path:path.join(out,'01-star-favorite.png')});await click(p,'[data-ps-act=gallery]');report.steps.push('elements > shapes > stars > show all > place real shape, edit to 11 rays, favorite without a document undo step');
}
async function replaceAndTransport(b,p,out,report){
 const old=(await visibleModel(p)).strokes.find(s=>s.tool==='image');assert.ok(old,'replaceable image, not flat picture');
 await dock(p,'layers');await click(p,'[data-action=photo-select-layer][data-id="'+old.id+'"]');await dock(p,'properties');
 // No dependencies on local photos, external fixtures, fonts or external network.
 const data=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=640;c.height=480;const x=c.getContext('2d');const fill=x.createLinearGradient(0,0,640,480);fill.addColorStop(0,'#2d3747');fill.addColorStop(.58,'#425f57');fill.addColorStop(1,'#da9a69');x.fillStyle=fill;x.fillRect(0,0,640,480);x.fillStyle='#ffcf70';x.beginPath();x.arc(165,202,102,0,Math.PI*2);x.fill();x.fillStyle='#712d42';x.fillRect(110,312,404,21);return c.toDataURL('image/png');});const bytes=Buffer.from(data.split(',')[1],'base64');
 const chooser=p.waitForEvent('filechooser');await click(p,'[data-ps-act=replace]');await (await chooser).setFiles({name:'ps03-synthetic.png',mimeType:'image/png',buffer:bytes});
 await p.waitForFunction(({id,data})=>qoPhotoStrokes.some(o=>o.id===id&&o.src===data),{id:old.id,data});const changed=(await visibleModel(p)).strokes.find(s=>s.id===old.id);
 for(const k of ['id','w','h','mask','rotation'])assert.deepEqual(changed[k],old[k],k);assert.deepEqual(changed.points,old.points);await exportUI(p,'png',path.join(out,'designed.png'));
 await panel(p,'templates','mine');await click(p,'[data-ps-libcmd=save-page]');const m=p.locator('dialog.ps-dialog[open]');const name='PS03 · Проверка переноса';await m.locator('input[name=title]').fill(name);await m.locator('input[name=tags]').fill('физика, кофе');await m.locator('button[value=ok]').click();await p.waitForFunction(n=>psLibRows().some(x=>x.title===n),name);const id=await p.evaluate(n=>psLibRows().find(x=>x.title===n).id,name);
 await click(p,'[data-ps-libcmd=mine]');await click(p,'[data-ps-libcmd=details][data-ps-libid="'+id+'"]');await click(p,'[data-ps-libcmd=export-template][data-ps-libid="'+id+'"]');
 const exp=p.locator('dialog.ps-dialog[open]');await exp.locator('input[name=images]').check();const dw=p.waitForEvent('download');await exp.locator('button[value=ok]').click();const dl=await dw,templatePath=path.join(out,'coffee.qstemplate');await dl.saveAs(templatePath);
 const freshCtx=await fresh(b,{width:1366,height:820}),q=freshCtx.p;await goPhoto(q);await click(q,'[data-ps-act=continue]');await panel(q,'templates','mine');await click(q,'[data-ps-libcmd=mine]');const fc=q.waitForEvent('filechooser');await click(q,'[data-ps-libcmd=import-template]');await(await fc).setFiles(templatePath);
 await q.waitForFunction(n=>psLibRows().some(x=>x.title===n),name);if(await q.locator('dialog.ps-dialog[open]').count())await q.keyboard.press('Escape');await panel(q,'templates','mine');const imported=await q.evaluate(n=>psLibRows().find(x=>x.title===n).id,name);
 // PS04 personal-library cards use the same accessible preview/copy flow as stock
 // designs. PS03 opens the legacy card directly. In either case the actual
 // visible card is clicked and an independent editable project must be created.
 const current=await q.evaluate(()=>psCurrentProject().id),card=q.locator('[data-ps02-card="'+imported+'"]');
 await card.waitFor({state:'visible'});const preview=card.locator('[data-ps-template="'+imported+'"]');
 if(await preview.count()){
   await preview.click();const copy=q.locator('dialog[open] [value=copy]');await copy.waitFor({state:'visible'});
   assert.equal(await q.evaluate(()=>psCurrentProject().id),current,'opening preview must not switch the document');
   await copy.click();
 }else await card.locator('[data-ps-libcmd=open][data-ps-libid="'+imported+'"]').click();
 await q.waitForFunction(n=>psCurrentProject().name===n,name);assert.notEqual(await q.evaluate(()=>psCurrentProject().id),current,'template creates independent copy');await q.evaluate(()=>document.fonts.ready);await waitPaint(q);
 const restored=(await visibleModel(q)).strokes;assert.equal(restored.find(s=>s.tool==='image'&&s.id===old.id).src,data);assert.ok(restored.some(s=>s.runs?.some(v=>v.font==='Tektur'&&s.text.slice(v.start,v.end)==='кухне')));
 await exportUI(q,'png',path.join(out,'reopened-template.png'));assert.deepEqual(fs.readFileSync(path.join(out,'reopened-template.png')),fs.readFileSync(path.join(out,'designed.png')),'template copy exported PNG differs from source after photo substitution');
 const missing=await q.evaluate(async id=>{const original=await psLibGet(id),safe=JSON.stringify(original),r=structuredClone(original),page=r.payload.pages.find(p=>p.strokes.some(s=>s.runs?.some(v=>v.font==='Tektur'))),target=page.strokes.find(s=>s.runs?.some(v=>v.font==='Tektur'));const absent='PS03 Missing Run Only';target.runs.find(v=>v.font==='Tektur').font=absent;const info=await psLibPrepare(r,{allowMissing:true});let strict='',exportError='';try{await psLibPrepare(r);}catch(e){strict=e.message;}try{const d=psUnpackProject(r.payload);await psRenderPage(d.pages[0]);}catch(e){exportError=e.message;}return {missing:info.missing,noPreview:info.row.preview==='',strict,exportError,unaltered:JSON.stringify(await psLibGet(id))===safe};},imported);
 assert.deepEqual(missing.missing,['PS03 Missing Run Only']);assert.ok(missing.strict.includes('PS03 Missing Run Only'));assert.ok(missing.exportError.includes('PS03 Missing Run Only'));assert.equal(missing.noPreview,true);assert.equal(missing.unaltered,true);report.steps.push('missing run-only family named explicitly in template loader and blocked full export without overwriting original');
 await q.screenshot({path:path.join(out,'05-clean-template.png')});assert.deepEqual(freshCtx.errors,[]);assert.deepEqual(freshCtx.network,[]);await freshCtx.ctx.close();report.steps.push('real photo replaced keeping geometry, saved personal template, portable export with explicit photo consent; clean profile import reopens editable word + exact source photo; result PNG identical');
}
module.exports={shapeWalk,replaceAndTransport};
