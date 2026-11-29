const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
(async()=>{
 const out=path.resolve(process.env.QO_STUDIO_EVIDENCE||'evidence/studio-checks'),profile=await fs.mkdtemp(path.join(os.tmpdir(),'qo-post-'));
 await fs.mkdir(out,{recursive:true});
 let ctx,p;
 async function open(){
  ctx=await chromium.launchPersistentContext(profile,{offline:true,permissions:['clipboard-read','clipboard-write'],viewport:{width:1600,height:900},colorScheme:'light'});
  p=await ctx.newPage();p.setDefaultTimeout(5000);p.on('dialog',d=>d.accept());await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  await p.locator('.global-bar [data-target=studio]').click();await p.locator('[data-ms=new]').waitFor();
 }
 const ms=k=>p.locator('[data-ms="'+k+'"]'),doc=()=>p.evaluate(()=>structuredClone(materialSession.doc));
 const settle=()=>p.waitForFunction(()=>!materialSession.pending&&!materialSession.dirty&&!materialSession.busy&&!materialSession.error);
 try{
  await open();
  const fixture=await ctx.newPage(),shots=[];
  for(const [title,formula] of [['Исходное утверждение','½ + ⅓ = ⅖ ?'],['Проверка в шестых долях','³⁄₆ + ²⁄₆ = ⁵⁄₆']]){
   await fixture.setContent('<div style="width:520px;background:#eef5ef;color:#173c31;padding:18px 24px;font:18px Georgia"><div>'+title+'</div><strong style="font-size:34px">'+formula+'</strong></div>');
   shots.push(await fixture.locator('div').first().screenshot());
  }
  await fixture.close();await ms('new').click();await ms('newtype').selectOption('post');await ms('create').click();
  await ms('title').fill('Можно ли складывать знаменатели дробей?');
  const el=p.locator('[data-ms-text]').first();
  await el.fill('Проверим утверждение на конкретном примере. Размер доли зависит от знаменателя.');await el.focus();await el.press('Home');
  await p.evaluate(()=>{
   const el=document.querySelector('[data-ms-text]'),text=document.createTreeWalker(el,NodeFilter.SHOW_TEXT).nextNode(),r=document.createRange();r.setStart(text,text.textContent.indexOf(' Размер'));r.collapse(true);
   const sel=getSelection();sel.removeAllRanges();sel.addRange(r);el.dispatchEvent(new MouseEvent('mouseup'));
  });
  await el.evaluate((el,arr)=>{const data=new DataTransfer();for(const bytes of arr)data.items.add(new File([Uint8Array.from(bytes)],'screen.png',{type:'image/png'}));
   el.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:data}));},shots.map(b=>[...b]));
  await p.waitForFunction(()=>document.querySelectorAll('.ms-image-object').length===2);await settle();
  const initial=await doc(),items=initial.blocks[0].items;
  assert.deepEqual(items.map(i=>i.kind),['text','image','image','text']);assert.match(items[0].source,/примере/);assert.match(items[3].source,/Размер/);
  const second=items[2];let first=p.locator('[data-ms-object="'+items[1].id+'"]');
  await first.locator('figure').click();const props=ms('object-properties');await props.locator('[data-img=width]').fill('42');await props.locator('[data-img=width]').press('Tab');
  await props.locator('[data-img=caption]').fill('Проверяемое равенство');await props.locator('[data-img=caption]').press('Tab');
  await first.locator('.ms-object-menu summary').click();await first.locator('[data-ms-object-action=down]').click();
  await settle();assert.deepEqual((await doc()).blocks[0].items[1],second);
  const last=p.locator('[data-ms-text]').last();await last.focus();await last.press('Control+End');await last.press('ArrowRight');
  await ms('insert-kind').selectOption('quote');await ms('insert').click();await p.locator('.ms-quote-object [contenteditable]').fill('«При сложении дробей нужно сложить числители и знаменатели». Это учебный пример утверждения для проверки.');
  await ms('insert-kind').selectOption('note');await ms('insert').click();await p.locator('.ms-note-object [contenteditable]').fill('При записи отдельно показать ошибку на числовой прямой.');
  await settle();
  const snap=await doc();assert.ok(snap.blocks[0].items.some(i=>i.kind==='quote'&&i.source.includes('числители')));
  await fs.writeFile(path.join(out,'publication.qmaterial'),JSON.stringify(snap,null,2));
  await p.locator('.ms-scroll').evaluate(el=>el.scrollTop=0);
  await p.screenshot({path:path.join(out,'post.png')});
  await ctx.close();await open();assert.deepEqual(await doc(),snap);
  const bad=structuredClone(snap);bad.blocks[0].items.find(i=>i.kind==='image').data='data:image/png;base64,AAAA';
  await p.locator('#material-file').setInputFiles({name:'bad.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bad))});
  await ms('status').filter({hasText:/изображен/i}).waitFor();assert.deepEqual(await doc(),snap);
  const start=snap.blocks[0].items.filter(i=>i.kind==='image').length;
  await ms('images').setInputFiles({name:'upload.png',mimeType:'image/png',buffer:shots[0]});
  await p.waitForFunction(n=>document.querySelectorAll('.ms-image-object').length===n,start+1);
  await p.locator('[data-ms=body]').evaluate((el,bytes)=>{const data=new DataTransfer();data.items.add(new File([Uint8Array.from(bytes)],'drop.png',{type:'image/png'}));el.dispatchEvent(new DragEvent('drop',{dataTransfer:data,bubbles:true,cancelable:true}));},[...shots[1]]);
  await p.waitForFunction(n=>document.querySelectorAll('.ms-image-object').length===n,start+2);
  await p.locator('[data-ms-text]').first().focus();
  await p.evaluate(async bytes=>{const blob=new Blob([Uint8Array.from(bytes)],{type:'image/png'});await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);},[...shots[0]]);
  await p.keyboard.press('Control+v');await p.waitForFunction(n=>document.querySelectorAll('.ms-image-object').length===n,start+3);
  console.log('PASS clipboard Ctrl+V, paste two screenshots between paragraphs, reorder, caption, proportional sizing, notes, quotes, restart, corrupt raster, upload and drop');
 }finally{await ctx?.close();await fs.rm(profile,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
