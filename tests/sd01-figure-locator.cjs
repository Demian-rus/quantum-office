
/* SD01/F07: actual figure navigator and full-width metadata.
   node tests/sd01-figure-locator.cjs <ordinary HTML> <evidence directory> [--baseline] */
const {chromium}=require('playwright'),fs=require('node:fs/promises'),P=require('node:path');
const {pathToFileURL}=require('node:url'),{createHash}=require('node:crypto');
const [file,out,mode]=process.argv.slice(2);
(async()=>{
 await fs.mkdir(out,{recursive:true});
 const result={sha:createHash('sha256').update(await fs.readFile(file)).digest('hex'),rows:[],errors:[]};
 const browser=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 result.browser=browser.version();
 try{for(const width of [1366,1024]){
  const c=await browser.newContext({offline:true,viewport:{width,height:768}}),p=await c.newPage();p.setDefaultTimeout(7500);p.on('pageerror',e=>result.errors.push(e.message));
  try{
   await p.goto(pathToFileURL(P.resolve(file)).href);await p.locator('.global-bar [data-target="studio"]').click();await p.locator('[data-ms=list]').waitFor();
   const doc=await p.evaluate(()=>{
    const d=materialNew('post');d.title='Можно ли складывать знаменатели дробей?';
    const b=d.blocks[0];b.items[0].source='Проверка рассуждений.';
    const canvas=document.createElement('canvas');canvas.width=360;canvas.height=120;const g=canvas.getContext('2d');g.fillStyle='#196954';g.fillRect(0,0,360,120);g.fillStyle='#fff';g.font='24px Georgia';g.fillText('1/2 + 1/3',20,60);
    for(const caption of ['Проверяемое равенство','После приведения к общему знаменателю'])b.items.push({id:materialId(),kind:'image',width:60,align:'center',caption,data:canvas.toDataURL('image/png')});
    return d;
   });
   await p.locator('#material-file').setInputFiles({name:'locator.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});await p.locator('.ms-page').waitFor();
   for(const side of ['left','right']){const b=p.locator('[data-ms="'+side+'"]');if(await b.getAttribute('aria-expanded')!=='true')await b.click();}
   const nav=p.locator('.ms-figure-index');await nav.locator('summary').click();await nav.locator('.ms-figure-results button').last().waitFor();
   await p.evaluate(()=>document.fonts.ready);const row={width,geometry:await nav.locator('.ms-figure-results button').evaluateAll(nodes=>nodes.map(n=>{const box=x=>{let b=x.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,r:b.right,b:b.bottom};};
    const strong=n.querySelector('strong'),meta=n.querySelector('small');
    return {button:box(n),caption:box(strong),meta:box(meta),text:meta.textContent};})),checks:[]};
   const add=(name,ok)=>row.checks.push({name,ok:!!ok});
   const breakage=await nav.locator('.ms-figure-results small').evaluateAll(nodes=>nodes.map(n=>{let txt=n.firstChild,t=txt.textContent,i=t.indexOf('Изображение'),r=document.createRange();r.setStart(txt,i);r.setEnd(txt,i+'Изображение'.length);return [...r.getClientRects()].filter(a=>a.width>0).length!==1;}));
   row.breakage=breakage;add('both figure types fit whole words',breakage.every(v=>!v));add('captions followed by metadata on their own full width rows',row.geometry.every(x=>x.meta.y>=x.caption.b-0.1&&Math.abs(x.caption.x-x.meta.x)<.1&&x.meta.w>=x.button.w-15));
   const last=nav.locator('.ms-figure-results button').last();const pos=await last.evaluate(n=>{const b=n.getBoundingClientRect();return [[.5,.5],[.12,.5],[.88,.5],[.5,.14],[.5,.86]].every(([x,y])=>n.contains(document.elementFromPoint(b.x+b.width*x,b.y+b.height*y)));});add('five inner hit points belong to figure locator',pos);
   await nav.screenshot({path:P.join(out,width+'-list.png')});await last.click();add('click opens selected figure inspector',await p.locator('[data-ms=object-properties] h2').innerText()==='Изображение');add('selected ID corresponds to second figure',await p.evaluate(id=>materialSession.active===id,doc.blocks[0].items.at(-1).id));
   const field=nav.getByRole('searchbox');await field.fill('равенство');add('caption filter returns just first result',await nav.locator('.ms-figure-results button').count()===1&&await nav.locator('.ms-figure-results strong').innerText()==='Проверяемое равенство');
   await field.fill('Изображение');add('type search returns both',await nav.locator('.ms-figure-results button').count()===2);await field.fill('неизвестный термин');add('empty search reports no figure',await nav.locator('.ms-figure-results button').count()===0&&await nav.locator('output').innerText()==='Рисунков не найдено');
   result.rows.push(row);
  }finally{await c.close();}
 }}finally{await browser.close();await fs.writeFile(P.join(out,'figure-locator.json'),JSON.stringify(result,null,2));}
 console.log(JSON.stringify(result.rows.map(r=>[r.width,r.checks.filter(c=>c.ok).length,r.checks.length,r.breakage])));
 if(result.errors.length||mode!=='--baseline'&&result.rows.some(r=>r.checks.some(c=>!c.ok)))process.exitCode=1;
})().catch(err=>{console.error(err);process.exitCode=1;});
