/* Production HTML integration, no owner database, no network requests. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const http=require('node:http'),{chromium}=require('playwright');
(async()=>{
 const baseline=process.env.QO_INK_BASELINE_HTML;
 const html=await fs.readFile('Quantum-Office.html'),old=baseline?await fs.readFile(baseline):null;
 const server=http.createServer((req,res)=>{if(req.url==='/current'||req.url==='/old'&&old){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(req.url==='/old'?old:html);}else{res.writeHead(404);res.end();}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch();
 try{
  const ctx=await browser.newContext({viewport:{width:1450,height:1000}});
  await ctx.route('**/*',r=>r.request().url().startsWith(origin)||r.request().url().startsWith('blob:')?r.continue():r.abort());
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin+'/current');
  await p.evaluate(async()=>{
   await qwBankRepository.open();
   const t=qwTask('graph');t.prompt='Синтетическое задание для проверки Ink';t.answer='2';t.graph={...t.graph,points:[{x:0,y:0},{x:2,y:4}]};
   await qwBankRepository.createTask({id:'ink02',subject:'physics',task:t});
   await qwOpenInk({id:'ink02'});
  });
  const f=p.frameLocator('dialog.qw-ink-dialog iframe'),sheet=f.frameLocator('#publication'),layer=sheet.locator('.ink-layer').first(),images=sheet.locator('[data-ink-image]');
  await layer.waitFor();await f.locator('#select').click();await f.locator('#image-file').waitFor();
  const png=await p.evaluate(()=>{
   const c=document.createElement('canvas');c.width=800;c.height=400;const x=c.getContext('2d');x.fillStyle='#3366cc';x.fillRect(0,0,800,400);x.fillStyle='#ffffff';x.fillRect(20,30,500,40);return c.toDataURL('image/png').split(',')[1];
  });
  const staged=await p.evaluate(async b64=>{const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));return (await inkStageRasterResource(new Blob([bytes],{type:'image/png'}))).ref;},png);
  console.log('staged raster',staged);assert.equal(staged.width,800);
  await f.locator('#select').click();
  await f.locator('#image-picker').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  console.log('before file',await f.locator('#message').textContent());
  await images.first().waitFor({state:'attached',timeout:12000}).catch(async e=>{console.error('Ink status:',await f.locator('#message').textContent(),'page errors:',errors);throw e;});
  async function waitCount(n){await p.waitForFunction(n=>document.querySelector('.qw-ink-dialog iframe')?.contentDocument?.querySelector('#publication')?.contentDocument?.querySelectorAll('[data-ink-image]').length===n,n);}
  await waitCount(1);
  // Real browser image decoding, not a mocked decoder.
  await images.first().locator('image').evaluate(async el=>{const img=new Image();img.src=el.getAttribute('href');await img.decode();if(img.naturalWidth!==800||img.naturalHeight!==400)throw Error('wrong decoded dimensions');});
  await f.locator('#image-angle').fill('37');await f.locator('#image-angle').press('Tab');
  assert.match(await images.first().locator(':scope > g').getAttribute('transform'),/rotate\(37 /);
  await f.locator('#image-copy').click();await waitCount(2);
  assert.ok(await images.last().locator('svg svg').count(),'copied graph retains nested vector SVG');
  await f.locator('#duplicate').click();await waitCount(3);
  await f.locator('#grip').focus();await p.keyboard.press('Backspace');await waitCount(2);
  await p.keyboard.press('Control+z');await waitCount(3);
  await p.keyboard.press('Control+y');await waitCount(2);
  // Dispatch clipboard and drop File objects in the actual frame. OS clipboard
  // and physical drag remain separate owner/WebView2 acceptance scenarios.
  const doc=await layer.evaluateHandle(el=>el.ownerDocument);
  await doc.evaluate((d,b64)=>{
   const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),dt=new DataTransfer();
   dt.items.add(new File([bytes],'paste.png',{type:'image/png'}));
   d.querySelector('.ink-layer').dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:dt}));
  },png);await waitCount(3);
  await doc.dispose();
  await layer.evaluate((el,b64)=>{
   const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),dt=new DataTransfer();dt.items.add(new File([bytes],'drop.png',{type:'image/png'}));
   const b=el.getBoundingClientRect();el.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt,clientX:b.left+100,clientY:b.top+150}));
  },png);await waitCount(4);
  await f.locator('#image-width').fill('60');await f.locator('#image-width').press('Tab');
  await f.locator('#image-properties details summary').click();await f.locator('#crop-left').fill('10');await f.locator('#crop-apply').click();
  await f.locator('#crop-reset').click();
  await f.locator('[data-layer=back]').click();
  await f.locator('#save').click();await f.getByText('Сохранена редакция 1',{exact:true}).waitFor();
  let first=await p.evaluate(async()=>{const r=await qwBankRepository.readInk('ink02');return {ink:r.ink,refs:r.resources.map(e=>e.ref)};});
  assert.equal(first.ink.version,3);assert.equal(first.ink.ink.version,3);assert.equal(first.refs.length,2);
  assert.equal(first.ink.ink.pages[0].strokes.filter(x=>x.tool==='image').length,4);
  const ratio=first.ink.ink.pages[0].strokes[0];assert.ok(Math.abs(ratio.width/ratio.height-ratio.resource.width/ratio.resource.height)<1e-6);
  await f.locator('#back').click();await p.locator('.qw-ink-dialog').waitFor({state:'detached'});
  await p.evaluate(()=>qwOpenInk({id:'ink02'}));await waitCount(4);
  await f.locator('#zoom').selectOption('4');assert.equal(await layer.evaluate(el=>Number(el.ownerDocument.body.style.zoom)),4);
  await f.locator('#zoom').selectOption('1');
  // Draw a real stroke across an image, then select all mixed objects.
  await f.locator('#marker').click();const b=await layer.boundingBox();
  await p.mouse.move(b.x+100,b.y+150);await p.mouse.down();await p.mouse.move(b.x+160,b.y+175,{steps:5});await p.mouse.up();
  await f.locator('#select').click();await p.keyboard.press('Control+a');assert.equal(await f.locator('#selection-count').textContent(),'Выбрано: 5');
  await f.locator('#save').click();await f.getByText('Сохранена редакция 2',{exact:true}).waitFor();
  await f.locator('#back').click();await p.locator('.qw-ink-dialog').waitFor({state:'detached'});
  const evidence=await p.evaluate(async()=>{
   const r=await qwBankRepository.readInk('ink02');const backup=await qwBankRepository.createVerifiedBackup();
   const diag=await qwBankRepository.assetDiagnostics({clean:true});
   const target=new BankRepository({dbName:'ink02-restore',normalize:qwBankNormalize,legacyStorage:{getItem(){return null;}}});await target.open();
   const plan=await target.inspectRestore(backup);await target.restoreVerifiedBackup({token:plan.token,mode:'empty'});
   const restored=await target.readInk('ink02');if(restored.ink.sha256!==r.ink.sha256)throw Error('restore mismatch');
   const old=backup.meta.ink.versions[0].sha256;
   await target.deleteTask('ink02',restored.task.revision);
   const historical=await target.createVerifiedBackup();const after=await target.assetDiagnostics({clean:true});
   if(historical.meta.ink.versions[0].sha256!==old||historical.meta.ink.resources.length!==2||after.deleted!==0)throw Error('history lost');
   await target.close();
   // An incompatible archive must fail before any restore plan or writes.
   const corrupt=structuredClone(backup);corrupt.meta.ink.resources[0].data+='x';
   let rejected=false;try{await qwBankRepository.inspectRestore(corrupt);}catch{rejected=true;}if(!rejected)throw Error('corrupt accepted');
   return {backup,diag,after,versions:backup.meta.ink.versions.length,resources:backup.meta.ink.resources.length};
  });
  assert.equal(evidence.backup.schema,4);assert.equal(evidence.versions,2);assert.equal(evidence.resources,2);assert.equal(evidence.diag.count,2);
  if(old){
   const full=await p.evaluate(bank=>encodeOfficeBackupWithBank(workspace,qoWriter,qoSlides,qoPhotoState(),bank),evidence.backup);
   assert.equal(await p.evaluate(async text=>(await decodeOfficeBackupWithBank(text)).bank.schema,full),4);
   // Old application in a separate origin storage context, with real old user data.
   const legacyContext=await browser.newContext(),legacy=await legacyContext.newPage();
   try{
    await legacy.goto(origin+'/old');
    await legacy.evaluate(async()=>{
     await qwBankRepository.open();const t=qwTask('short');t.prompt='НЕ ИЗМЕНЯТЬ: старое задание';
     await qwBankRepository.createTask({id:'legacy-sentinel',subject:'physics',task:t});
     localStorage.setItem('ink02-sentinel','legacy-value');
     window.__confirmCalls=0;window.confirm=()=>{window.__confirmCalls++;return true;};
    });
    const capture=()=>legacy.evaluate(async()=>({drafts:Object.entries(localStorage).sort(),bank:await qwBankRepository._captureBackupSnapshot(),office:encodeOfficeBackup(workspace,qoWriter,qoSlides,qoPhotoState()).replace(/"createdAt":"[^"]+"/,'"createdAt":"fixed"')}));
    const before=await capture();
    assert.equal(await legacy.evaluate(async text=>{try{await decodeOfficeBackupWithBank(text);return false;}catch(e){return /схем/i.test(e.message);}},full),true);
    await legacy.evaluate(text=>importFile(new File([text],'incompatible.qbackup',{type:'application/json'})),full);
    assert.equal(await legacy.evaluate(()=>window.__confirmCalls),0,'no confirmation or restore prompt before rejection');
    assert.deepEqual(await capture(),before,'old application changed storage during incompatible QBACKUP import');
   }finally{await legacyContext.close();}
   const oldPage=await ctx.newPage();await oldPage.goto(origin+'/old');
   assert.equal(await oldPage.evaluate(async archive=>{try{await verifyBankBackupV3(archive);return false;}catch(e){return /схем/i.test(e.message);}},evidence.backup),true);
   assert.equal(await oldPage.evaluate(async()=>{try{await qwBankRepository.open();return false;}catch(e){return true;}}),true);
   await oldPage.close();
  }
  // Real teacher publication through the production host.
  await p.evaluate(async()=>{
   const row=await qwBankRepository.getTask('ink02'),task={...row.task,source:{kind:'bank',id:row.id,createdAt:row.createdAt,number:row.bankNumber}};
   await qwOpenInk({work:{...qwProject(),layout:'booklet',tasks:[task]}});
  });
  await f.locator('#print').waitFor({timeout:15000});
  assert.equal(await images.count(),4);assert.equal(await sheet.locator('.qw-answer-caption,.qw-booklet-answer').count(),0);assert.ok(await sheet.locator('.ink-layer [style*="mix-blend-mode"]').count());
  const teacherHtml=await sheet.locator('html').evaluate(el=>el.outerHTML),tab=await ctx.newPage();
  await tab.setContent(teacherHtml);await tab.evaluate(()=>document.fonts.ready);
  await fs.mkdir('evidence/ink-quality02',{recursive:true});await tab.pdf({path:'evidence/ink-quality02/teacher.pdf',preferCSSPageSize:true,printBackground:true});
  await tab.close();await f.locator('#back').click();
  // Student production publisher must not access the solution assets at all.
  const student=await p.evaluate(async()=>{
   const row=await qwBankRepository.getTask('ink02'),task={...row.task,source:{kind:'bank',id:row.id,createdAt:row.createdAt,number:row.bankNumber}};
   const work={...qwProject(),layout:'booklet',tasks:[task]};
   return qwPrintDocumentHTML(work,false,{format:'booklet'});
  });
  assert.doesNotMatch(student,/data-ink-image|ink-layer|ink-strokes|data:image\/png;base64,/);
  const studentTab=await ctx.newPage();await studentTab.setContent(student);await studentTab.evaluate(()=>document.fonts.ready);
  const studentPdf=await studentTab.pdf({path:'evidence/ink-quality02/student.pdf',preferCSSPageSize:true,printBackground:true});
  assert.doesNotMatch(studentPdf.toString('latin1'),/\/Subtype\s*\/Image\b/,'student graph-only PDF contains a raster image');await studentTab.close();
  assert.deepEqual(errors,[]);
  console.log('PASS production HTML: raster, vector, paste/drop, edit, history, v5, schema4, dedup, restore, historical GC, teacher PDF');
  await fs.writeFile('evidence/ink-quality02/result.json',JSON.stringify({versions:evidence.versions,resources:evidence.resources,diag:evidence.diag,after:evidence.after},null,2));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
