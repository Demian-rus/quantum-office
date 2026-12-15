const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),{chromium}=require('playwright');
(async()=>{
 const html=await fs.readFile('Quantum-Office-Archive-Trial.html'),server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const browser=await chromium.launch();
 const out='evidence/storage-trial-practical';await fs.mkdir(out,{recursive:true});
 try{
  const p=await browser.newPage({viewport:{width:1450,height:1000}});p.on('pageerror',e=>console.error('PAGEERROR',e.message));p.on('console',m=>{if(m.type()==='error')console.error('CONSOLE',m.text());});await p.goto('http://127.0.0.1:'+server.address().port);
  const token='W'.repeat(900),paragraph='Обычный длинный абзац с сохранением слов и пробелов. '.repeat(28);
  const task=await p.evaluate(({token,paragraph})=>{const t=qwTask('diagram');t.prompt=token+'\n\n'+paragraph+'\n\nФормула: \\(\\frac{a+b}{c}=x^2\\).\n\n| A | B |\n| --- | --- |\n| 12 | 34 |';t.answer='42';t.comment='Решение: '+token;t.diagram=[{kind:'line',x:80,y:120,x2:340,y2:180,label:'L'}];return t;},{token,paragraph});
  for(const teacher of [false,true]){
   const markup=await p.evaluate(({task,teacher})=>qwPrintDocumentHTML({...qwProject(),layout:'booklet',tasks:[task]},teacher,{format:'booklet'}),{task,teacher});
   const preview=await browser.newPage({viewport:{width:1000,height:1200}});await preview.setContent(markup);await preview.waitForFunction(()=>document.body.dataset.qwLayoutReady==='true');
   for(const media of ['screen','print']){
    await preview.emulateMedia({media});const actual=await preview.evaluate(()=>{
     const sections=[...document.querySelectorAll('.qw-page-content .qw-print-section')];let letters=0,math=0,figures=0,tables=0,overflow=[];
     for(const section of sections){const bounds=section.closest('.qw-page-content').getBoundingClientRect();const walker=document.createTreeWalker(section,NodeFilter.SHOW_TEXT);while(walker.nextNode()){const n=walker.currentNode;if(n.parentElement.closest('svg'))continue;letters+=(n.textContent.match(/W/g)||[]).length;const range=document.createRange();range.selectNodeContents(n);for(const rect of range.getClientRects())if(rect.width&&rect.height&&(rect.left<bounds.left-1||rect.right>bounds.right+1||rect.bottom>bounds.bottom+1))overflow.push({text:n.textContent.slice(0,30),left:rect.left,right:rect.right,bounds:[bounds.left,bounds.right]});}math+=section.querySelectorAll('math').length;figures+=section.querySelectorAll('figure svg').length;tables+=section.querySelectorAll('table').length;}
     return {letters,math,figures,tables,overflow};
    });
    assert.ok(actual.letters===900||teacher&&actual.letters===1800,JSON.stringify(actual));assert.ok(actual.math&&actual.figures&&actual.tables,JSON.stringify(actual));assert.deepEqual(actual.overflow,[],JSON.stringify(actual.overflow));
   }
   await preview.emulateMedia({media:'screen'});await preview.screenshot({path:out+'/layout-'+(teacher?'teacher':'student')+'.png',fullPage:true});await preview.pdf({path:out+'/layout-'+(teacher?'teacher':'student')+'.pdf',preferCSSPageSize:true,printBackground:true});await preview.close();
  }
  await p.evaluate(async task=>{route('work');await qwBankRepository.open();await qwBankRepository.createTask({id:'trial-long-text',subject:'physics',task});await qwBank();},task);
  const menu=p.locator('.qw-bank-operations').filter({hasText:'Файлы и данные'});await menu.locator('summary').first().click();
  assert.equal(await menu.locator(':scope>div>button').count(),3);await menu.locator('[data-qw-action=bank-copies]').click();
  const copies=p.locator('.qw-bank-copies-dialog');await copies.waitFor();assert.equal(await copies.locator('.qw-copies-primary button').count(),3);assert.equal(await copies.locator('[data-qw-action=bank-zip-verify]').isVisible(),false);await p.screenshot({path:out+'/backup-dialog.png'});await copies.locator('[data-copies-done]').click();
  await p.evaluate(()=>qwBankEdit('trial-long-text',null,{},null,'comment'));
  const ink=p.frameLocator('.qw-ink-embedded iframe');const paper=ink.frameLocator('#publication');try{await paper.locator('.ink-layer').first().waitFor();}catch(e){await p.screenshot({path:out+'/ink-failure.png'});console.error(await p.locator('#qw-bank-edit-error').textContent().catch(()=>''));for(const frame of p.frames())console.error('FRAME',frame.url(),(await frame.locator('body').innerText().catch(()=>'' )).slice(0,2000));throw e;}
  const measured=await p.evaluate(async()=>{const snapshot=await QuantumOfficeInkHost.captureRecovery();return snapshot.record.layout;});
  assert.ok(measured.length&&measured.every(page=>page.lines.every(line=>line[0]>=-.5&&line[0]+line[2]<=202.5)),JSON.stringify(measured.map(p=>p.lines.filter(l=>l[0]+l[2]>202.5))));
  await p.screenshot({path:out+'/ink-long-text.png'});
  const historical=await ink.locator('html').evaluate(async el=>{
   const w=el.ownerDocument.defaultView,source=w.InkContract.condition({...w.parent.QuantumOfficeInkHost.office.qwTask('short'),prompt:'Старое условие. Найдите скорость.'});
   const proof=await w.InkPublisher.prepared(source,null,2);const reopened=await w.InkPublisher.prepared(source,proof.layout);return {profile:reopened.profile,same:JSON.stringify(proof.layout.map(p=>[p.cssHash,p.boxes,p.lines]))===JSON.stringify(reopened.layout.map(p=>[p.cssHash,p.boxes,p.lines]))};
  });
  assert.deepEqual(historical,{profile:2,same:true});
  await p.locator('[data-bank-tab=prompt]').click();
  const figure=p.locator('[data-bank-rich=prompt] [data-edit-figure]').first();await figure.scrollIntoViewIfNeeded();
  await figure.click();assert.equal(await p.locator('.qw-visual-dialog').count(),0,'single click only selects');
  await p.waitForTimeout(500);await figure.dblclick();const stage=p.locator('#qw-visual-stage svg');await stage.waitFor();
  assert.ok(await stage.locator('[data-qw-object="0"] line').count(),'original diagram model opened');
  const at=async(x,y)=>stage.evaluate((svg,pt)=>{const a=new DOMPoint(pt.x,pt.y).matrixTransform(svg.getScreenCTM());return {x:a.x,y:a.y};},{x,y});
  const clickAt=async(x,y)=>{const q=await at(x,y);await p.mouse.click(q.x,q.y);};
  await p.locator('[data-tool=angleArc]').click();await clickAt(40,250);const middle=await at(260,250);await p.mouse.move(middle.x,middle.y);
  await stage.locator('[data-qw-angle-arc=true]').waitFor();await p.screenshot({path:out+'/arc-preview.png'});
  await clickAt(260,250);await clickAt(400,60);
  const arc=stage.locator('[data-qw-object="1"] [data-qw-angle-arc=true]');await arc.waitFor();
  const handles=await stage.locator('[data-qw-object="1"] [data-qw-vertex]').evaluateAll(nodes=>nodes.map(n=>({cx:+n.getAttribute('cx'),cy:+n.getAttribute('cy'),width:n.getBoundingClientRect().width,fill:n.getAttribute('fill')})));
  assert.equal(handles.length,3);assert.ok(handles.every(n=>n.width>=18&&n.width<=22&&n.fill==='transparent'));assert.ok(Math.hypot(handles[0].cx-handles[1].cx,handles[0].cy-handles[1].cy)<=80.01);
  const path=await arc.getAttribute('d');await p.locator('[data-angle-field=radius]').fill('35');await p.locator('[data-angle-field=radius]').press('Tab');assert.notEqual(await arc.getAttribute('d'),path);
  await p.screenshot({path:out+'/arc-handles.png'});
  await p.locator('[data-qw-action=visual-apply]').click();await stage.waitFor({state:'detached'});
  console.log('PASS practical long text, formula, table, vector, PDF, backup dialog, pinned profile 2 and science double-click/arc');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
