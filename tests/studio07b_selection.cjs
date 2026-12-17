const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch();
 try{
 const p=await browser.newPage({offline:true,viewport:{width:1440,height:940}});
 p.setDefaultTimeout(5000);const errors=[];p.on('pageerror',e=>console.error(e.stack)||errors.push(e.message));
 await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
 await p.locator('.global-bar [data-target=studio]').click();await p.locator('[data-ms=list]').waitFor();
 const doc=await p.evaluate(()=>{
  const d=materialNew('script');d.title='Проверка выделения';
  d.blocks=Array.from({length:12},(_,i)=>({...materialBlock(),title:'Глава '+(i+1),time:'00:05',
    items:[{...materialText(),source:'Первый абзац '+i+'\n\nВторой абзац '+i},{...materialText(),kind:'note',source:'Подсказка '+i}]}));return d;
 });
 await p.locator('#material-file').setInputFiles({name:'script.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
 const title=p.locator('[data-block=title]').first(),note=p.locator('.ms-note-object [data-ms-text]').nth(1);
 const pos=async el=>{const b=await el.boundingBox();return [b.x+2,b.y+b.height/2]};
 const a=await pos(title),z=await pos(note);z[0]+=180;
 const key=k=>p.keyboard.press(k),text=()=>p.evaluate(()=>getSelection().toString());
 async function drag(from,to){
  await p.mouse.move(...from);await p.mouse.down();await p.mouse.move(...to,{steps:18});
  const during=await text();await p.mouse.up();await p.waitForTimeout(100);
  const after=await text();console.log(during.length,after.length);assert.match(after,/Подсказка 1/);assert.equal(during,after);
 }
 await drag(a,z);
 await p.locator('[data-ms=bold]').click();assert.match(await text(),/Подсказка 1/);
 await p.waitForFunction(()=>!materialSession.pending&&!materialSession.dirty);
 assert.ok(await p.evaluate(()=>materialSession.doc.blocks.slice(0,2).every(b=>b.items.every(i=>i.source.includes('weight')))));
 const copy=async()=>{
  await key('Control+c');await p.evaluate(()=>{const t=document.createElement('textarea');t.id='verify';document.body.append(t);t.focus()});
  await key('Control+v');return p.locator('#verify').evaluate(t=>{t.remove();return t.value});
 };
 const expected=doc.blocks.flatMap(b=>[b.title,...b.items.map(i=>i.source)]).join('\n').replace(/\s+/g,' ');
 const norm=s=>s.trim().replace(/\s+/g,' ');
 assert.equal(norm(await copy()),expected.split(' Глава 3')[0]);
 await drag(z,a);assert.equal(norm(await copy()),expected.split(' Глава 3')[0]);
 await title.click();await key('Control+a');assert.equal(norm(await copy()),expected);
 const time=p.locator('.ms-timing input').first();await time.click();await key('Control+a');assert.equal(await copy(),'00:05');
 await p.mouse.move(...a);await p.mouse.down();await p.mouse.move(...z,{steps:12});await p.mouse.wheel(0,1050);await p.waitForTimeout(300);await p.mouse.up();
 assert.match(await copy(),/Глава 4/);assert.deepEqual(errors,[]);console.log('PASS script ranges and clipboard');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
