/* Studio/SD01 – use the real usable section width, not the browser viewport.
   node tests/sd01-scenario-head.cjs <ordinary HTML> <evidence directory> [--baseline] */
const {chromium}=require('playwright'),fs=require('node:fs/promises'),P=require('node:path');
const {pathToFileURL}=require('node:url'),{createHash}=require('node:crypto');
const [file,out,mode]=process.argv.slice(2);
(async()=>{
 await fs.mkdir(out,{recursive:true});
 const result={sha:createHash('sha256').update(await fs.readFile(file)).digest('hex'),rows:[],errors:[]};
 const browser=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 try{for(const [width,height] of [[1024,768],[1366,768],[1440,900],[2048,750]]){
  const c=await browser.newContext({offline:true,viewport:{width,height}}),p=await c.newPage();p.setDefaultTimeout(7500);p.on('pageerror',e=>result.errors.push(e.message));
  try{
   await p.goto(pathToFileURL(P.resolve(file)).href);await p.locator('.global-bar [data-target="studio"]').click();await p.locator('[data-ms=list]').waitFor();
   const doc=await p.evaluate(()=>{const d=materialNew('script');d.title='Равноускоренное движение тела по наклонной плоскости с учётом силы трения';d.blocks[0].title='Раздел № 1: Ёлка, Йод и ускорение, м/с²';d.blocks[0].time='00:00–00:30';d.blocks[0].items[0].source='Синтетический видеосценарий';return d;});
   await p.locator('#material-file').setInputFiles({name:'scenario.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});await p.locator('.ms-page').waitFor();
   for(const side of ['left','right']){const b=p.locator('[data-ms="'+side+'"]');if(await b.getAttribute('aria-expanded')!=='true')await b.click();}
   await p.evaluate(()=>document.fonts.ready);const h=p.locator('.ms-section-head').first();await h.scrollIntoViewIfNeeded();
   const g=await h.evaluate(n=>{const box=x=>{const b=x.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,r:b.right,b:b.bottom};};
    return {header:box(n),title:box(n.querySelector('[data-block=title]')),timing:box(n.querySelector('.ms-timing')),menu:box(n.querySelector('summary'))};});
   const narrow=g.header.w<=650,passed=narrow?(g.title.b<=g.timing.y+.5&&g.title.w>=g.header.w*.65):(g.title.r<=g.timing.x&&g.timing.r<=g.menu.x);
   await h.screenshot({path:P.join(out,width+'-scenario.png')});result.rows.push({width,height,narrow,passed,...g});
  }finally{await c.close();}
 }}finally{await browser.close();await fs.writeFile(P.join(out,'scenario-head.json'),JSON.stringify(result,null,2));}
 console.log(JSON.stringify(result.rows.map(r=>[r.width,r.passed,r.title.w,r.header.w])));
 if(result.errors.length||mode!=='--baseline'&&result.rows.some(r=>!r.passed))process.exitCode=1;
})().catch(err=>{console.error(err);process.exitCode=1;});
