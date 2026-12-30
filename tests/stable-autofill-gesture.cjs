const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.QD_EXECUTABLE?{executablePath:process.env.QD_EXECUTABLE}:{})});
try{const c=await browser.newContext({viewport:{width:1280,height:800}});await c.route(/^https?:/,r=>r.abort());const p=await c.newPage(),errors=[];p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(String(e)));
await p.goto(pathToFileURL(path.resolve(process.env.QD_HTML||'Quantum-Office.html')).href);
await p.locator('.global-bar [data-target="sheet"][data-action]:visible').first().click();
await p.evaluate(()=>{sheet().columnStyles[2]={format:'date',color:'#336699'};setCell(sheet(),'C8',String(dateSerial(2026,10,30)));changed();});
const go=async ref=>{await p.locator('#name-box').fill(ref);await p.locator('#name-box').press('Enter');};
const snap=()=>p.evaluate(()=>[JSON.stringify(sheet().cells),undoStacks.get(book().id)?.length||0,redoStacks.get(book().id)?.length||0]);
const gesture=async()=>{await go('C8');const h=await p.locator('#grid-fill-handle').boundingBox(),t=await p.locator('.grid-cell[data-ref="A8"]').first().boundingBox();assert(h&&t);await p.mouse.move(h.x+h.width/2,h.y+h.height/2);await p.mouse.down();await p.mouse.move(t.x+t.width/2,t.y+t.height/2,{steps:5});await p.waitForFunction(()=>document.querySelector('.grid-cell[data-ref="A8"].fill-preview'));};
const ev=async(type,other=false)=>p.evaluate(({type,other})=>window.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:(fillDrag?.pointerId??1)+(other?44:0),clientX:5,clientY:8})),{type,other});
for(const what of ['Escape','blur','pointercancel','render']){
 const before=await snap();await gesture();
 if(what==='Escape')await p.keyboard.press('Escape');
 if(what==='blur')await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
 if(what==='pointercancel')await ev('pointercancel');
 if(what==='render')await p.evaluate(()=>render());
 await p.mouse.up();assert.deepEqual(await snap(),before,what+' must preserve all cells and Undo/Redo');assert.equal(await p.locator('body.is-fill-dragging,.grid-cell.fill-preview').count(),0);
}
await gesture();const old=await snap();for(const kind of ['pointermove','pointerup','pointercancel']){await ev(kind,true);assert.equal(await p.locator('body.is-fill-dragging').count(),1,'foreign '+kind);assert.deepEqual(await snap(),old);}
await p.mouse.up();assert(await p.evaluate(()=>getCell(sheet(),'A8').value===String(dateSerial(2026,10,28))&&getEffectiveStyle(sheet(),'A8').format==='date'&&getEffectiveStyle(sheet(),'A8').color==='#336699'));assert.equal((await snap())[1],old[1]+1);await p.locator('#grid-scroll').focus();await p.keyboard.press('Control+z');assert.equal((await snap())[0],old[0]);await p.keyboard.press('Control+y');assert(await p.evaluate(()=>getEffectiveStyle(sheet(),'A8').format==='date'));
await go('T35');await p.evaluate(()=>{const v=document.querySelector('#grid-scroll'),r=v.getBoundingClientRect(),box=document.querySelector('.grid-cell[data-ref="T35"]').getBoundingClientRect();v.scrollLeft+=box.right-r.left-v.clientLeft-v.clientWidth-4;v.scrollTop+=box.bottom-r.top-v.clientTop-v.clientHeight-4;drawGrid(true);});await p.waitForTimeout(80);
const edge=await p.evaluate(()=>{const v=document.querySelector('#grid-scroll'),vr=v.getBoundingClientRect(),h=document.querySelector('#grid-fill-handle'),r=h.getBoundingClientRect(),cr=document.querySelector('.grid-cell[data-ref="T35"]').getBoundingClientRect(),right=vr.left+v.clientLeft+v.clientWidth,bottom=vr.top+v.clientTop+v.clientHeight;return {overX:cr.right-right,overY:cr.bottom-bottom,hits:[.15,.85].flatMap(a=>[.15,.85].map(b=>h.contains(document.elementFromPoint(r.left+r.width*a,r.top+r.height*b)))),inside:!h.hidden&&r.right<=right+1&&r.bottom<=bottom+1};});
assert(edge.overX>0&&edge.overY>0,JSON.stringify(edge));assert(edge.inside&&edge.hits.every(Boolean),JSON.stringify(edge));assert.deepEqual(errors,[]);await c.close();console.log('PASS fill: 4 cancellation paths preserve content and undo/redo; foreign pointer move/up/cancel ignored; genuine reverse color/date drag, undo/redo; clipped bottom/right handle four-point hit test',JSON.stringify(edge));}
finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
