const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),{chromium}=require('playwright');
(async()=>{
 const out='evidence/science-022';fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch(),p=await b.newPage({offline:true,colorScheme:'light',viewport:{width:1640,height:1000}});
 p.setDefaultTimeout(5500);const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
 const l=s=>p.locator(s),click=s=>l(s).click(),stage=l('#qw-visual-stage svg'),shot=n=>p.screenshot({path:out+'/'+n+'.png'});
 const select=i=>click('[data-object-select="'+i+'"]'),apply=()=>click('[data-qw-action=visual-apply]');
 const set=async(s,v)=>{await l(s).fill(String(v));await l(s).press('Tab')};
 const input=k=>'[data-solid='+k+']',num=async k=>Number(await l(input(k)).inputValue());
 const at=(x,y)=>stage.evaluate((s,[x,y])=>{const v=new DOMPoint(x,y).matrixTransform(s.getScreenCTM());return [v.x,v.y]},[x,y]);
 const drag=async(a,b,check)=>{await p.mouse.move(...a);await p.mouse.down();await p.mouse.move(...b,{steps:9});if(check)await check();await p.mouse.up()};
 const handle=async(k,dx,dy)=>{
  const h=await l('[data-view-handle='+k+']').boundingBox(),x=h.x+h.width/2,y=h.y+h.height/2,before=await num(k);
  await drag([x,y],[x+dx,y+dy],async()=>assert.notEqual(await num(k),before));
 };
 const studio=()=>click('.global-bar [data-target=studio]'),figure=l('.ms-diagram-object figure');
 const edit=async()=>{await click('[data-bank-live-figure] figure');await click('[data-ill-action=edit]');await stage.waitFor()};
 try{
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);await studio();
  const {doc,kinds}=await p.evaluate(()=>{
   const doc=materialNew('lecture');doc.title='Стереометрия';
   doc.blocks=[{...materialBlock(),title:'Многогранники и тела вращения',items:[{id:materialId(),kind:'diagram',width:96,align:'center',caption:'',model:[]}]}];
   return {doc,kinds:Object.keys(QW_SOLIDS)};
  });
  await l('#material-file').setInputFiles({name:'demo.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
  await figure.dblclick();await l('#qw-snap-geometry').uncheck();
  for(const [i,k] of kinds.entries()){
   const x=65+i%4*130,y=54+106*Math.floor(i/4),r=[49,52,52,52,51,40,51,51,52,52,52,42][i];
   await click('[data-tool='+k+']');await drag(await at(x-r,y-r),await at(x+r,y+r));
   await set('[data-style=width]',1.5);
   assert.equal(await stage.locator('[data-qw-object]').count(),i+1);
  }
  await l('[data-tool=solidCube]').evaluate(e=>e.closest('details').scrollIntoView({block:'center'}));
  await p.mouse.click(...await at(5,5));assert.equal(await l('[data-view-handle]').count(),0);
  await shot('all-12');await apply();await p.evaluate(()=>materialFlush());
  const read=()=>p.evaluate(()=>materialSession.doc.blocks[0].items[0].model);
  const model=await read();assert.deepEqual(model.map(o=>o.kind),kinds);
  await p.reload();await studio();await click('[data-material-id="'+doc.id+'"]');await figure.waitFor();assert.deepEqual(await read(),model);
  await figure.click();
  for(const format of ['svg','transparent']){
   await l('.ms-science-actions select').selectOption(format);
   const dl=p.waitForEvent('download');await click('[data-science=export]');
   await (await dl).saveAs(out+'/solids.'+(format==='svg'?'svg':'png'));
  }
  const svg=fs.readFileSync(out+'/solids.svg','utf8');assert.doesNotMatch(svg,/data-view-handle|data-rotation-handle|data-solid-resize|<image/);
  assert.match(svg,/background:\s*transparent/);assert.equal((svg.match(/data-qw-label-owner=/g)||[]).length,12);
  await p.evaluate(async model=>{
   const r=await qwBankOpen();
   for(const id of ['all','view']){
    const task=qwTask('diagram');task.prompt=id==='all'?'Назовите двенадцать тел на рисунке. Укажите правильные призмы и тела вращения.':'Рассмотрите усечённую пирамиду.';
    task.position='below';task.figureWidthMode='manual';task.figureWidth=470;
    task.diagram=id==='all'?model:[{...model[9],canvasFrame:'ink',x:138,y:38,x2:382,y2:282,style:{width:2}}];
    await r.createTask({id,subject:'geometry',grade:'10',topic:'Стереометрия',task});
   }
   route('bank');
  },model);
  await click('[data-bank-view=view]');await click('[data-bank-edit=view]');await edit();await select(0);await l('#qw-snap-geometry').uncheck();
  await l('[data-tool=solidCube]').evaluate(e=>e.closest('details').scrollIntoView({block:'center'}));
  await l('#qw-visual-properties').evaluate(e=>e.scrollTop=0);
  const edges=()=>stage.locator('[data-qw-object] path').evaluateAll(ns=>ns.map(n=>n.outerHTML));
  const before=await edges();await shot('handles');
  await handle('azimuth',-146,0);assert.equal(await num('azimuth'),-45);assert.notDeepEqual(await edges(),before);
  await click('#qw-visual-undo');await select(0);assert.deepEqual(await edges(),before);
  await click('#qw-visual-redo');await select(0);assert.equal(await num('azimuth'),-45);
  await handle('elevation',0,110);assert.equal(await num('elevation'),-35);
  await shot('below');await handle('elevation',0,-214);assert.equal(await num('elevation'),72);
  await shot('above');await apply();await click('[data-qw-action=bank-edit-save]');await l('[data-bank-edit=view]').waitFor();
  await p.reload();await p.evaluate(()=>route('bank'));
  const saved=await p.evaluate(async()=>(await (await qwBankOpen()).getTask('view')).task.diagram[0]);
  assert.equal(saved.solid.elevation,72);assert.equal(saved.solid.azimuth,-45);
  assert.deepEqual([saved.x,saved.y,saved.x2,saved.y2,saved.solid.side,saved.solid.topSide,saved.solid.height],[138,38,382,282,5,2.5,4]);
  await click('[data-bank-view=all]');await click('[data-bank-add=all]');await p.waitForFunction(()=>qwDoc.tasks.at(-1)?.source?.id==='all');
  await edit();await select(10);await set(input('topRadius'),1.4);await apply();
  await p.waitForFunction(()=>qwDoc.tasks.at(-1).diagram[10].solid.topRadius===1.4);
  assert.deepEqual(await p.evaluate(async()=>(await (await qwBankOpen()).getTask('all')).task.diagram),model);
  for(const orientation of ['portrait','landscape']){
   const html=await p.evaluate(orientation=>qwPrintDocumentHTML({...qwDoc,layout:'booklet',printSettings:{...qwPrintSettings(),orientation,profile:'exam'}},false,{format:'booklet'}),orientation);
   const paper=await b.newPage({offline:true});await paper.setContent(html);await paper.evaluate(()=>window.qwPrintReady);
   assert.equal(await paper.evaluate(()=>window.__qwPrintError||''),'');
   assert.equal(await paper.locator('figure [data-qw-label-owner]').count(),12);
   assert.equal(await paper.locator('[data-view-handle],[data-solid-resize],[data-rotation-handle]').count(),0);
   await paper.pdf({path:out+'/'+orientation+'.pdf',preferCSSPageSize:true,printBackground:true});await paper.close();
  }
  // Exercise the actual prior offline reader. A file containing an unknown shape must be rejected as a whole.
  const prev=path.join(out,'previous.html');
  fs.writeFileSync(prev,require('child_process').execFileSync('git',['show','f604038:Quantum-Office.html'],{maxBuffer:16000000}));
  await p.goto(pathToFileURL(path.resolve(prev)).href);
  assert.deepEqual(await p.evaluate(({model,doc})=>{
   const task=qwTask('diagram');task.diagram=model;const work=qwProject();work.tasks=[task];doc.blocks[0].items[0].model=model;
   return [()=>qwValidate(work),()=>materialValidate(doc)].map(fn=>{try{fn();return false}catch(e){return /Неизвестная фигура/.test(e.message)}});
  },{model,doc}),[true,true]);
  assert.deepEqual(errors,[]);console.log('PASS twelve tools, Studio, bank, builder, dragging, undo/redo, exports, incompatible old reader');
 }catch(e){console.error(errors);await shot('debug');throw e}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
