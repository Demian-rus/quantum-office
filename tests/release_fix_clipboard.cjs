const assert=require('node:assert/strict');
async function clipboardTest(p){
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
 const bank=p.frameLocator('.qw-ink-dialog iframe'),studio=p.frameLocator('.ms-ink-frame');
 let frame=bank;
 const button=id=>frame.locator('#'+id),click=id=>button(id).click(),key=k=>p.keyboard.press('Control+'+k);
 const layer=(i=0)=>frame.frameLocator('#publication').locator('.ink-layer').nth(i);
 const count=async(n,i=0)=>{
  const objects=layer(i).locator('[data-stroke]');
  if(n)await objects.nth(n-1).waitFor({state:'attached'});
  await objects.nth(n).waitFor({state:'detached'});
  assert.equal(await objects.count(),n);
 };
 const close=async()=>{await click('back');await p.locator('.qw-ink-dialog').waitFor({state:'detached'})};
 const open=async id=>{frame=bank;await p.evaluate(id=>qwOpenInk({id}),id);await layer().waitFor()};
 const save=async()=>{await click('save');await button('message').filter({hasText:'Сохранена редакция'}).waitFor()};
 const studioItem=()=>p.evaluate(()=>structuredClone(materialSession.doc.blocks[0].items[0]));
 const saved=()=>p.waitForFunction(()=>!materialSession.pending&&!materialSession.dirty&&!materialSession.busy&&!materialSession.error&&!materialInkBusy());
 const ru=async(code,key)=>layer().evaluate((el,[code,key])=>el.dispatchEvent(new KeyboardEvent('keydown',{code,key,ctrlKey:true,cancelable:true,bubbles:true})),[code,key]);
 await p.evaluate(async()=>{
  await qwBankRepository.open();
  const task=qwTask('graph');task.prompt='Clipboard';task.graph.points=[{x:0,y:0},{x:2,y:4}];
  for(const id of ['fromclip','toclip'])await qwBankRepository.createTask({id,subject:'physics',task});
 });
 await open('fromclip');
 await click('ink-mode');await click('brush');
 const drag=async dx=>{
  const r=await layer().boundingBox(),x=r.x+r.width*.38+dx,y=r.y+r.height*.33;
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+42,y+29,{steps:6});await p.mouse.up();
 };
 await drag(0);await click('shape');
 if(await button('options').isHidden())await click('dismiss');
 await frame.locator('[data-kind=rectangle]').click();await drag(56);await count(2);
 await click('select');await click('image-copy');await count(3);
 const png=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=50;c.height=30;return c.toDataURL().split(',')[1]});
 await button('image-picker').setInputFiles({name:'test.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});await count(4);
 await click('ink-equation');
 const eq=p.locator('.qw-equation-editor');
 await eq.locator('summary').click();await eq.locator('textarea').fill('\\sqrt[3]{\\frac{x}{2}}');await eq.locator('summary').click();
 await eq.locator('[data-eq-apply]').click();await count(5);
 await key('a');await click('group');await save();await button('grip').focus();await key('c');
 const original=await p.evaluate(async()=>{const r=await qwBankRepository.readInk('fromclip');return r.ink.ink.pages[0].strokes});
 assert.ok(original[0].groupId);await click('add');await key('v');await count(5,1);
 await key('x');await count(0,1);await key('z');await count(5,1);await key('y');await count(0,1);
 await key('v');await count(5,1);await save();await close();
 console.log('PASS bank mixed group, pages, cut and history');
 await p.locator('.global-bar [data-target=studio]').click();
 const ms=name=>p.locator('[data-ms="'+name+'"]');
 await ms('new').click();await ms('newtype').selectOption('handwriting');await ms('new-title').fill('Clipboard');await ms('create').click();
 frame=studio;await layer().waitFor();await click('select');await key('v');await count(5);
 const first=await studioItem(),list=first.model.pages[0].strokes;
 const values=arr=>arr.map(({id,groupId,...rest})=>rest);
 assert.deepEqual(values(list),values(original));assert.notEqual(list[0].groupId,original[0].groupId);
 assert.equal(first.resources.length,3);assert.equal(new Set(list.map(s=>s.groupId)).size,1);
 // A denied system write must not lose the editable copy or paste stale text.
 await layer().evaluate(el=>{
  const doc=el.ownerDocument,original=doc.execCommand;
  doc.execCommand=()=>false;
  try{el.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,ctrlKey:true,key:'с',code:'KeyC'}));}
  finally{doc.execCommand=original;}
  const d=new DataTransfer();d.setData('text/plain','unrelated text');
  el.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:d}));
 });
 await count(10);
 const second=await studioItem(),objects=second.model.pages[0].strokes;
 assert.equal(new Set(objects.map(s=>s.id)).size,10);assert.notEqual(objects[0].groupId,objects[5].groupId);
 assert.notDeepEqual(objects[0].points,objects[5].points);assert.equal(second.resources.length,3);
 await ru('KeyX','ч');await count(5);await ru('KeyV','м');await count(10);
 await key('z');await count(5);await key('y');await count(10);
 await key('v');await count(15);await key('v');await count(20);
 await key('z');await count(15);await key('z');await count(10);
 await click('ink-mode');await key('a');await ru('KeyC','с');
 await saved();const final=await studioItem();await click('back');
 await p.locator('[data-material-id]').filter({hasText:'Clipboard'}).first().click();await count(10);
 assert.deepEqual(await studioItem(),final);await click('back');
 console.log('PASS Studio repeated paste, Russian keys, reopen');
 await open('toclip');await click('select');await key('v');await count(10);
 await button('width').focus();await key('a');await key('c');await key('v');await count(10);
 await layer().evaluate((el,png)=>{
  const d=new DataTransfer();d.items.add(new File([Uint8Array.from(atob(png),c=>c.charCodeAt(0))],'outside.png',{type:'image/png'}));
  el.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:d}));
 },png);await count(11);
 await key('z');await count(10);await save();await close();await open('toclip');await count(10);
 assert.equal(await layer().locator('[data-ink-equation]').count(),2);
 const copy=await p.evaluate(async()=>{const r=await qwBankRepository.readInk('toclip');return [r.resources.length,r.ink.ink.pages[0].strokes]});
 assert.equal(copy[0],3);assert.deepEqual(values(copy[1]),values(final.model.pages[0].strokes));
 await close();assert.deepEqual(errors,[]);console.log('PASS Studio to bank, text focus, external image and saved resources');
}
module.exports=clipboardTest;
if(require.main===module)(async()=>{
 const b=await require('playwright').chromium.launch();
 try{
  const p=await b.newPage({offline:true,viewport:{width:1450,height:950}});p.setDefaultTimeout(7500);
  await p.goto(require('node:url').pathToFileURL('Quantum-Office.html').href);
  await clipboardTest(p);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
