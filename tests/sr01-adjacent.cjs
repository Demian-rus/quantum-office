/* SR01 adjacent workflows and narrow navigation: genuine ordinary UI, synthetic files only. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{pathToFileURL}=require('node:url');
const file=path.resolve(process.argv[2]),out=path.resolve(process.argv[3]),fixture=path.resolve(__dirname,'../content/author-kit/examples');
fs.mkdirSync(out,{recursive:true});
const r={sha:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),routes:[],atlas:[],errors:[],network:[]};
let b,c,p; (async()=>{try{
 b=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
 c=await b.newContext({offline:true,serviceWorkers:'block',viewport:{width:1366,height:768},acceptDownloads:true});
 p=await c.newPage();p.setDefaultTimeout(20000);p.on('pageerror',e=>r.errors.push(e.message));p.on('request',req=>{if(/^https?:/.test(req.url()))r.network.push(req.url())});p.on('dialog',d=>void d.accept());
 await p.goto(pathToFileURL(file).href);
 const go=async key=>{const el=p.locator('.qo-unified-shell [data-action=route][data-target="'+key+'"]').first();await el.click();await p.waitForFunction(k=>page===k,key);};
 for(const [w,h] of [[1024,768],[1366,768],[1920,1080]]){
  await p.setViewportSize({width:w,height:h}); await go('home'); await p.waitForTimeout(100);
  const items=await p.locator('.qo-unified-shell .modules').evaluate(nav=>Array.from(nav.querySelectorAll('button[data-action=route]'),b=>{const r=b.getBoundingClientRect(),n=nav.getBoundingClientRect(),span=b.querySelector('span');return {target:b.dataset.target,aria:b.getAttribute('aria-label')||b.title||b.textContent.trim(),inViewport:r.left>=n.left-1&&r.right<=n.right+1&&r.height>0,labelVisible:!!span&&getComputedStyle(span).display!=='none'&&span.getBoundingClientRect().width>0}}));
  assert.equal(items.length,10); assert.ok(items.every(x=>x.inViewport&&x.aria));
  for(const key of ['sheet','writer','slides','photo','diagnostics','work','bank','illustrations','studio']){await go(key);}
  r.routes.push({w,h,items,allOpened:true});
  await p.locator('[data-ms=atlas]').click();const atlas=p.locator('.qo-sci04-atlas[open]');await atlas.waitFor();
  await p.waitForTimeout(150);
  const geometry=await atlas.evaluate(d=>{const box=e=>{if(!e)return null;const t=e.getBoundingClientRect();return {x:t.x,y:t.y,w:t.width,h:t.height}};return {dialog:box(d),preview:box(d.querySelector('.qa-large')),svg:box(d.querySelector('.qa-large svg')),controls:Array.from(d.querySelectorAll('button')).filter(b=>b.textContent.includes('Редактировать копию')||b.getAttribute('aria-label')?.includes('Закрыть научный')).map(b=>({label:b.textContent||b.getAttribute('aria-label'),box:box(b)})),count:d.querySelector('[data-qa-count]')?.textContent};});
  const clip=geometry.dialog;assert.ok(clip.x>=-1&&clip.y>=-1&&clip.x+clip.w<=w+1&&clip.y+clip.h<=h+1);assert.ok(geometry.preview?.w>0&&geometry.preview?.h>0);
  await p.screenshot({path:path.join(out,'atlas-'+w+'.png')});r.atlas.push({w,h,...geometry});
  await atlas.getByRole('button',{name:'Закрыть научный атлас'}).click();await atlas.waitFor({state:'detached'});
 }
 await go('home');const chooser=p.waitForEvent('filechooser');await p.locator('[data-action=import]:visible').first().click();await (await chooser).setFiles(path.join(fixture,'group.qbook'));await p.waitForFunction(()=>page==='sheet'&&book()?.name==='Учебная группа');r.oldSheet='PASS';
 await go('writer');await p.locator('#qo-writer-file').setInputFiles(path.join(fixture,'period.qdoc'));await p.waitForFunction(()=>qoWriter.name!=='Новый документ');r.oldWriter=await p.evaluate(()=>qoWriter.name);
 await go('slides');await p.locator('#qo-slide-import-picker').setInputFiles(path.join(fixture,'period.qslides'));await p.waitForFunction(()=>qoSlides.name==='Период колебаний');r.oldSlides=await p.evaluate(()=>qoSlides.name);
 await go('home');await p.screenshot({path:path.join(out,'home-after-old-files.png')});
 assert.deepEqual(r.errors,[]);assert.deepEqual(r.network,[]);r.pass=true;
}catch(e){r.error=String(e.stack||e);process.exitCode=1;await p?.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});}finally{await b?.close();fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(r,null,2));console.log(JSON.stringify({pass:!!r.pass,error:r.error,routes:r.routes.length,atlas:r.atlas.map(x=>({w:x.w,preview:x.preview,svg:x.svg})),oldWriter:r.oldWriter,oldSlides:r.oldSlides}));}})();
