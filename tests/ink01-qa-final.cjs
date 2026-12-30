/* Independent INK01 gate. No real user databases, browser profiles or native app.
   node tests/ink01-qa-final.cjs <ordinary.html> <legacy-baseline-dir> <new-output-dir> [native-asset-dir]
   Exact standalone bytes for ordinary. For external entry use same production Bank/Studio host and
   disposable IndexedDB transport; switch just the iframe URL, not editor bytes or its logic.
   This checks external frontend assets, not an installed WebView2 or native SQLite. */
'use strict';
const fs=require('node:fs/promises'),P=require('node:path'),A=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const {execFileSync}=require('node:child_process');
const {restoreBank,openBank,setZoom,setScroll,id}=require('./ink01-fixture.cjs');
const {oldBook,stored,UIExport,studioOpen,fresh,launch,sha,digest}=require('./ink01-qa-compat.cjs');
const [file,base,out,native]=process.argv.slice(2);
// Publisher-only parent uses the exact native app.js and draft-bootstrap.js, plus an explicitly synthetic empty draft IPC. The Ink/print assets and CSP are not patched.
const sleep=n=>new Promise(r=>setTimeout(r,n));
async function waitFor(fn,what){let previous;for(let i=0;i<60;i++){try{const x=await fn();if(x)return x;}catch(e){previous=e;}await sleep(100);}throw Error('Timed out: '+what+(previous?' '+previous:''));}
async function pointer(ui,points,{cancel=false}={}){
 await ui.layer.evaluate((el,{points,cancel})=>{const fire=(kind,xy)=>{const c=new DOMPoint(...xy).matrixTransform(el.getScreenCTM());el.dispatchEvent(new PointerEvent(kind,{bubbles:true,cancelable:true,isPrimary:true,pointerType:'pen',pointerId:41,button:0,buttons:kind==='pointermove'||kind==='pointerdown'?1:0,pressure:/down|move/.test(kind)?.57:0,clientX:c.x,clientY:c.y}));};
 fire('pointerdown',points[0]);points.slice(1).forEach(pt=>fire('pointermove',pt));fire(cancel?'pointercancel':'pointerup',points.at(-1));},{points,cancel});
}
const count=ui=>ui.layer.locator('[data-stroke]').count();
const toolbar=(ui,k)=>ui.ink.locator('#'+k);
async function prepare(b,external){
 const a=await fresh(b,2048,832),{p,c}=a;a.failedRequests=[];p.setDefaultTimeout(8000);p.setDefaultNavigationTimeout(45000);
 if(!external){a.url=pathToFileURL(P.resolve(file)).href;await p.goto(a.url,{waitUntil:'domcontentloaded'});if(external)try{await p.waitForFunction(()=>typeof document.getElementById('independent-native-publisher')?.contentWindow?.qwPrintDocumentHTML==='function',undefined,{timeout:20000});}catch(e){const details=await Promise.all(p.frames().map(async f=>[f.url(),await f.evaluate(()=>({title:document.title,body:(document.body?.innerText||'').slice(0,350),scripts:[...document.scripts].map(x=>x.src).slice(0,4),ipc:typeof window.__TAURI__})).catch(()=>null)]));throw Error('Native publication host: '+JSON.stringify({details,assets:a.assetHits,errors:a.errors}));}return a;}
 const origin='https://ink01-independent.invalid/',allowed=new Set(await fs.readdir(native));a.url=origin+'host.html';a.assetHits=[];
 await c.route('**/*',async r=>{const u=new URL(r.request().url()),leaf=u.pathname.slice(1);
 if(u.origin+'/'!==origin||(!allowed.has(leaf)&&!['host.html','publisher-host.html','qa-draft-ipc.js'].includes(leaf))){a.failedRequests.push(u.href);return r.abort();}
 const ext=P.extname(leaf),mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8','.woff2':'font/woff2'}[ext]||'application/octet-stream';
 if(leaf!=='host.html')a.assetHits.push(leaf);
 const headers=(leaf==='ink.html'||leaf==='publisher-host.html')?{'content-security-policy':JSON.parse(await fs.readFile(P.resolve(__dirname,'../src-tauri/tauri.conf.json'),'utf8')).app.security.csp}:{};
 let body;if(leaf==='publisher-host.html')body=(await fs.readFile(P.join(native,'index.html'),'utf8')).replace('<script src="draft-bootstrap.js">','<script src="qa-draft-ipc.js"></script><script src="draft-bootstrap.js">');else if(leaf==='qa-draft-ipc.js')body=String(()=>{const rows={};window.__TAURI__={event:{listen:async()=>()=>{}},core:{invoke:async(cmd,p)=>{if(cmd==='draft_load')return rows;if(cmd==='draft_write'){for(const v of p.changes)rows[v.key]={value:v.value,revision:v.revision+1};return rows;}throw Error('Isolated publisher: native command unavailable '+cmd);}}};});else body=await fs.readFile(leaf==='host.html'?file:P.join(native,leaf));
 return r.fulfill({contentType:mime,headers,body:leaf==='qa-draft-ipc.js'?'('+body+')()':body});});
// Keep a true secure same-origin parent and ordinary repository; select just the external native editor route.
 await c.addInitScript(()=>{if(top!==window)return;document.addEventListener('DOMContentLoaded',()=>{const f=document.createElement('iframe');f.hidden=true;f.id='independent-native-publisher';f.src='publisher-host.html';document.body.append(f);},{once:true});const d=Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype,'srcdoc');Object.defineProperty(HTMLIFrameElement.prototype,'srcdoc',{...d,set(v){if(this.studioInk||this.parentElement?.matches('.qw-ink-embedded,.qw-ink-dialog')){const printer=document.getElementById('independent-native-publisher')?.contentWindow;if(!this.studioInk){if(typeof printer?.qwPrintDocumentHTML!=='function')throw Error('Native publication host not ready');QuantumOfficeInkHost.office.qwPrintDocumentHTML=(...args)=>printer.qwPrintDocumentHTML(...args);}this.src='ink.html';return;}d.set.call(this,v);}});});
 await p.goto(a.url,{waitUntil:'domcontentloaded'});if(external)try{await p.waitForFunction(()=>typeof document.getElementById('independent-native-publisher')?.contentWindow?.qwPrintDocumentHTML==='function',undefined,{timeout:20000});}catch(e){const details=await Promise.all(p.frames().map(async f=>[f.url(),await f.evaluate(()=>({title:document.title,body:(document.body?.innerText||'').slice(0,350),scripts:[...document.scripts].map(x=>x.src).slice(0,4),ipc:typeof window.__TAURI__})).catch(()=>null)]));throw Error('Native publication host: '+JSON.stringify({details,assets:a.assetHits,errors:a.errors}));}return a;
}
async function verifyEntry(ui,external){
 const url=await toolbar(ui,'bar').evaluate(el=>el.ownerDocument.location.href);
 A.ok(external?url.endsWith('/ink.html'):url==='about:srcdoc','wrong Ink resource '+url);
 await toolbar(ui,'ink01-view').waitFor({state:'attached'});return url;
}
async function docCompare(p,ui,n){const actual=await stored(p);A.deepEqual(actual.ink.ink,oldBook(n));A.equal(await count(ui),oldBook(n).pages[0].strokes.length);return actual.ink;}
async function restore(p,n,baseline){const data=await fs.readFile(P.join(base,'legacy-v'+n+'.json'));A.equal(sha(data),baseline.backup);await restoreBank(p,JSON.parse(data));await p.reload();}
async function uiCancelAndSave(p,ui,n,ref,row){
 const prior=await stored(p),before=await count(ui);await toolbar(ui,'pen').click();
 const stroke=[[32,158],[40,164],[45,157],[54,160]];
 await pointer(ui,stroke,{cancel:true});A.equal(await count(ui),before,'pointer cancellation must not commit');
 await pointer(ui,stroke);A.equal(await count(ui),before+1);
 await toolbar(ui,'undo').click();A.equal(await count(ui),before);await toolbar(ui,'redo').click();A.equal(await count(ui),before+1);
 const back=p.locator('[data-qw-action=bank-edit-back]');let confirmed='';
 p.once('dialog',async d=>{confirmed=d.message();await d.dismiss();});await back.click();A.ok(await ui.layer.isVisible());A.equal(await count(ui),before+1);A.ok(confirmed,'dirty discard prompt');
 p.once('dialog',async d=>{await d.accept();});await back.click();await p.locator('[data-bank-ink-mount]').waitFor({state:'detached'});
 A.deepEqual((await stored(p)).ink,prior.ink,'discard changed stored bank record');row.cancelled=true;
 await p.reload();ui=await openBank(p);await docCompare(p,ui,n);await toolbar(ui,'pen').click();await pointer(ui,stroke);A.equal(await count(ui),before+1);
 await p.locator('[data-qw-action=bank-edit-save]').click();await p.locator('[data-bank-ink-mount]').waitFor({state:'detached'});
 const saved=(await stored(p)).ink;A.equal(saved.ink.pages.length,2);A.deepEqual(saved.ink.pages[0].strokes.slice(0,before),oldBook(n).pages[0].strokes);
 A.deepEqual(saved.ink.pages[1],oldBook(n).pages[1]);A.equal(saved.sourceHash,ref.source);A.equal(saved.ink.pages[0].strokes.length,before+1);
 await p.reload();ui=await openBank(p);A.equal(await count(ui),before+1);A.deepEqual((await stored(p)).ink,saved);row.roundtrip={sha:saved.sha256,model:digest(saved.ink),oldStrokes:before,strokes:before+1,sameSource:true};
}
async function bankRoute(b,external,evidence,n,ref,row){
 const a=await prepare(b,external);const {p}=a;
 try{await restore(p,n,ref);const ui=await openBank(p);row.entry=await verifyEntry(ui,external);await setZoom(ui.ink,1.47);await setScroll(ui.sheet,512);
 const rec=await docCompare(p,ui,n);A.equal(digest(rec.ink),ref.model);A.equal(rec.sha256,ref.attachment);A.equal(rec.sourceHash,ref.source);
 row.pre={sha:rec.sha256,model:ref.model,source:ref.source,diagram:await ui.sheet.locator('.qw-print-page img').first().evaluate(i=>[i.naturalWidth,i.naturalHeight])};A.deepEqual(row.pre.diagram,[840,828]);
 if(!external||n===3){row.png=await UIExport(p,ui.ink,evidence,{name:'v'+n+'-export.png'});row.pdf=await UIExport(p,ui.ink,evidence,{format:'pdf',range:'all',name:'v'+n+'-export.pdf'});
 A.deepEqual((await stored(p)).ink,rec,'exports must not rewrite record');
 const parsed=execFileSync(process.env.QO_QA_PYTHON||'python',[P.join(__dirname,'ink01-qa-exports.py'),P.join(base,'legacy-v'+n+'-export'),P.join(evidence,'v'+n+'-export')],{encoding:'utf8'});row.independent=JSON.parse(parsed);}
 await uiCancelAndSave(p,ui,n,ref,row);A.deepEqual(a.errors,[]);if(external){A.ok(a.assetHits.includes('ink.html'));row.nativeResources=[...new Set(a.assetHits)];}row.pass=true;
 }catch(e){row.error=e.stack;await p.screenshot({path:P.join(evidence,'v'+n+'-failure.png')}).catch(()=>{});throw e;}finally{await a.c.close();}
}
async function studioRoute(b,external,evidence,row){
 const a=await prepare(b,external),{p}=a;try{const title='INK01 synthetic Studio QA';let ui=await studioOpen(p,title);row.entry=await verifyEntry(ui,external);A.equal(await count(ui),0);await toolbar(ui,'pen').click();
 await pointer(ui,[[45,55],[49,59],[52,56],[57,61]]);A.equal(await count(ui),1);
 await toolbar(ui,'undo').click();A.equal(await count(ui),0);await toolbar(ui,'redo').click();A.equal(await count(ui),1);
 await toolbar(ui,'add').click();await waitFor(()=>ui.sheet.locator('.ink-layer').count().then(x=>x===2),'two actual Studio pages');const model=()=>p.evaluate(()=>structuredClone(document.querySelector('.ms-ink-frame').studioInk.item.model));const m=await model();A.equal(m.pages.length,2);A.equal(m.pages[0].strokes.length,1);
 // Studio autosaves on return to its catalog; its bank-only save button is intentionally hidden.
 await toolbar(ui,'back').click();await p.locator('.ms-ink-frame').waitFor({state:'detached'});
 await p.reload();await p.locator('.global-bar [data-target="studio"]').click();await p.locator('[data-material-id]').filter({hasText:title}).first().click();await ui.layer.waitFor();A.deepEqual(await model(),m);
 row.reopened={model:digest(m),pages:2,strokes:1};A.deepEqual(a.errors,[]);row.pass=true;
 }catch(e){row.error=e.stack;await p.screenshot({path:P.join(evidence,'studio-failure.png')}).catch(()=>{});throw e;}finally{await a.c.close();}
}
async function main(){await fs.mkdir(out,{recursive:true});const baseline=JSON.parse(await fs.readFile(P.join(base,'legacy-baseline.json'),'utf8'));
 A.equal(baseline.sha,'d2b626fe9b3f076babacb4868181cb84cfdaeb379292dcc818fb49685fb6715d');
 const b=await launch(),report={browser:b.version(),standalone:sha(await fs.readFile(file)),baseline:baseline.sha,routes:[],limitations:'Headless Chromium in disposable synthetic profile. External editor uses real Bank/Studio hosts over isolated browser transport; no installed application, WebView2, native SQLite or physical stylus tested.'};
 try{if(native){report.native={};for(const f of (await fs.readdir(native)).filter(x=>/^ink(?:\.|-)/i.test(x)))report.native[f]=sha(await fs.readFile(P.join(native,f)));}
 for(const external of (native?(process.env.QO_QA_MODES==='external'?[true]:[false,true]):[false])){const mode=external?'external':'ordinary',evidence=P.join(out,mode);await fs.mkdir(evidence,{recursive:true});for(const route of (process.env.QO_QA_ONLY==='studio'?['studio']:process.env.QO_QA_ONLY==='geometry'?['geometry']:[1,3,'studio'])){const row={mode,route};report.routes.push(row);try{if(route==='studio')await studioRoute(b,external,evidence,row);else await bankRoute(b,external,evidence,route,baseline.rows.find(r=>r.version===route),row);}catch(e){process.exitCode=1;console.error(mode,route,e.message);}await fs.writeFile(P.join(out,'candidate-qa.json'),JSON.stringify(report,null,2));console.log(mode,route,row.pass?'PASS':'RED');}}}
 finally{await b.close();report.pass=report.routes.every(r=>r.pass);await fs.writeFile(P.join(out,'candidate-qa.json'),JSON.stringify(report,null,2));}}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={pointer,prepare,verifyEntry};
