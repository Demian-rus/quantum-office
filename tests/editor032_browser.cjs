const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),{chromium}=require('playwright');
(async()=>{
 const out='evidence/editor-032';fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch(),p=await b.newPage({offline:true,colorScheme:'light',viewport:{width:1480,height:970}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(4000);
 const l=s=>p.locator(s),click=s=>l(s).click(),key=k=>p.keyboard.press(k),shot=n=>p.screenshot({path:out+'/'+n+'.png'});
 const tab=k=>click('[data-bank-tab='+k+']'),fig=l('[data-bank-rich]:visible [data-edit-figure]'),menu=()=>click('[data-picture-settings]');
 const op=k=>click('[data-ill-action='+k+']'),apply=()=>click('[data-qw-action=visual-apply]');
 const pick=async(s,bytes)=>{const wait=p.waitForEvent('filechooser');await click(s);const f=await wait;
  if(bytes)await f.setFiles({name:'demo.png',mimeType:'image/png',buffer:Buffer.from(bytes,'base64')});
  else await f.setFiles([])};
 const img='[data-bank-visual=image]',live=l('[data-bank-live=comment]');
 try{
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  const images=await p.evaluate(async()=>{
   const r=await qwBankOpen(),task=qwTask('diagram');
   task.prompt='Сравните два графика зависимости скорости от времени. В каком случае ускорение больше?';
   task.diagram=['solidCube','solidSphere'].map((kind,i)=>({kind,x:35+i*310,y:15+i*135,x2:170+i*310,y2:150+i*135,label:'',solid:qwSolidDefaults(kind)}));
   await r.createTask({id:'demo',subject:'physics',task});route('bank');
   return [1,2].map(i=>{const c=document.createElement('canvas');c.width=600;c.height=i===1?320:270;
    const g=c.getContext('2d');g.fillStyle='#f3f7fa';g.fillRect(0,0,c.width,c.height);
    g.lineWidth=1;g.strokeStyle='#cedbe2';for(let x=65;x<=545;x+=40)for(let y=50;y<c.height-65;y+=40)g.strokeRect(x,y,40,40);
    g.strokeStyle='#122733';g.lineWidth=3;g.beginPath();g.moveTo(65,28);g.lineTo(65,c.height-50);g.lineTo(565,c.height-50);g.stroke();
    g.font='italic 24px Georgia';g.fillStyle='#122733';g.fillText('v, м/с',10,25);g.fillText('t, с',535,c.height-14);
    g.beginPath();g.moveTo(65,c.height-50);g.lineTo(525,c.height-50-(i===1?190:90));g.lineWidth=5;g.strokeStyle=i===1?'#126c54':'#265cb1';g.stroke();
    return c.toDataURL().split(',')[1]});
  });
  await click('[data-bank-edit=demo]');await tab('comment');await live.click();
  const top=()=>l('.qw-edit-scroll').evaluate(e=>e.getBoundingClientRect().top),start=await top();
  await pick(img);await l('#qw-bank-edit-image').dispatchEvent('cancel',{bubbles:true});assert.ok(await live.isVisible());
  await pick(img,images[0]);await fig.first().waitFor();await fig.first().click();
  assert.ok((await fig.first().boundingBox()).y-(await live.boundingBox()).y<40);
  assert.equal(await top(),start);await shot('toolbar');
  for(const width of [880,1100,1480]){
   await p.setViewportSize({width,height:970});
   const bar=l('.qw-ill-context');assert.ok(await bar.evaluate(e=>{const b=e.getBoundingClientRect();return e.scrollHeight<=e.clientHeight&&[...e.querySelectorAll(':scope > button,:scope > label input')].every(n=>{const r=n.getBoundingClientRect();return r.top>=b.top&&r.bottom<=b.bottom})}),'clipped at '+width);
  }
  await pick('[data-ill-action=replace]');await l('#qw-bank-edit-image').dispatchEvent('cancel',{bubbles:true});assert.equal(await fig.count(),1);
  await fig.first().click();await key('Delete');assert.equal(await fig.count(),0);await key('Control+z');assert.equal(await fig.count(),1);
  await key('Control+y');assert.equal(await fig.count(),0);await key('Control+z');await fig.first().click();await key('Backspace');assert.equal(await fig.count(),0);await key('Control+z');
  await live.locator('p').last().click();await p.keyboard.insertText('До рисункаПосле рисунка');await key('Home');for(let i=0;i<10;i++)await key('ArrowRight');
  await pick(img,images[1]);await fig.nth(1).waitFor();
  assert.deepEqual(await live.evaluate(e=>[...e.children].map(n=>n.dataset.inlineGallery??n.textContent).filter(Boolean)),['0','До рисунка','1','После рисунка']);
  await click('[data-bank-format=undo]');assert.equal(await fig.count(),1);assert.match(await live.innerText(),/До рисункаПосле рисунка/);
  await click('[data-bank-format=redo]');await fig.nth(1).click();await menu();await op('beside');
  for(let i=0;i<2;i++){await fig.nth(i).click();await menu();const caption=l('[data-ill-field=caption]');await caption.fill('Опыт '+(i+1)+'!');await caption.press('Backspace');await caption.press('Tab');}
  await fig.first().click();await menu();await l('[data-ill-field=rowAlign]').selectOption('flex-start');
  await menu();await l('[data-ill-field=rowGap]').fill('5');await key('Tab');
  await menu();await op('swap');assert.match(await fig.first().innerText(),/Опыт 2/);
  await menu();await op('swap');await menu();await op('stack');assert.ok((await fig.last().boundingBox()).y>(await fig.first().boundingBox()).y);
  await key('Control+z');if(!await l('.qw-gallery-row:visible').count())await click('[data-bank-format=undo]');
  assert.equal(await l('.qw-gallery-row:visible').count(),1);
  await fig.first().click();await op('close');await shot('row');
  // Compare relative geometry across editor, bank preview and print at different zoom levels.
  const layout=row=>row.evaluate(el=>{
   const width=el.getBoundingClientRect().width;
   const [a,b]=[...el.querySelectorAll('.qw-gallery-item')].map(n=>n.getBoundingClientRect());
   return [a.width,b.width,b.left-a.right,b.top-a.top].map(v=>Math.round(100*v/width));
  });
  const expected=await layout(l('.qw-gallery-row:visible'));
  assert.deepEqual(expected.slice(2),[5,0]);
  await click('.qw-author-library summary');await shot('styles');await click('.qw-author-library summary');
  await tab('prompt');await fig.first().click();await key('Delete');assert.equal(await fig.count(),0);await key('Control+z');
  await fig.first().click();await op('edit');await click('[data-object-select="0"]');await l('[data-object-select="1"]').click({modifiers:['Shift']});
  await click('[data-arrange=beside]');await l('#qw-canvas-frame').selectOption('ink');await shot('aligned');await apply();
  await click('[data-qw-action=bank-edit-save]');await l('[data-bank-edit=demo]').waitFor();
  await click('#qw-bank-preview .qw-bank-solution summary');
  assert.deepEqual(await layout(l('#qw-bank-preview .qw-gallery-row')),expected);
  await shot('preview');await p.reload();
  const task=await p.evaluate(async()=>(await (await qwBankOpen()).getTask('demo')).task);
  assert.equal(task.diagram[0].canvasFrame,'ink');assert.equal(task.illustrations.length,2);assert.equal(task.illustrations[0].rowGap,5);
  assert.deepEqual(task.illustrations.map(a=>a.caption),['Опыт 1','Опыт 2']);
  const html=await p.evaluate(task=>{const d=qwProject();d.tasks=[task];return qwPrintDocumentHTML(d,true,{format:'answers',keyMode:'detailed',includePrompt:true})},task);
  const paper=await b.newPage();await paper.setContent(html);await paper.evaluate(()=>window.qwPrintReady);
  assert.equal(await paper.evaluate(()=>window.__qwPrintError||''),'');
  const pair=paper.locator('.qw-gallery-row .qw-gallery-item');assert.equal(await pair.count(),2);
  assert.ok(Math.abs((await pair.first().boundingBox()).y-(await pair.last().boundingBox()).y)<1);
  assert.deepEqual(await layout(paper.locator('.qw-gallery-row')),expected);
  await paper.pdf({path:out+'/row.pdf',preferCSSPageSize:true,printBackground:true});
  assert.deepEqual(errors,[]);console.log('PASS cancellation, toolbar, keyboard, split, pair, alignment, persistence and print');
 }catch(e){console.error(errors);await shot('debug');throw e}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
