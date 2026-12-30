/* Actual tab zoom in private headless Microsoft Edge; does not drive owner desktop.
 * Seed opens from a real, independent v1 file, not test-only app APIs. */
const {fs,path,assert,source,out,url,hash,waitPaint,controls,goPhoto}=require('./ps01-qa-harness.cjs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const fixtures=path.resolve(process.env.QO_QA_FIXTURES||path.join(path.dirname(out),'fixtures'));
async function main(){
 fs.mkdirSync(out,{recursive:true});const ext=path.join(out,'_test-zoom-extension');fs.mkdirSync(ext,{recursive:true});fs.writeFileSync(path.join(ext,'manifest.json'),JSON.stringify({name:'Temporary PS01 zoom QA',version:'1.0',manifest_version:3,permissions:['tabs'],background:{service_worker:'zoom.js'}}));fs.writeFileSync(path.join(ext,'zoom.js'),'chrome.runtime.onInstalled.addListener(()=>{});');
 const cx=await chromium.launchPersistentContext('',{channel:'chromium',executablePath:process.env.QO_CHROME,headless:true,offline:true,viewport:null,acceptDownloads:true,args:['--window-size=1366,855','--disable-features=DisableLoadExtensionCommandLineSwitch,ExtensionManifestV2Unsupported','--disable-extensions-except='+ext,'--load-extension='+ext]});
 const results=[],errors=[];try{
 const p=cx.pages()[0],worker=cx.serviceWorkers()[0]||await cx.waitForEvent('serviceworker',{timeout:15000}),cd=await cx.newCDPSession(p),{windowId}=await cd.send('Browser.getWindowForTarget');p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(e.message));const network=[];await cx.route(/^https?:\/\//i,r=>{network.push(r.request().url());return r.abort()});await p.goto(url);await goPhoto(p);
 await p.locator('#qo-photo-file').setInputFiles(path.join(fixtures,'legacy-synthetic.qstudio'));await p.waitForFunction(()=>qoPhotoStrokes.some(o=>o.id==='legacy-a'));await waitPaint(p);
 const setZoom=k=>worker.evaluate(async ({url,k})=>{const t=(await chrome.tabs.query({})).find(t=>t.url===url);if(!t)throw Error('test tab missing');await chrome.tabs.setZoom(t.id,k);return chrome.tabs.getZoom(t.id);},{url,k});
 async function dims(w,h,k){await setZoom(1);const border=await p.evaluate(()=>[outerWidth-innerWidth,outerHeight-innerHeight]);await cd.send('Browser.setWindowBounds',{windowId,bounds:{width:w+border[0],height:h+border[1]}});assert.equal(await setZoom(k),k);await waitPaint(p);}
 async function theme(key){await p.locator('[data-action="theme-toggle"]:visible').click();await p.locator('#qa-choice').selectOption(key==='custom'?'light':key);if(key==='custom'){await p.locator('[data-qa-tab="colors"]').click();await p.locator('#qa-color').fill('#f0ebdd');await p.locator('#qa-color').press('Tab');}await p.locator('[data-qa="close"]').click();await waitPaint(p);assert.equal(await p.locator('html').getAttribute('data-qo-appearance'),key);}
 let expected;
 for(const th of ['light','dark','custom']){
 await dims(1366,768,1);await theme(th);
 for(const [w,h] of [[1366,768],[2047,746],[1024,768]])for(const k of [1,1.25,1.5]){
 const key=th+'-'+w+'x'+h+'-'+k;const row={key,w,h,tabZoom:k,theme:th};try{
 await dims(w,h,k);const fit=p.locator('[data-action="photo-fit"]:visible,[data-ps-act="fit"]:visible');if(await fit.count())await fit.first().click();
 row.layout=await p.evaluate(()=>{
 const c=document.querySelector('#qo-photo-canvas'),r=c?.getBoundingClientRect(),bw=innerWidth,bh=innerHeight;const visible=r?Math.max(0,Math.min(r.right,bw)-Math.max(r.left,0))*Math.max(0,Math.min(r.bottom,bh)-Math.max(0,r.top)):0,canvas=r?[+r.width.toFixed(2),+r.height.toFixed(2)]:[0,0];const main=document.querySelector('main.ps-editor')||document.getElementById('photo-view')||document.body;return {vw:bw,vh:bh,pixelRatio:devicePixelRatio,canvas,visibleCanvasPx:Math.round(visible),bodyOverflow:Math.round(document.documentElement.scrollWidth-bw),theme:document.documentElement.dataset.qoAppearance,canvasAttached:!!c?.isConnected,focusLost:document.activeElement===null};
 });assert.ok(row.layout.canvasAttached&&row.layout.visibleCanvasPx>6000,'no visible work surface');assert.ok(row.layout.bodyOverflow<=3,'horizontal document overflow '+row.layout.bodyOverflow);
 const state=await p.evaluate(()=>({strokes:qoPhotoStrokes,bg:qoPhotoBG,width:qoPhotoCanvasW,height:qoPhotoCanvasH,transparent:qoPhotoTransparent})),sh=hash(Buffer.from(JSON.stringify(state)));if(!expected)expected=sh;assert.equal(sh,expected,'theme/scale changed authored data');
 await p.keyboard.press('Tab');row.visibleFocus=await p.evaluate(()=>{const e=document.activeElement,r=e?.getBoundingClientRect();return e&&e!==document.body&&r&&r.width>0&&r.height>0});if(!row.visibleFocus){const boundary=await p.evaluate(()=>document.activeElement===document.body);assert.ok(boundary,'focus went to an invisible document element');await p.keyboard.press('Tab');const first=await p.evaluate(()=>{const e=document.activeElement,r=e?.getBoundingClientRect();return e?.dataset.action==='focus-workspace'&&r.width>0&&r.height>0});assert.ok(first,'keyboard traversal did not return to first visible skip command');await p.keyboard.press('Shift+Tab');await p.keyboard.press('Shift+Tab');const last=await p.evaluate(()=>document.activeElement?.dataset.action||document.activeElement?.dataset.psAct);assert.ok(last==='photo-fit'||last==='fit','reverse navigation did not restore Fit: '+last);row.focusBoundary='native browser chrome → skip → Shift+Tab ×2 → Fit';row.visibleFocus=true;}
 // Exercise real hit-testing, not just canvas dimensions: blank => no target, then known off-centre object.
 const pressWorld=async(x,y)=>{const a=await p.evaluate(({x,y})=>{const c=document.querySelector('#qo-photo-canvas'),r=c.getBoundingClientRect();return {x:r.x+r.width*x/qoPhotoCanvasW,y:r.y+r.height*y/qoPhotoCanvasH};},{x,y});await p.mouse.click(a.x,a.y);await waitPaint(p);};
 await pressWorld(350,150);assert.equal(await p.evaluate(()=>qoPhotoSelection().length),0,'blank position hit a layer');await pressWorld(112,72);row.hitAtZoom=await p.evaluate(()=>qoPhotoSelection().map(o=>o.id));assert.deepEqual(row.hitAtZoom,['legacy-a'],'pointer missed known rectangle');await pressWorld(350,150);
 if(k===1||th==='custom'&&w===1024||th==='dark'&&w===2047)await p.screenshot({path:path.join(out,key+'.png')});row.pass=true;
 }catch(e){row.pass=false;row.error=e.message;try{await p.screenshot({path:path.join(out,key+'-fail.png')})}catch{}}
 results.push(row);
 }}
 const data={sha:hash(fs.readFileSync(source)),cases:results.length,passed:results.filter(x=>x.pass).length,results,errors,network};fs.writeFileSync(path.join(out,'matrix.json'),JSON.stringify(data,null,2));console.log(JSON.stringify({cases:data.cases,passed:data.passed,fail:results.filter(x=>!x.pass),errors,network}));if(results.some(x=>!x.pass)||errors.length||network.length)process.exitCode=1;
 }finally{await cx.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});