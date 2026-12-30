#!/usr/bin/env node
// Quantum Design 01: synthetic-profile, offline application visual acceptance.
'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'), sizes=[[1280,720],[1366,768],[1920,1080],[2560,1440],[3840,2160]],scales=[1,1.25,1.5,2],themes=['light','dark'];
const modules={home:'.launcher-tile',sheet:'#grid-scroll',writer:'#qo-writer-page',slides:'#qo-slides-title',photo:'#qo-photo-canvas',studio:'#material-studio button',work:'[data-workspace="work"] button',bank:'[data-workspace="bank"] button',diagnostics:'[data-workspace="diagnostics"] button',illustrations:'#qo-illustration-library button',templates:'main button',equation:'dialog.qw-equation-editor[open] [data-eq-build]',ink:'dialog.qw-ink-dialog[open] iframe'};
const arg=Object.fromEntries(process.argv.slice(2).map(s=>{const i=s.indexOf('=');return i<0?[s,true]:[s.slice(0,i),s.slice(i+1)];}));
if(arg['--help']){console.log('node scripts/design-visual.cjs --html=dist/index.html --out=NEW_DIRECTORY [--chromium=/path/to/chrome] [--channel=msedge] [--smoke] [--modules=studio,photo,ink] [--shots=representative|all|none] [--compare=baseline_report.json] [--strict]');process.exit(0);}
const selected=arg['--modules']?arg['--modules'].split(','):Object.keys(modules);for(const m of selected)assert.ok(modules[m],'unknown module '+m);
const html=path.resolve(arg['--html']||path.join(root,'dist/index.html')),out=arg['--out']?path.resolve(arg['--out']):fs.mkdtempSync(path.join(os.tmpdir(),'qo-design-'));
fs.mkdirSync(out,{recursive:true});assert.equal(fs.readdirSync(out).length,0,'Choose empty evidence directory; no overwriting evidence');
const shots=arg['--shots']||'representative';assert.ok(['all','none','representative'].includes(shots));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex'),file=fs.readFileSync(html),issues=[],results=[],crashes=[],traffic=[];
const report={schema:1,started:new Date().toISOString(),artifactSHA256:hash(file),html:path.basename(html),platform:process.platform,scaleModel:'physical width/height divided by scale = Chromium CSS viewport; Chromium deviceScaleFactor = scale. Not native Windows DPI or browser Ctrl+plus.',selected,shots,results,crashes,traffic,issues};
const write=(k,v)=>fs.writeFileSync(path.join(out,k),JSON.stringify(v,null,2));
let origin,browser,server;
const selectors='button,a[href],input:not([type="hidden"]),select,textarea,[role="button"],[role="tab"],[role="menuitem"]';
function auditDOM(selector){
 const vis=n=>{const r=n.getBoundingClientRect(),s=getComputedStyle(n);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&!n.closest('[inert],[hidden]');};
 const viewport={width:innerWidth,height:innerHeight},inside=r=>r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight;
 const out=[],actions=[],items=[],rgb=x=>{const v=x.match(/[\d.]+/g);return v?.length>=3?v.map(Number):null;};
 const lum=a=>a.slice(0,3).map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4).reduce((a,n,i)=>a+n*[.2126,.7152,.0722][i],0);
 function identify(n){return n.id||['data-action','data-qw-action','data-ms','data-eq-tool','data-tool','data-target'].map(k=>n.getAttribute(k)).filter(Boolean).join(':')||n.getAttribute('aria-label')||n.getAttribute('title')||(n.innerText||'').trim().slice(0,60)||n.tagName;}
 const issue=(type,control,more={})=>out.push({type,control,...more});
 const scroll=(n,axis)=>{while(n&&n!==document.body){if(/auto|scroll/.test(getComputedStyle(n)[axis==='x'?'overflowX':'overflowY']))return true;n=n.parentElement;}return false;};
 for(const n of document.querySelectorAll(selector)){if(!vis(n))continue;const r=n.getBoundingClientRect(),id=identify(n),s=getComputedStyle(n);for(const attr of ['data-action','data-qw-action','data-ms','data-eq-tool','data-tool','data-target']){const v=n.getAttribute(attr);if(v)actions.push(attr+'='+v);}
 if((r.left< -2||r.right>innerWidth+2)&&!scroll(n.parentElement,'x'))issue('outside-x',id,{left:Math.round(r.left),right:Math.round(r.right)});
 if(!inside(r))continue;
 const tx=(n.innerText||'').trim(),lab=n.getAttribute('aria-label')||n.getAttribute('title')||tx||Array.from(n.labels||[]).map(x=>x.textContent).join('')||(n.getAttribute('aria-labelledby')||'').split(' ').map(k=>document.getElementById(k)?.textContent||'').join('').trim()||(n.tagName==='IMG'?n.alt:'');
 if(!lab&&!n.closest('label'))issue('name-review',id);
 const icon=n.querySelector('svg'),btn=n.matches('button,[role="button"],[role="tab"]');
 if(btn&&tx&&/^(?:\p{Extended_Pictographic}|[\u2190-\u21ff\u2300-\u23ff\u2500-\u27bf\uFE0F]){1,4}$/u.test(tx)&&!n.closest('.qw-equation-editor,[data-eq-build]')&&!icon)issue('symbol-only-review',id);
 if(btn&&!tx&&!icon&&!n.querySelector('img,canvas,math')&&s.backgroundImage==='none'&&!n.className.toString().match(/swatch|color/))issue('icon-review',id);
 if(icon){const ir=icon.getBoundingClientRect();if(ir.width<1||ir.height<1||!icon.querySelector('path,circle,rect,line,polyline,polygon,ellipse,use,text,image'))issue('empty-svg',id);}
 if(tx&&n.clientWidth&&n.scrollWidth>n.clientWidth+2&&/hidden|clip/.test(s.overflowX))issue('clipped-label',id,{extra:n.scrollWidth-n.clientWidth});
 if(btn&&!n.disabled&&Math.min(r.width,r.height)<23.5)issue('small-target-review',id,{w:Math.round(r.width),h:Math.round(r.height)});
 if(tx&&!n.disabled){const fg=rgb(s.color);let bg=null,skip=false;for(let p=n;p;p=p.parentElement){const cs=getComputedStyle(p),col=rgb(cs.backgroundColor);if(cs.backgroundImage!=='none'||Number(cs.opacity)!==1){skip=true;break;}if(col&&(col[3]??1)>0){if((col[3]??1)!==1)skip=true;bg=col;break;}}if(!skip&&fg&&(fg[3]??1)===1&&bg){const a=lum(fg),b=lum(bg),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);const large=parseFloat(s.fontSize)>=24||(parseFloat(s.fontSize)>=18.66&&parseInt(s.fontWeight)>=700);if(ratio<(large?3:4.5))issue('contrast-review',id,{ratio:+ratio.toFixed(2)});}}
 if(btn&&r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight){const hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);if(hit&&!n.contains(hit)&&!hit.contains(n)&&!n.matches(':disabled')&&!n.closest('[aria-hidden=true]')&&(!document.querySelector(':modal')||n.closest(':modal')))issue('occluded-center',id,{by:identify(hit)});}
 items.push(id);
 }
 if(document.documentElement.scrollWidth>innerWidth+2)issue('root-x-scroll','document',{width:document.documentElement.scrollWidth});
 return {viewport,dpr:devicePixelRatio,theme:document.documentElement.dataset.qoTheme,findings:out,controls:items.length,actions:[...new Set(actions)].sort(),scrollWidth:document.documentElement.scrollWidth};
}
async function ready(page){await page.evaluate(async()=>{if(document.fonts?.ready)await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});}
async function open(page,m){
 if(m==='equation'){await page.evaluate(()=>route('writer'));await page.evaluate(()=>qwEquationEditor('x_1^2+\\frac{1}{2}',()=>{}));}
 else if(m==='ink'){await page.evaluate(async()=>{await qwBankRepository.open();const t=qwTask('graph');t.prompt='Синтетическое задание для проверки интерфейса';t.answer='2';await qwBankRepository.createTask({id:'qd01-ink',subject:'physics',task:t});await qwOpenInk({id:'qd01-ink'});});}
 else if(m!=='home'){const tile=page.locator('.launcher-tile[data-target="'+m+'"],[data-action="launcher-'+m+'"]').first();if(await tile.count()&&await tile.isVisible())await tile.click();else await page.evaluate(m=>route(m),m);await page.waitForFunction(m=>globalThis.eval('page')===m,m);}
 await page.locator(modules[m]).first().waitFor({state:'visible',timeout:9000});if(m==='ink')await page.frameLocator('dialog.qw-ink-dialog iframe').locator('#select').waitFor({state:'visible',timeout:12000});
 await ready(page);
}
async function keyboard(page){
 await page.keyboard.press('Tab');const focus=()=>page.evaluate(()=>{const n=document.activeElement,modal=document.querySelector(':modal');return {valid:!!n&&n!==document.body&&n!==document.documentElement,insideModal:!modal||modal.contains(n),tag:n?.tagName,id:n?.id||n?.getAttribute('data-action')||n?.getAttribute('aria-label')||''};});const a=await focus();await page.keyboard.press('Tab');const b=await focus();await page.keyboard.press('Shift+Tab');const c=await focus();return {forward:[a,b],back:c,ok:[a,b,c].every(x=>x.valid&&x.insideModal)};
}
const stamp=(size,k,t,m)=>size.join('x')+'-'+Math.round(k*100)+'-'+t+'-'+m;
(async()=>{
 try{
 let pw;try{pw=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');}catch(e){if(!process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES)throw e;pw=require(path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES,'playwright'));}
 server=http.createServer((q,r)=>{if(q.url==='/'){r.writeHead(200,{'Content-Type':'text/html;charset=UTF-8','Cache-Control':'no-store'});r.end(file);}else if(q.url==='/favicon.ico'){r.writeHead(204);r.end();}else{r.writeHead(404);r.end();}});await new Promise((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok);});origin='http://127.0.0.1:'+server.address().port;
 const executablePath=arg['--chromium']||process.env.QO_CHROMIUM_PATH;
 browser=await pw.chromium.launch({headless:true,...(executablePath?{executablePath}:arg['--channel']?{channel:arg['--channel']}:{})});report.browser=browser.version();
 for(const size of arg['--smoke']?[[1920,1080]]:sizes)for(const k of arg['--smoke']?[1]:scales)for(const theme of themes)for(const m of selected){
 const id=stamp(size,k,theme,m),viewport={width:Math.floor(size[0]/k),height:Math.floor(size[1]/k)},row={id,m,theme,scale:k,physical:size,viewport};results.push(row);
 const ctx=await browser.newContext({viewport,deviceScaleFactor:k,colorScheme:theme,locale:'ru-RU',serviceWorkers:'block'});let p;
 try{await ctx.route('**/*',r=>{const u=r.request().url();if(u===origin+'/'||u===origin+'/favicon.ico'||/^(data:|blob:|about:)/.test(u))return r.continue();traffic.push({id,url:u.slice(0,250)});return r.abort();});await ctx.addInitScript(t=>{try{localStorage.setItem('quantum-office-theme-v1',t);}catch{}},theme);
 p=await ctx.newPage();p.setDefaultTimeout(7500);p.on('pageerror',e=>crashes.push({id,error:e.message}));p.on('requestfailed',q=>{if(!/ERR_ABORTED/.test(q.failure()?.errorText||''))crashes.push({id,resource:q.url().slice(0,250),error:q.failure()?.errorText});});await p.goto(origin+'/');await open(p,m);await p.waitForFunction(t=>document.documentElement.dataset.qoTheme===t,theme);
 row.frames=[];for(const f of p.frames()){if(!await f.locator('body').count())continue;const data=await f.evaluate(auditDOM,selectors);for(const a of data.findings)issues.push({id,frame:row.frames.length,...a});delete data.findings;row.frames.push(data);}
 const cdp=await ctx.newCDPSession(p);const ax=(await cdp.send('Accessibility.getFullAXTree')).nodes.filter(n=>!n.ignored&&['button','textbox','tab','combobox','menuitem','checkbox','radio','slider'].includes(n.role?.value));row.ax={controls:ax.length,unnamed:ax.filter(n=>!String(n.name?.value||'').trim()).map(n=>({role:n.role.value,backend:n.backendDOMNodeId}))};await cdp.detach();
 if(row.ax.unnamed.length)issues.push({id,type:'ax-unnamed',count:row.ax.unnamed.length});
 // Read dimensions immediately and after a small resize/restore; detect unstable widths.
 const dims=()=>p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,...['#app','main'].map(s=>Math.round(document.querySelector(s)?.getBoundingClientRect().width??0))]);const first=await dims();await p.setViewportSize({width:viewport.width+7,height:viewport.height});await ready(p);await p.setViewportSize(viewport);await ready(p);const last=await dims();if(first.join()!==last.join())issues.push({id,type:'resize-drift',first,last});
 if(shots==='all'||(shots==='representative'&&k===1&&size[0]===1920)){const name=id+'.png',bytes=await p.screenshot({path:path.join(out,name),animations:'disabled'});row.screenshot={name,bytes:bytes.length,sha256:hash(bytes)};}
 row.keyboard=await keyboard(p);if(!row.keyboard.ok)issues.push({id,type:'keyboard-focus'});
 row.completed=true;
 }catch(e){row.completed=false;row.error=String(e.message).slice(0,900);crashes.push({id,error:row.error});}finally{await ctx.close();}
 if(results.length%12===0)write('checkpoint.json',report);
 }
 }catch(e){report.failedToRun=String(e.stack||e).slice(0,1800);}
 finally{if(browser)await browser.close();if(server?.listening)await new Promise(ok=>server.close(ok));}
 report.finished=new Date().toISOString();const canonical=x=>[x.id,x.frame??'',x.type,x.control||x.idInfo||x.key||'',x.by||''].join('|');
 if(arg['--compare']){const prior=JSON.parse(fs.readFileSync(arg['--compare'],'utf8'));const priorSet=new Map();for(const x of prior.issues)priorSet.set(canonical(x),(priorSet.get(canonical(x))||0)+1);report.newIssues=issues.filter(x=>{const q=canonical(x),n=priorSet.get(q)||0;if(!n)return true;priorSet.set(q,n-1);return false;});const byId=new Map(prior.results.map(r=>[r.id,r]));report.missingActions=[];for(const r of results){const old=byId.get(r.id);if(!old?.completed||!r.completed)continue;const actions=new Set(r.frames.flatMap(f=>f.actions));for(const a of new Set(old.frames.flatMap(f=>f.actions)))if(!actions.has(a))report.missingActions.push({id:r.id,action:a});}report.comparison={baseline:prior.artifactSHA256,comparable:prior.results.length===results.length&&prior.results.every((r,i)=>r.id===results[i].id&&r.completed&&results[i].completed)};}
 write('report.json',report);console.log(JSON.stringify({artifact:report.artifactSHA256,states:results.length,completed:results.filter(x=>x.completed).length,issues:issues.length,errors:crashes.length,network:traffic.length,newIssues:report.newIssues?.length,failedToRun:report.failedToRun,out}));
 if(report.failedToRun||!results.length||crashes.length||traffic.length||report.comparison?.comparable===false||(arg['--strict']&&((report.newIssues||issues).length||report.missingActions?.length)))process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
