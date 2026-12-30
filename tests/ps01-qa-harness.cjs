/* Independent, offline PS01 acceptance. Run against an exact ordinary standalone.
 * QO_QA_OUT, QO_HTML, PLAYWRIGHT_MODULE_PATH, QO_CHROME optional.
 * Disposable Chromium profiles only; no installed Office/native input. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const source=path.resolve(process.env.QO_HTML||'Quantum-Office.html'),out=path.resolve(process.env.QO_QA_OUT||'evidence/ps01-qa');
const url=pathToFileURL(source).href, hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const waitPaint=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
function launch(){return chromium.launch({headless:true,...(process.env.QO_CHROME?{executablePath:process.env.QO_CHROME}:{}),args:['--disable-background-networking','--disable-component-update','--no-default-browser-check','--no-first-run']});}
async function fresh(b,viewport={width:1366,height:768}){
 const ctx=await b.newContext({viewport,acceptDownloads:true,locale:'ru-RU',reducedMotion:'reduce'}),p=await ctx.newPage(),errors=[],network=[];
 await ctx.route(/^https?:\/\//i,route=>{network.push(route.request().url());return route.abort()});
 p.on('pageerror',e=>errors.push(e.message));const t=performance.now();await p.goto(url,{waitUntil:'load'});await waitPaint(p);
 return {ctx,p,errors,network,ms:+(performance.now()-t).toFixed(2)};
}
async function controls(p){return p.locator('button:visible, [role=button]:visible, a:visible, input:visible,select:visible,textarea:visible').evaluateAll(els=>els.map(e=>({label:e.getAttribute('aria-label')||e.innerText?.trim()||e.getAttribute('title')||e.getAttribute('placeholder')||'',id:e.id,act:e.dataset.action||'',route:e.dataset.route||'',type:e.type})))}
async function goPhoto(p){
 const candidates=[p.getByRole('button',{name:/^Фото(?:\s|$)/}),p.getByRole('link',{name:/^Фото(?:\s|$)/}),p.locator('[data-route="photo"]:visible'),p.locator('[data-view="photo"]:visible'),p.getByRole('button',{name:'Фоторедактор',exact:true})];
 for(const c of candidates)if(await c.count()){await c.first().click();await waitPaint(p);return;}
 throw Error('Фото entry not found: '+JSON.stringify(await controls(p)).slice(0,6000));
}
async function procMetrics(p){const s=await p.context().newCDPSession(p);await s.send('Performance.enable');const r=await s.send('Performance.getMetrics');await s.detach();return Object.fromEntries(r.metrics.filter(x=>['JSHeapUsedSize','JSHeapTotalSize','Nodes','LayoutCount','TaskDuration'].includes(x.name)).map(x=>[x.name,x.value]))}
async function baseline(){
 fs.mkdirSync(out,{recursive:true});const b=await launch(),runs=[];try{
 for(let i=0;i<5;i++){const {ctx,p,errors,network,ms}=await fresh(b);let row={homeReadyMs:ms,homeMetrics:await procMetrics(p)};if(!i)fs.writeFileSync(path.join(out,'home-controls.json'),JSON.stringify(await controls(p),null,2));const t=performance.now();await goPhoto(p);row.photoSwitchMs=+(performance.now()-t).toFixed(2);row.photoMetrics=await procMetrics(p);row.errors=errors;row.network=network;assert.equal(network.length,0);assert.equal(errors.length,0);if(!i){await p.screenshot({path:path.join(out,'photo.png')});fs.writeFileSync(path.join(out,'photo-controls.json'),JSON.stringify(await controls(p),null,2));}runs.push(row);await ctx.close();}
 const med=k=>runs.map(r=>r[k]).sort((a,b)=>a-b)[2];const report={method:'5 fresh Chromium contexts; warm browser & OS cache, file://, blocked HTTP(S); load + two rAF; heap via Chromium Performance, not process RSS; route via visible nav',browser:b.version(),platform:process.platform,arch:process.arch,source:path.basename(source),sha256:hash(fs.readFileSync(source)),fileBytes:fs.statSync(source).size,medianHomeMs:med('homeReadyMs'),medianPhotoMs:med('photoSwitchMs'),runs};fs.writeFileSync(path.join(out,'perf.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 }finally{await b.close();}
}
module.exports={fs,path,assert,source,out,url,hash,launch,fresh,waitPaint,controls,goPhoto,procMetrics};
if(require.main===module)baseline().catch(e=>{console.error(e);process.exitCode=1;});