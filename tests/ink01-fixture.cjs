/* Synthetic INK 01 comparison fixture. Import only into an empty, isolated browser.
   Synthetic ring-scale task; no original document, screenshot or profile is used.
   require('./ink01-fixture.cjs'): seedBank(page), restoreBank(page,backup), openBank(page), setZoom(ink), setScroll(sheet), captureFacts(page,ink,sheet).
 */
'use strict';
const fs=require('node:fs/promises'),P=require('node:path'),A=require('node:assert/strict'),{createHash}=require('node:crypto'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const id='ink01-synthetic-01498',number=1498;
const prompt='На кольцевой шкале отмечены пять ячеек 0–4. В ячейках 1, 3 и 4 число равно полусумме чисел соседних ячеек. В ячейке 0 число превышает полусумму соседей на 5, в ячейке 2 оно на 5 меньше. Вычислите разность x₀ − x₂. Что произойдёт с разностью при общем сдвиге шкалы?';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
async function seedBank(page){
 return page.evaluate(async({id,number,prompt})=>{
  const bank=await qwBankOpen(),blank=await bank.createVerifiedBackup();if(blank.count!==0)throw Error('Refusing to seed a non-empty profile');
  const c=document.createElement('canvas');c.width=840;c.height=828;const ctx=c.getContext('2d'),v=Array.from({length:5},(_,i)=>[420+345*Math.sin(i*Math.PI*2/5),400-345*Math.cos(i*Math.PI*2/5)]);
  ctx.lineWidth=7;ctx.strokeStyle='#263c50';ctx.beginPath();v.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.stroke();
  v.forEach(([x,y],i)=>{ctx.beginPath();ctx.arc(x,y,59,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle=[0,2].includes(i)?'#008c89':'#263c50';ctx.stroke();ctx.fillStyle='#263c50';ctx.font='60px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(i),x,y+3);});
  const t=qwTask('extended');Object.assign(t,{id:'ink01-task-1498',prompt,answer:'12. Не изменится.',figure:'image',image:c.toDataURL('image/png'),position:'below',figureWidth:220,figureWidthMode:'manual',grade:'9',topic:'Дискретные средние',solutionVisible:true,solutionStyle:'grid',solutionHeight:110,tags:['Синтетика INK 01','Кольцевая шкала']});
  // Reserve only the synthetic bank sequence (single empty profile proven above).
  await new Promise((ok,fail)=>{const tx=bank._db().transaction('meta','readwrite');tx.oncomplete=ok;tx.onerror=()=>fail(tx.error);tx.onabort=()=>fail(tx.error);tx.objectStore('meta').put({key:'sequence',value:number-1});});
  const row=await bank.createTask({id,subject:'mathematics',topic:t.topic,grade:'9',origin:'original',year:'2026',difficulty:'high',task:t});if(row.bankNumber!==number)throw Error('Unexpected assigned bank number '+row.bankNumber);
  return {backup:await bank.createVerifiedBackup(),row,geometry:v};
 },{id,number,prompt});
}
async function restoreBank(page,backup){
 await page.evaluate(async backup=>{const bank=await qwBankOpen();if((await bank.createVerifiedBackup()).count!==0)throw Error('Synthetic restore requires an empty profile');const checked=await bank.inspectRestore(backup);await bank.restoreVerifiedBackup({token:checked.token,mode:'empty'});},backup);
}
async function openBank(p){
 const bar=p.locator('.global-bar [data-target="bank"]').first();await bar.click();
 const search=p.locator('#qw-bank-search');if(await search.count())await search.fill('1498');
 await p.locator('[data-bank-view="'+id+'"]').first().click();await p.locator('[data-bank-ink="'+id+'"]').first().click();
 const holder=p.locator('[data-bank-ink-mount] iframe').count()?p.locator('[data-bank-ink-mount] iframe').first():p.locator('dialog.qw-ink-dialog iframe').first();
 let ink=p.frameLocator('[data-bank-ink-mount] iframe,dialog.qw-ink-dialog iframe').first(),sheet=ink.frameLocator('#publication'),layer=sheet.locator('.ink-layer').first();await layer.waitFor({timeout:20000});return {ink,sheet,layer};
}
async function setZoom(ink,zoom=1.47){
 const z=ink.locator('#zoom');await z.evaluate((el,v)=>{const string=String(v);let o=[...el.options].find(x=>x.value===string);if(!o){o=el.querySelector('[data-custom]')||new Option();o.dataset.custom='';o.textContent=Math.round(100*v)+'%';o.value=string;if(!o.isConnected)el.add(o);}el.value=string;el.dispatchEvent(new Event('change',{bubbles:true}));},zoom);
 const d=ink.frameLocator('#publication');await d.locator('body').evaluate((n,v)=>{if(Math.abs(Number(n.style.zoom)-v)>1e-8)throw Error('Incorrect physical sheet zoom '+n.style.zoom);},zoom);
}
async function setScroll(sheet,y=0){
 return sheet.locator('body').evaluate((b,y)=>{const root=b.ownerDocument.scrollingElement;root.scrollTo(root.scrollLeft,y);return root.scrollTop;},y);
}
async function captureFacts(page,ink,sheet){
 const selectors={paper:sheet.locator('.qw-print-page').first(),workspace:ink.locator('#workspace'),bar:ink.locator('#bar'),left:ink.locator('#dock'),right:ink.locator('#properties'),iframe:ink.locator('#publication'),condition:sheet.locator('.qw-task-flow').first(),figure:sheet.locator('.qw-print-page img').first(),layer:sheet.locator('.ink-layer').first()};
 const boxes={};for(const [k,l] of Object.entries(selectors))boxes[k]=await l.boundingBox().catch(()=>null);
 const state=await sheet.locator('body').evaluate(b=>({zoom:+b.style.zoom,y:b.ownerDocument.scrollingElement.scrollTop,x:b.ownerDocument.scrollingElement.scrollLeft,figure:[...b.querySelectorAll('.qw-print-page img')].map(e=>[e.naturalWidth,e.naturalHeight]),pages:b.querySelectorAll('.qw-print-page').length,rows:b.querySelector('.qw-task-number')?.innerText}));
 return{boxes,state,view:page.viewportSize()};
}
async function run(){
 const [file,out]=process.argv.slice(2);await fs.mkdir(out,{recursive:true});const b=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true}),r={sha:sha(await fs.readFile(file)),browser:b.version(),view:{width:2048,height:832},errors:[]};
 try{const ctx=await b.newContext({offline:true,viewport:r.view,deviceScaleFactor:1}),p=await ctx.newPage();p.on('pageerror',e=>r.errors.push(e.message));await p.goto(pathToFileURL(P.resolve(file)).href);const seed=await seedBank(p);await fs.writeFile(P.join(out,'ink01-synthetic-1498-backup.json'),JSON.stringify(seed.backup));await fs.writeFile(P.join(out,'ink01-synthetic-1498-spec.json'),JSON.stringify({id,number,prompt,geometry:seed.geometry}));await p.reload();
  const ui=await openBank(p);await setZoom(ui.ink);await ui.ink.locator('#pen').click();await setScroll(ui.sheet,0);await p.waitForTimeout(120);r.initial=await captureFacts(p,ui.ink,ui.sheet);await p.screenshot({path:P.join(out,'1498-top.png')});
  await setScroll(ui.sheet,Math.ceil(r.initial.boxes.figure.y+r.initial.boxes.figure.height-r.initial.boxes.iframe.y+14));await p.waitForTimeout(120);r.writing=await captureFacts(p,ui.ink,ui.sheet);await p.screenshot({path:P.join(out,'1498-writing.png')});
  A.equal(r.initial.state.rows,'1498.');A.equal(r.initial.state.zoom,1.47);A.deepEqual(r.initial.state.figure,[[840,828]]);A.ok(r.writing.state.y>0);A.equal(r.errors.length,0);r.pass=true;
 }finally{await b.close();await fs.writeFile(P.join(out,'baseline.json'),JSON.stringify(r,null,2));console.log(JSON.stringify(r));}
}
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={id,number,prompt,seedBank,restoreBank,openBank,setZoom,setScroll,captureFacts};
