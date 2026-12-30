const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const out='evidence/formula-readability/',file=out+'Quantum-Office-FORMULA-QUALITY-01.2.html';
(async()=>{
 const b=await chromium.launch();
 const ctx=await b.newContext({offline:true,viewport:{width:1440,height:940}});
 const p=await ctx.newPage(),errors=[];p.setDefaultTimeout(7500);
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});p.on('dialog',d=>d.accept());
 const l=s=>p.locator(s),click=s=>l(s).click(),key=k=>p.keyboard.press(k);
 const shot=name=>p.screenshot({path:out+name+'.png'}),eq=l('.qw-equation-editor'),size=l('[data-eq-size]');
 const open=()=>l('[data-material-id]').filter({hasText:'Размер формул'}).first().click();
 const atoms=l('[data-ms-text] [data-qw-eq-size]:first-of-type'),first=atoms.first(),edit=async()=>{await first.locator('math').dblclick();await size.waitFor()};
 const idle=()=>p.waitForFunction(()=>!materialSession.pending&&!materialSession.dirty&&!materialSession.error);
 const value=()=>p.evaluate(()=>materialSession.doc.blocks[0].items[0].source);
 const apply=async()=>{await click('[data-eq-apply]');await eq.waitFor({state:'detached'});await idle()};
 try{
  await p.goto(pathToFileURL(path.resolve(file)).href);await open();await first.waitFor();await idle();
  assert.equal(await atoms.count(),20);await p.evaluate(()=>document.fonts.ready);
  await shot('Studio');
  const metrics=()=>atoms.evaluateAll(nodes=>nodes.map(el=>{
   const style=n=>getComputedStyle(n),font=n=>parseFloat(style(n).fontSize),math=el.querySelector('math'),rect=n=>n.getBoundingClientRect();
   const symbols=[...math.querySelectorAll('mi,mn,mtext')];
   const bars=[...math.querySelectorAll('mfrac')].map(f=>{
    const [a,b]=f.children,top=rect(a),bottom=rect(b);
    const glyphs=n=>[...n.querySelectorAll('mi,mn,mtext,mo')].map(rect);
    return {boxGap:bottom.top-top.bottom,inkBoxGap:Math.min(...glyphs(b).map(r=>r.top))-Math.max(...glyphs(a).map(r=>r.bottom)),font:font(f)};
   });
   const r=rect(math),container=rect(el.parentElement);
   return {size:+el.dataset.qwEqSize,mode:el.dataset.qwEqMode,font:font(math),base:font(el.parentElement),min:Math.min(...symbols.map(font)),height:r.height,room:Math.min(r.top-container.top,container.bottom-r.bottom),bars};
  }));
  const data=await metrics();console.log(JSON.stringify([data[0],data[2]]));
  fs.writeFileSync(out+'metrics.json',JSON.stringify(data,null,2));
  const [exp]=await Promise.all([p.waitForEvent('download'),l('[data-ms=export]').first().click()]);
  await exp.saveAs(out+'Readability.qmaterial');
  const print=await ctx.newPage();await print.setContent(await p.evaluate(()=>materialPrintHTML(materialSession.doc,false)));
  await print.evaluate(()=>document.fonts.ready);assert.equal(await print.locator('[data-qw-eq-size]:first-of-type').count(),20);
  await print.pdf({path:out+'Readability.pdf',format:'A4',printBackground:true});await print.close();
  await edit();await eq.screenshot({path:out+'Editor.png'});
  const [png]=await Promise.all([p.waitForEvent('download'),click('[data-eq-png]')]);await png.saveAs(out+'Tangent.png');
  await click('[data-eq-cancel]');
  for(const zoom of [75,100,150]){
   await click('.ms-view summary');await l('[data-ms=editor-zoom]').selectOption(String(zoom));await key('Escape');
   const m=await metrics();
   for(const [i,t] of m.entries()){
    assert.ok(Math.abs(t.font/t.base-t.size/100)<.01,'author size '+i);
    assert.ok(t.min>=t.font*.659,'minimum glyph '+i);
    assert.ok(t.room>=-1,'height follows formula '+i);
    for(const bar of t.bars){
     assert.ok(bar.boxGap>bar.font*.18*zoom/100,'bar space '+i);
     assert.ok(bar.inkBoxGap>bar.font*.32*zoom/100,'glyph separation '+i);
    }
    assert.ok(Math.abs(t.height/data[i].height-zoom/100)<.18,'zoom '+i);
   }
  }
  await click('.ms-view summary');await l('[data-ms=editor-zoom]').selectOption('100');await key('Escape');
  await click('.qo-theme-toggle');await click('[data-appearance-theme=dark]');await key('Escape');
  await shot('Studio-dark');assert.deepEqual(await metrics(),data,'theme does not change geometry');
  await edit();const original=await value();await click('[data-position=block]');await click('[data-eq-side=right]');
  await l('[data-eq-preset]').selectOption('150');await click('[data-step="1"]');assert.equal(await size.inputValue(),'175');
  await click('[data-step="-1"]');await l('[data-eq-zoom]').selectOption({label:'125%'});assert.equal(await size.inputValue(),'150');
  await eq.screenshot({path:out+'Editor-dark.png'});
  await click('[data-eq-cancel]');assert.equal(await value(),original);
  await edit();await size.fill('401');assert.ok(await l('[data-eq-apply]').isDisabled());
  await size.fill('137');await click('[data-position=block]');await click('[data-eq-side=right]');await click('[data-eq-default]');await apply();
  assert.match(await value(),/\[\[eq:137:right:3\]\]/);
  const modified=await value();
  const off=await first.evaluate(e=>e.getBoundingClientRect().right-e.querySelector('math').getBoundingClientRect().right);
  assert.ok(Math.abs(off)<2,'align right '+off);
  await p.reload();if(!await l('[data-ms-text]').count())await Promise.race([first.waitFor(),l('[data-material-id]').first().waitFor()]);
  if(!await l('[data-ms-text]').count())await open();
  await first.waitFor();assert.equal(await value(),modified);await edit();assert.equal(await size.inputValue(),'137');
  await click('[data-position=inline]');await apply();
  assert.equal((await value()).replace('137:inline','125:inline'),original);
  const text=l('[data-ms-text]').first();await text.click();await key('End');await l('[data-ms=insert-kind]').selectOption('formula');await click('[data-ms=insert]');
  await size.waitFor();assert.equal(await size.inputValue(),'137');await click('[data-eq-cancel]');
  await p.bringToFront();
  await p.waitForFunction(()=>!document.querySelector('.qw-equation-editor')&&document.hasFocus());
  await first.evaluate(e=>{e.closest('[data-ms-text]').focus();const r=document.createRange();r.selectNode(e);getSelection().removeAllRanges();getSelection().addRange(r)});
  await p.waitForFunction(()=>getSelection().rangeCount&&getSelection().getRangeAt(0).cloneContents().querySelector('[data-qw-eq-size="137"]'));
  await key('Control+c');
  await first.evaluate(e=>{const r=document.createRange();r.setStartAfter(e);r.collapse(true);getSelection().removeAllRanges();getSelection().addRange(r)});
  await key('Control+v');
  await p.waitForFunction(()=>document.querySelector('[data-ms-text]').querySelectorAll('[data-qw-eq-size="137"]').length===2);
  await idle();const pasted=await value();assert.equal(pasted.split('[[eq:137:inline:3]]').length,3);
  const id=await p.evaluate(()=>materialSession.doc.id);
  await click('[data-ms=to-catalog]');
  const row=l('.ms-catalog-row').filter({has:l('[data-material-id="'+id+'"]')});
  await row.locator('summary').click();await row.locator('[data-row-action=duplicate]').click();
  await p.waitForFunction(id=>materialSession.doc?.id&&materialSession.doc.id!==id,id);
  await idle();assert.equal(await value(),pasted);
  const raw=await p.evaluate(()=>materialMakeArchive());
  const archive=JSON.parse(raw);
  assert.deepEqual(archive.documents.filter(d=>d.title.includes('Размер формул')).map(d=>d.blocks[0].items[0].source),[pasted,pasted]);
  const duplicate=await p.evaluate(()=>materialSession.doc.id);
  // Restore straight into an empty production catalogue. Opening an arbitrary
  // seeded document first could replace the file input during its async mount.
  const fresh=await b.newPage({offline:true});
  fresh.setDefaultTimeout(7500);fresh.on('dialog',d=>d.accept());
  fresh.on('pageerror',e=>errors.push(e.message));
  await fresh.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  await fresh.locator('.global-bar [data-target=studio]').click();
  await fresh.locator('[data-ms=archive-file]').waitFor({state:'attached'});
  await fresh.waitForFunction(()=>!materialSession.busy&&materialSession.rows.length===0);
  await fresh.locator('[data-ms=archive-file]').setInputFiles({name:'Demo.qmcatalog',mimeType:'application/json',buffer:Buffer.from(raw)});
  await fresh.waitForFunction(n=>!materialSession.busy&&(materialSession.error||materialSession.rows.length===n),archive.documents.length);
  const restored=await fresh.evaluate(()=>materialStore('snapshot',{withDirectory:true}));
  assert.deepEqual(restored.directory.data,archive.directory);
  const ids=docs=>docs.map(d=>d.id).sort();
  assert.deepEqual(ids(restored.documents),ids(archive.documents));
  for(const d of archive.documents)assert.deepEqual(restored.documents.find(r=>r.id===d.id),d);
  assert.equal(await fresh.evaluate(async id=>(await materialStore('get',{id})).doc.blocks[0].items[0].source,duplicate),pasted);
  await fresh.close();
  console.log('PASS 20 formulas, 3 zoom levels, clipboard, duplicate, archive restore, defaults, cancellation, reload');

  assert.deepEqual(errors,[]);console.log('PASS FORMULA-QUALITY-01.2');
 }catch(e){console.log((await l('body').innerText()).slice(-220));await shot('Failure');throw e}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
