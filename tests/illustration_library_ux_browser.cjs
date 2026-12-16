/* Owner acceptance: synthetic profile, all four interface areas. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const out=path.resolve('evidence/illustration-library-ux');
(async()=>{
 await fs.mkdir(out,{recursive:true});
 const bytes=await fs.readFile('Quantum-Office-Storage-Integration.html');
 const server=http.createServer((req,res)=>{if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(bytes);}else{res.writeHead(404);res.end();}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 // Playwright defaults to --hide-scrollbars in headless mode. Exercise actual
 // scrollbar hit targets and classic gutters, as in desktop WebView2.
 const browser=await chromium.launch({ignoreDefaultArgs:['--hide-scrollbars'],args:['--disable-features=OverlayScrollbar,OverlayScrollbars']});
 try{
  const c=await browser.newContext({viewport:{width:1600,height:1000}}),p=await c.newPage(),errors=[],metrics=[];
  p.setDefaultTimeout(20000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('http://127.0.0.1:'+server.address().port+'/');
  await p.waitForFunction(()=>typeof qwBankOpen==='function');
  await p.evaluate(async()=>{
   const r=await qwBankOpen();if((await r.getStatistics()).count)throw Error('Nonempty fixture');
   for(const [id,title] of [['ux-a','Равноускоренное движение'],['ux-b','Движение по окружности']]){
    const task=qwTask('graph');task.title=title;task.prompt='По графику зависимости скорости от времени найдите ускорение тела. Объясните решение.';task.graph.points=[{x:0,y:0},{x:4,y:6}];
    await r.createTask({id,subject:'physics',topic:'Механика',subtopic:'Кинематика',grade:'8',exam:'oge',task});
   }
   route('bank');
  });
  const selected='[data-bank-select="ux-a"]',view='[data-bank-view="ux-a"]';
  await p.locator(view).click();await p.locator('[data-bank-add="ux-a"]').waitFor();
  const nav=p.locator('.qw-bank-directory-shortcuts'),header=p.locator('.qw-bank-preview-toolbar'),panel=p.locator('[data-bank-class-operation]');
  const screen=async(label)=>p.screenshot({path:path.join(out,label+'.png')});
  async function theme(value){await p.evaluate(v=>{qoThemePreference=v;qoApplyAppearance();},value);}
  async function navigation(label){
   const b=await nav.locator('button').evaluateAll(xs=>xs.slice(0,3).map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};}));
   assert.equal(b.length,3);for(let i=1;i<3;i++){assert.ok(Math.abs(b[i].w-b[0].w)<1);assert.ok(Math.abs(b[i].h-b[0].h)<1);assert.ok(Math.abs(b[i].x-b[0].x)<1);assert.ok(b[i].y-b[i-1].y-b[i-1].h>=4&&b[i].y-b[i-1].y-b[i-1].h<=6);}
   await nav.screenshot({path:path.join(out,'01-sidebar-'+label+'.png')});
  }
  async function preview(label){
   const r=await header.evaluate(e=>{const rect=n=>{const b=n.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,right:b.right,bottom:b.bottom};};const m=e.querySelector('.qw-bank-preview-meta'),a=e.querySelector('.qw-bank-preview-actions');return {head:rect(e),meta:rect(m),actions:rect(a),buttons:[...a.querySelectorAll('button')].filter(n=>n.getClientRects().length).map(rect)};});
   assert.ok(r.buttons.length>=7,JSON.stringify(r));
   if(r.head.w>440){assert.ok(Math.abs(r.actions.y-r.meta.y)<=2,JSON.stringify(r));assert.ok(r.actions.x>=r.meta.right-1);}
   for(const b of r.buttons)assert.ok(b.x>=r.head.x-2&&b.right<=r.head.right+2,JSON.stringify({label,r,b}));
   await header.screenshot({path:path.join(out,'02-task-header-'+label+'.png')});metrics.push({label,header:r});
  }
  async function openClass(){
   if(!await p.locator(selected).isChecked())await p.locator(selected).check();
   await p.locator('.qw-bank-selection-menu summary').click();await p.locator('[data-qw-action=bank-classify]').click();await panel.waitFor();
  }
  async function classLayout(mode,label){
   await panel.locator('[data-class-mode]').selectOption(mode);
   const v=await panel.evaluate(e=>{const rect=n=>{const b=n.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,right:b.right,bottom:b.bottom};};return {panel:rect(e),groups:[...e.children].filter(n=>n.getClientRects().length).map(rect),controls:[...e.querySelectorAll('button,select,input:not([type=hidden])')].filter(n=>n.getClientRects().length).map(rect),tag:!e.querySelector('[data-tag-control]').hidden,grade:!e.querySelector('fieldset').hidden};});
   assert.equal(v.tag,['add','remove'].includes(mode));assert.equal(v.grade,mode==='grades');
   if(v.panel.w>=1300)assert.ok(v.groups.every(g=>Math.abs((g.y+g.h/2)-(v.groups[0].y+v.groups[0].h/2))<4),JSON.stringify({label,mode,v}));
   for(const b of v.controls)assert.ok(b.x>=v.panel.x-2&&b.right<=v.panel.right+2,JSON.stringify({label,mode,v,b}));
   await panel.screenshot({path:path.join(out,'03-classification-'+mode+'-'+label+'.png')});metrics.push({label,mode,classification:v});
  }
  for(const [width,height,size] of [[1600,1000,'wide'],[800,900,'narrow']]){
   await p.setViewportSize({width,height});
   for(const color of ['light','dark']){
    await theme(color);const label=size+'-'+color;
    await navigation(label);await preview(label);await openClass();
    for(const mode of ['add','remove','olympiad','grades'])await classLayout(mode,label);
    await panel.locator('[data-class-cancel]').click();await panel.waitFor({state:'hidden'});
   }
  }
  await p.setViewportSize({width:1600,height:1000});await theme('light');
  // Execute each operation, not just switch the visible form.
  for(const mode of ['add','remove','olympiad','grades']){
   await openClass();await panel.locator('[data-class-mode]').selectOption(mode);
   if(mode==='add'||mode==='remove'){const field=panel.locator('[data-tag-entry]');await field.fill('ux-test-tag');await field.press('Enter');}
   if(mode==='grades'){await panel.locator('fieldset input[value="9"]').check();await panel.locator('fieldset input[value="10"]').check();}
   await panel.locator('[data-class-apply]').click();await panel.waitFor({state:'hidden'});
   const row=await p.evaluate(async()=>(await (await qwBankOpen()).getTask('ux-a')));
   if(mode==='add')assert.ok(row.task.tags.includes('ux-test-tag'));
   if(mode==='remove')assert.ok(!(row.task.tags||[]).includes('ux-test-tag'));
   if(mode==='olympiad')assert.equal(row.task.olympiad,true);
   if(mode==='grades')assert.deepEqual(row.grade.split(',').map(Number).sort((a,b)=>a-b),[9,10]);
   await p.locator(view).waitFor();
  }
  // Existing preview actions still work: white paper, enlarged view and return.
  await p.locator(view).click();await p.locator('[data-bank-paper]').click();assert.equal(await p.locator('[data-bank-paper]').getAttribute('aria-pressed'),'true');
  await p.locator('[data-bank-paper]').click();await p.locator('[data-bank-enlarge]').click();await preview('expanded');await p.locator('[data-bank-enlarge]').click();
  // Save historical model, then reopen before changing viewport, theme, fullscreen or zoom.
  await p.evaluate(()=>qwOpenInk({id:'ux-a'}));
  const f=p.frameLocator('dialog.qw-ink-dialog iframe'),sheet=f.frameLocator('#publication'),layer=sheet.locator('.ink-layer').first();
  await layer.waitFor();await f.locator('#add').click();await sheet.locator('.ink-layer').nth(1).waitFor();
  await f.locator('#page').selectOption('0');
  await f.locator('#save').click();await f.locator('#message').filter({hasText:'Сохранена редакция 1'}).waitFor();
  const saved=await p.evaluate(async()=>{const r=await qwBankOpen(),x=await r.readInk('ux-a');return {task:await r.getTask('ux-a'),ink:x.ink};});
  const geo=async()=>sheet.locator('[data-ink-page="0"]').evaluate(el=>({width:el.offsetWidth,height:el.offsetHeight,viewBox:el.querySelector('.ink-layer').getAttribute('viewBox'),condition:[...el.querySelectorAll('.qw-page-content')].map(e=>[e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight])}));
  const physical=await geo();
  async function inkLayout(label){
   const x=await f.locator('#workspace').evaluate(e=>{
    const f=e.querySelector('#publication'),doc=f.contentDocument,root=doc.documentElement,r=f.getBoundingClientRect(),w=e.getBoundingClientRect(),panel=e.querySelector('#properties').getBoundingClientRect(),style=doc.defaultView.getComputedStyle(root,'::-webkit-scrollbar'),thumb=doc.defaultView.getComputedStyle(root,'::-webkit-scrollbar-thumb');
    return {rightGap:w.right-r.right,leftGap:r.left-w.left,panelGap:w.right-panel.right,gutter:f.clientWidth-root.clientWidth,scrollWidth:style.width,thumb:thumb.backgroundColor,track:doc.defaultView.getComputedStyle(root,'::-webkit-scrollbar-track').backgroundColor,theme:root.dataset.inkTheme,scrollHeight:root.scrollHeight,clientHeight:root.clientHeight,zoom:doc.body.style.zoom};
   });
   assert.ok(Math.abs(x.rightGap)<=1&&Math.abs(x.leftGap)<=1,JSON.stringify(x));
   assert.ok(x.panelGap>=24&&x.gutter>=10&&parseFloat(x.scrollWidth)>=14,JSON.stringify(x));
   assert.ok(x.scrollHeight>x.clientHeight,JSON.stringify(x));
   assert.deepEqual(await geo(),physical);
   await screen('04-ink-'+label);metrics.push({label,ink:x});
   return x;
  }
  for(const [width,height,size] of [[1600,1000,'wide'],[800,900,'narrow']]){
   await p.setViewportSize({width,height});
   for(const color of ['light','dark']){
    await theme(color);await sheet.locator('html').evaluate((el,color)=>new Promise((resolve,reject)=>{let n=0;const t=setInterval(()=>{if(el.dataset.inkTheme===color){clearInterval(t);resolve();}else if(++n>100){clearInterval(t);reject(Error('Ink theme not propagated'));}},20);}),color);
    await f.locator('#zoom').selectOption('1');await f.locator('#page').selectOption('0');
    const normal=await inkLayout(size+'-'+color);
    // Native scrollbar track is at the far-right edge; drag its actual thumb.
    const box=await f.locator('#publication').boundingBox();
    await sheet.locator('html').evaluate(el=>el.scrollTop=0);
    const y=box.y+Math.max(8,Math.min(40,box.height*normal.clientHeight/normal.scrollHeight/2));
    await p.mouse.move(box.x+box.width-7,y);await p.mouse.down();await p.mouse.move(box.x+box.width-7,y+Math.min(150,box.height/3),{steps:8});await p.mouse.up();
    assert.ok(await sheet.locator('html').evaluate(el=>el.scrollTop)>0,'Native scrollbar thumb did not scroll');
    await f.locator('#full').click();await f.locator('#full[aria-pressed=true]').waitFor();await inkLayout(size+'-'+color+'-fullscreen');
    await f.locator('#full').click();await f.locator('#full[aria-pressed=false]').waitFor();
   }
  }
  await p.setViewportSize({width:1600,height:1000});await f.locator('#dismiss').click();await f.locator('#dismiss').click();
  await f.locator('#zoom').selectOption('4');assert.equal(await sheet.locator('body').evaluate(e=>e.style.zoom),'4');
  await f.locator('#zoom').selectOption('1');await f.locator('#page').selectOption('0');
  const current=await p.evaluate(async()=>{const r=await qwBankOpen(),x=await r.readInk('ux-a');return {task:await r.getTask('ux-a'),ink:x.ink};});
  assert.deepEqual(current,saved);await p.evaluate(()=>QuantumOfficeInkHost.close());await p.locator('dialog.qw-ink-dialog').waitFor({state:'detached'});
  await p.evaluate(()=>qwOpenInk({id:'ux-a'}));await layer.waitFor();assert.deepEqual(await geo(),physical);
  await p.evaluate(()=>QuantumOfficeInkHost.close());
  assert.deepEqual(errors,[]);await fs.writeFile(path.join(out,'result.json'),JSON.stringify({status:'PASS',metrics,physical,classificationOperations:4,inkReopened:true,storedHistoryUnchanged:true},null,2));
  console.log('PASS owner UX: spacing, preview header, four classification operations, wide/narrow light/dark, Ink scrollbar drag, fullscreen, physical geometry and reopened manuscript');
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
