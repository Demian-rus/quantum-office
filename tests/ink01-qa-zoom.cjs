/* Real headless Edge tab zoom with a temporary local extension, whole Office themes, sheet 147%.
   No real browser session or pointer device; all contexts and the single #1498 are synthetic. */
'use strict';
const fs=require('node:fs/promises'),P=require('node:path'),A=require('node:assert/strict'),{chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const {restoreBank,openBank,setZoom,setScroll}=require('./ink01-fixture.cjs'),{sha}=require('./ink01-qa-compat.cjs');
const [file,backup,out]=process.argv.slice(2),u=pathToFileURL(P.resolve(file)).href;
(async()=>{await fs.mkdir(out,{recursive:true});const extension=P.resolve(out,'isolated-extension');await fs.mkdir(extension,{recursive:true});
await fs.writeFile(P.join(extension,'manifest.json'),JSON.stringify({name:'Temporary INK01 QA browser zoom',version:'1.0',manifest_version:3,permissions:['tabs'],background:{service_worker:'zoom.js'}}));
await fs.writeFile(P.join(extension,'zoom.js'),'chrome.runtime.onInstalled.addListener(()=>{});');
const report={sha:sha(await fs.readFile(file)),rows:[],error:[],mode:'Edge headless with actual chrome.tabs.setZoom. Window inner size calibrated at 100%; zoomed inner CSS viewport recorded.'};
const ctx=await chromium.launchPersistentContext('',{channel:'chromium',headless:true,offline:true,viewport:null,executablePath:process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--window-size=1366,856','--disable-features=DisableLoadExtensionCommandLineSwitch,ExtensionManifestV2Unsupported','--disable-extensions-except='+extension,'--load-extension='+extension]});
try{const p=ctx.pages()[0],z=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker',{timeout:15000}),cdp=await ctx.newCDPSession(p);
p.setDefaultTimeout(4500);p.on('pageerror',e=>report.error.push(e.message));await p.goto(u);await restoreBank(p,JSON.parse(await fs.readFile(backup,'utf8')));await p.reload();const ui=await openBank(p);await setZoom(ui.ink,1.47);await setScroll(ui.sheet,512);
const size=()=>p.evaluate(()=>[innerWidth,innerHeight]),raf=()=>p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
const zoom=async(k)=>{const actual=await z.evaluate(async({u,k})=>{const t=(await chrome.tabs.query({})).find(t=>t.url===u);await chrome.tabs.setZoom(t.id,k);return chrome.tabs.getZoom(t.id);},{u,k});A.equal(actual,k);await raf();};
const {windowId}=await cdp.send('Browser.getWindowForTarget');const resize=async(w,h)=>{await zoom(1);for(let n=0;n<5;n++){const [x,y]=await size();if(x===w&&y===h)return;const {bounds}=await cdp.send('Browser.getWindowBounds',{windowId});await cdp.send('Browser.setWindowBounds',{windowId,bounds:{width:Math.max(500,bounds.width+w-x),height:Math.max(500,bounds.height+h-y)}});await new Promise(r=>setTimeout(r,140));}A.deepEqual(await size(),[w,h]);};
const token=()=>ui.ink.locator('#bar').evaluate(el=>({bg:getComputedStyle(el).backgroundColor,mode:el.ownerDocument.documentElement.dataset.qoTheme,accent:getComputedStyle(el.ownerDocument.getElementById('grid')).accentColor}));
for(const [width,height] of [[2048,832],[1366,768],[1024,768],[2560,1080]]){
 await resize(width,height);
 for(const k of [1,1.25,1.5]){
 await zoom(k);
 for(const theme of ['classic','dark','custom']){
 const row={width,height,k,theme};report.rows.push(row);try{
 await p.evaluate(theme=>{if(theme==='custom'){qoAppearanceController.choose('classic');qoAppearanceController.edit('accent','#8f3766');}else qoAppearanceController.choose(theme);},theme);await raf();row.themeTokens=await token();A.equal(row.themeTokens.accent,({classic:'rgb(23, 105, 79)',dark:'rgb(147, 218, 187)',custom:'rgb(143, 55, 102)'})[theme]);row.viewport=await size();row.paper=await ui.layer.boundingBox();row.sheetZoom=await ui.sheet.locator('body').evaluate(el=>Number(el.style.zoom));A.equal(row.sheetZoom,1.47);
 const checks=await ui.ink.locator('body').evaluate(b=>{
 const win=b.ownerDocument.defaultView,doc=b.ownerDocument,ids=['pen','eraser','ink01-insert-toggle','ink01-view'];const out={};for(const id of ids){const n=id==='ink01-view'?doc.querySelector('#ink01-view summary'):doc.getElementById(id);if(!n){out[id]={missing:true};continue;}const r=n.getBoundingClientRect(),at=doc.elementFromPoint(r.x+r.width/2,r.y+r.height/2);out[id]={box:[r.x,r.y,r.width,r.height].map(Math.round),centerHit:n===at||n.contains(at),title:n.title||n.innerText};}return {inkViewport:[win.innerWidth,win.innerHeight],buttons:out};});
 Object.assign(row,checks);const view=ui.ink.locator('#ink01-view summary');await view.click({timeout:1800});const selector=ui.ink.locator('#ink01-left-hand');await selector.waitFor({timeout:1800});row.layout=await ui.ink.locator('body').getAttribute('data-ink01-layout');A.ok(await selector.isVisible());await selector.press('Escape');
 A.ok(row.paper.width>200&&row.paper.height>200);A.ok(Object.values(checks.buttons).every(b=>b.centerHit),'Toolbar control(s) occluded or unreachable');row.pass=true;
 }catch(e){row.problem=e.message.split('\n')[0];if(!report.firstRed){report.firstRed=row;await p.screenshot({path:P.join(out,'zoom-first-red.png')});}await ui.ink.locator('#bar').evaluate(el=>{el.ownerDocument.querySelectorAll('details.ink01-menu[open]').forEach(x=>x.open=false);}).catch(()=>{});}
 }}await fs.writeFile(P.join(out,'zoom-and-themes.json'),JSON.stringify(report,null,2));console.log(width,report.rows.filter(x=>x.width===width&&x.pass).length+'/9');}
 report.pass=report.rows.length===36&&report.rows.every(x=>x.pass)&&!report.error.length;if(!report.pass)process.exitCode=1;
}catch(e){report.fatal=e.stack;process.exitCode=1;console.error(e.message);}finally{await ctx.close();await fs.writeFile(P.join(out,'zoom-and-themes.json'),JSON.stringify(report,null,2));}})().catch(e=>{console.error(e);process.exitCode=1;});
