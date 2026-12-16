/* ILLUSTRATION-LIBRARY-02: actual production catalogue, isolated synthetic data. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),{seedIllustrationLibrary02}=require('./fixtures/illustration_library02_fixture.cjs');
const out=path.resolve('evidence/illustration-library02'),ready='#qo-illustration-library[data-il-ready=true]';
(async()=>{
 await fs.mkdir(out,{recursive:true});
 const bytes=await fs.readFile('Quantum-Office-Storage-Integration.html');
 const server=http.createServer((req,res)=>{if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(bytes);}else{res.writeHead(404);res.end();}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch();
 try{
  const c=await browser.newContext({viewport:{width:1600,height:1000}}),p=await c.newPage(),errors=[],metrics=[];
  p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('http://127.0.0.1:'+server.address().port+'/');
  await p.waitForFunction(()=>typeof qoIllustrationMount==='function');
  const docs=await p.evaluate(seedIllustrationLibrary02);assert.equal(docs.length,264);
  await p.evaluate(()=>{window.ilReads=0;window.ilActive=0;window.ilPeak=0;const read=qoIllustrationRead;qoIllustrationRead=async(...args)=>{window.ilReads++;window.ilPeak=Math.max(window.ilPeak,++window.ilActive);try{return await read(...args);}finally{window.ilActive--;}};route('illustrations');});
  const root=p.locator(ready),grid=root.locator('[data-il-grid]'),cards=root.locator('.qo-il-card');
  await root.waitFor();await p.locator('#qo-illustration-library[data-il-syncing=true]').waitFor({state:'detached'});
  assert.equal(await cards.count(),264);assert.equal(await root.locator('.qo-il-pages').count(),0);
  const loaded=async(target=grid)=>target.evaluate(el=>[...el.querySelectorAll('img')].filter(i=>i.complete&&i.naturalWidth>0).length);
  async function visibleReady(target){
   await target.evaluate(el=>new Promise((resolve,reject)=>{
    const start=Date.now();const tick=()=>{
     const r=el.getBoundingClientRect(),visible=[...el.querySelectorAll('.qo-il-preview')].filter(x=>{const b=x.getBoundingClientRect();return b.top<r.bottom&&b.bottom>r.top;});
     if(visible.length&&visible.every(x=>x.querySelector('img')?.complete&&x.querySelector('img')?.naturalWidth>0))resolve();
     else if(Date.now()-start>20000)reject(Error('Visible previews did not finish'));else requestAnimationFrame(tick);
    };tick();
   }));
  }
  await visibleReady(grid);
  const initial=await p.evaluate(()=>({reads:window.ilReads,peak:window.ilPeak}));assert.ok(initial.reads<80,JSON.stringify(initial));assert.ok(initial.peak<=3);
  assert.ok(await loaded()<80);
  const snap=async(name)=>p.screenshot({path:path.join(out,name+'.png')});
  async function layout(target,label){
   await visibleReady(target);
   const result=await target.evaluate(el=>{
    const rect=n=>{const b=n.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,right:b.right,bottom:b.bottom};};
    const r=rect(el);const cards=[...el.querySelectorAll('.qo-il-card')].filter(card=>{const b=rect(card);return b.bottom>r.y&&b.y<r.bottom;});
    return {grid:r,total:el.querySelectorAll('.qo-il-card').length,scroll:el.scrollHeight,viewport:el.clientHeight,horizontal:el.scrollWidth-el.clientWidth,cards:cards.map(card=>{
     const image=card.querySelector('img'),preview=card.querySelector('.qo-il-preview'),title=card.querySelector('strong'),ir=image&&rect(image);
     return {card:rect(card),preview:rect(preview),image:ir,title:rect(title),titleOverflow:title.scrollWidth-title.clientWidth,titleHeightOverflow:title.scrollHeight-title.clientHeight,actualRatio:image?.naturalWidth/image?.naturalHeight,menuVisible:!!card.querySelector('[data-il-menu]:not([hidden])')};
    })};
   });
   assert.ok(result.horizontal<=2,JSON.stringify(result));assert.ok(result.scroll>result.viewport);
   for(const x of result.cards){
    assert.ok(x.preview.w>=x.card.w-4&&x.preview.h>=x.preview.w*.75,JSON.stringify(x));
    assert.ok(x.titleOverflow<=1&&x.titleHeightOverflow<=1,JSON.stringify(x));assert.ok(x.image?.h>0&&x.image?.w>0);
    assert.ok(x.image.y>=x.preview.y&&x.image.bottom<=x.preview.bottom+1&&x.image.right<=x.preview.right+1);
    assert.ok(!x.menuVisible);
   }
   metrics.push({label,...result});await snap(label);
  }
  // Separate actual ink checks: cropping expands beyond canvas when labels do,
  // shrinks a full-frame compact figure, and leaves original model+hash untouched.
  const ink=await p.evaluate(async()=>{
   const models=[
    {kind:'diagram',model:qwValidateDiagram([{kind:'rect',x:230,y:140,x2:270,y2:175,label:'',canvasFrame:'full'},{kind:'arrow',x:250,y:140,x2:250,y2:85,label:'F'}])},
    {kind:'diagram',model:qwValidateDiagram([{kind:'text',x:503,y:156,x2:503,y2:156,label:'Подпись за краем холста',labelSize:28},{kind:'arrow',x:40,y:156,x2:500,y2:156,label:'v'}])},
    {kind:'diagram',model:qwValidateDiagram([{kind:'arrow',x:250,y:30,x2:250,y2:300,label:'v'}])},
    {kind:'graph',model:qwValidateGraph({...qwGraphDefault(),xlabel:'Время движения тела, с',ylabel:'Скорость движения, м/с',points:[{x:0,y:1},{x:4,y:6}]})}
   ];
   return models.map(item=>{
    const before=JSON.stringify(item.model),src=qoIllustrationPreview(item),host=document.createElement('div');host.className='qo-il-measure';host.innerHTML=decodeURIComponent(src.split(',')[1]);document.body.append(host);
    try{const svg=host.querySelector('svg'),v=svg.viewBox.baseVal,b=svg.getBBox();return {unchanged:before===JSON.stringify(item.model),box:[v.x,v.y,v.width,v.height],ink:[b.x,b.y,b.width,b.height],labels:[...svg.querySelectorAll('text')].length};}finally{host.remove();}
   });
  });
  assert.ok(ink.every(x=>x.unchanged&&x.labels>0));assert.ok(ink[0].box[2]<160&&ink[0].box[3]<180);assert.ok(ink[1].box[0]+ink[1].box[2]>520);assert.ok(ink[2].box[3]>ink[2].box[2]*2);
  for(const x of ink){const [x0,y0,w,h]=x.box,[ix,iy,iw,ih]=x.ink;assert.ok(ix>=x0-1&&iy>=y0-1&&ix+iw<=x0+w+1&&iy+ih<=y0+h+1,JSON.stringify(x));}
  await layout(grid,'01-wide-light');
  const setSize=async(value)=>root.locator('[data-il-size]').evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input',{bubbles:true}));},String(value));
  await setSize(4);await layout(grid,'02-large-light');
  await p.evaluate(()=>{qoThemePreference='dark';qoApplyAppearance();});await setSize(1);await layout(grid,'03-wide-dark');
  await p.setViewportSize({width:800,height:900});await layout(grid,'04-narrow-dark');
  await p.evaluate(()=>{qoThemePreference='light';qoApplyAppearance();});await layout(grid,'05-narrow-light');
  await p.setViewportSize({width:1440,height:960});
  await grid.evaluate(el=>el.scrollTop=el.scrollHeight);await visibleReady(grid);
  const last=await grid.locator('.qo-il-card').last().getAttribute('data-il-id');
  assert.equal(last,docs[0].id);assert.ok(await grid.locator('.qo-il-card').last().locator('img').count());
  await snap('06-end-of-catalogue');
  await root.locator('[data-il-search]').fill('Кинематика');await visibleReady(grid);assert.equal(await cards.count(),33);
  await root.locator('[data-il-kind]').selectOption('graph');
  await grid.evaluate(el=>el.scrollTop=el.scrollHeight/2);await visibleReady(grid);
  const onscreen=await grid.evaluate(el=>{const r=el.getBoundingClientRect();return [...el.querySelectorAll('.qo-il-card')].filter(c=>{const b=c.getBoundingClientRect();return b.top>=r.top&&b.bottom<=r.bottom;}).slice(0,2).map(c=>c.dataset.ilId);});
  assert.equal(onscreen.length,2);
  const pick=id=>root.locator('[data-il-id="'+id+'"]');
  for(const id of onscreen)await pick(id).locator('[data-il-select]').check();
  const context=()=>p.evaluate(()=>({top:document.querySelector('#qo-illustration-library [data-il-grid]').scrollTop,size:qoIllustrationView.size,query:qoIllustrationView.query,kind:qoIllustrationView.kind,selected:[...qoIllustrationView.selected]}));
  const saved=await context();assert.ok(saved.top>0);
  await pick(onscreen[0]).locator('[data-il-card=preview]').dblclick();await p.locator('#qw-visual-stage').waitFor();
  await p.locator('[data-qw-action=visual-cancel]').click();await visibleReady(grid);assert.deepEqual(await context(),saved);
  await pick(onscreen[1]).locator('[data-il-card=menu]').click();await snap('07-card-menu');
  await p.keyboard.press('Escape');assert.equal(await root.locator('[data-il-menu]:not([hidden])').count(),0);
  await pick(onscreen[1]).locator('[data-il-card=menu]').click();await pick(onscreen[1]).locator('[data-il-card=edit]').click();
  await p.locator('[data-graph-field=xlabel]').fill('Новое обозначение времени, с');
  await p.locator('[data-qw-action=visual-apply]').click();await p.locator('[data-il-save]').click();await p.locator('.qo-il-metadata').waitFor({state:'detached'});
  await visibleReady(grid);
  const reopened=await context();assert.deepEqual({...reopened,top:saved.top},saved);assert.ok(Math.abs(reopened.top-saved.top)<15,JSON.stringify({saved,reopened}));
  // Create from selection, then open the same catalogue as a picker, cancel and repeat.
  await root.locator('[data-il-action=use]').click();await p.locator('.qw-bank-edit-dialog').waitFor();
  await p.locator('.qw-bank-edit-dialog [data-bank-source]').click();await p.locator('.qw-bank-edit-dialog [data-bank-task-field=prompt]').fill('Синтетическое задание из двух рисунков');
  await p.locator('.qw-bank-edit-dialog [data-qw-action=bank-edit-save]').click();await p.locator('.qw-bank-edit-dialog').waitFor({state:'detached'});
  const row=await p.evaluate(async()=>{const r=await qwBankOpen();return (await r.listTasks({},{limit:100})).items.find(x=>x.task.prompt==='Синтетическое задание из двух рисунков');});
  assert.equal(row.task.illustrations.length,2);
  await p.evaluate(id=>qwBankEdit(id),row.id);await p.locator('.qw-bank-edit-dialog [data-bank-visual=library]').click();
  let picker=p.locator('.qo-il-picker'),pg=picker.locator('[data-il-grid]');await picker.locator('[data-il-ready=true]').waitFor();await visibleReady(pg);
  assert.equal(await picker.locator('.qo-il-card').count(),264);await layout(pg,'08-picker-light');
  await picker.locator('[data-il-action=cancel]').click();await picker.waitFor({state:'detached'});
  await p.locator('.qw-bank-edit-dialog [data-bank-visual=library]').click();picker=p.locator('.qo-il-picker');pg=picker.locator('[data-il-grid]');await picker.locator('[data-il-ready=true]').waitFor();
  await picker.locator('[data-il-search]').fill('Вертикальное движение');await visibleReady(pg);
  await picker.locator('.qo-il-card [data-il-select]').first().check();await picker.locator('[data-il-action=use]').click();await picker.waitFor({state:'detached'});
  await p.locator('.qw-bank-edit-dialog [data-qw-action=bank-edit-save]').click();await p.locator('.qw-bank-edit-dialog').waitFor({state:'detached'});
  const updated=await p.evaluate(async id=>(await (await qwBankOpen()).getTask(id)).task.illustrations.length,row.id);assert.equal(updated,3);
  assert.deepEqual(errors,[]);await fs.writeFile(path.join(out,'result.json'),JSON.stringify({status:'PASS',count:264,initial,ink,metrics,context:saved},null,2));
  console.log('PASS ILLUSTRATION-LIBRARY-02: 264 distinct scientific models; lazy previews, crop, themes, sizes, scroll, editor context, menu and picker.');
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
