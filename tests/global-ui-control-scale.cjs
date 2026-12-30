const qaField=require('./di05-appearance-field.cjs');
/* Exact UI path: cold isolated Office → Appearance → Photo / Writer → formula.
   Usage: node tests/global-ui-control-scale.cjs Office.html evidence-dir [baseline]
   "baseline" records historical measurements without pretending they pass. */
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const [file,folder,mode]=process.argv.slice(2);if(!file||!folder)throw Error('Provide an offline Office build and an evidence directory');
const out=path.resolve(folder);fs.mkdirSync(out,{recursive:true});
(async()=>{
 const bin=process.env.QO_CHROME_BIN||[process.env['ProgramFiles(x86)'],process.env.ProgramFiles].filter(Boolean).map(d=>path.join(d,'Microsoft/Edge/Application/msedge.exe')).find(fs.existsSync);
 const browser=await chromium.launch({...bin&&{executablePath:bin},headless:true}),result={browser:await browser.version(),file,records:[],errors:[],failures:[]};
 try{for(const scale of ['100','130']){
 const c=await browser.newContext({offline:true,viewport:{width:1366,height:768}}),p=await c.newPage();p.setDefaultTimeout(4800);p.on('pageerror',e=>result.errors.push(e.message));
 await p.goto(pathToFileURL(path.resolve(file)).href);await p.locator('[data-action=theme-toggle]').click();await (await qaField(p.locator('#qa-scale'))).selectOption(scale);await p.getByRole('button',{name:'Закрыть настройки оформления'}).click();await p.evaluate(()=>route('photo'));
 const rail=p.locator('.qs-nav .qs-rail-btn');await rail.first().waitFor();
 const values=await rail.evaluateAll(es=>es.map(e=>{const style=getComputedStyle(e),box=e.getBoundingClientRect();const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let outside=0,n;while(n=walker.nextNode()){if(!n.textContent.trim())continue;const r=new Range;r.selectNodeContents(n);for(const b of r.getClientRects())if(b.width)outside=Math.max(outside,box.left-b.left,b.right-box.right,box.top-b.top,b.bottom-box.bottom);}return {label:e.innerText,size:parseFloat(style.fontSize),token:parseFloat(style.getPropertyValue('--qo-type-caption')),overflow:Math.round(outside),width:Math.round(box.width)};}));
 await p.screenshot({path:path.join(out,'photo-'+scale+'.png')});
 await p.evaluate(()=>route('writer'));await p.locator('#qo-writer-tab-insert').click();const btn=p.locator('[data-action=writer-equation],[data-action=writer-insert-equation],[data-action=writer-formula]').filter({visible:true}).first();if(await btn.count())await btn.click();else await p.getByRole('button',{name:/формул/i}).first().click();await p.locator('dialog[open]').first().waitFor();
 const metrics=await p.evaluate(()=>{
 const dlg=document.querySelector('dialog[open]'),ctl=dlg.querySelector('.eq-controls button')||dlg.querySelector('.eq-groups button'),fo=[...dlg.querySelectorAll('footer button')].find(e=>e.getClientRects().length&&e.textContent.trim());
 const box=e=>e?{size:parseFloat(getComputedStyle(e).fontSize),label:e.innerText.slice(0,40),h:Math.round(e.getBoundingClientRect().height),family:getComputedStyle(e).fontFamily}:null;
 return {control:box(ctl),footer:box(fo),token:parseFloat(getComputedStyle(dlg).getPropertyValue('--qo-type-label'))};});
 await p.screenshot({path:path.join(out,'formula-'+scale+'.png')});await p.keyboard.press('Escape');
 await p.evaluate(()=>route('illustrations'));await p.getByRole('button',{name:/^\+?\s*График$/i}).first().click();await p.locator('dialog.qw-visual-graph[open]').waitFor();
 const graph=await p.locator('.qw-graph-flags label').evaluateAll(ns=>ns.filter(n=>n.getClientRects().length&&n.querySelector('input')).map(l=>{const i=l.querySelector('input'),s=l.querySelector('span')||l;
 const w=document.createTreeWalker(s,NodeFilter.SHOW_TEXT);let t;while(t=w.nextNode())if(t.textContent.trim())break;
 if(!t)return null;const r=new Range();r.selectNodeContents(t);const box=r.getClientRects()[0],b=i.getBoundingClientRect();return {text:t.textContent,delta:Math.round((box.y+box.height/2-b.y-b.height/2)*10)/10};}).filter(Boolean));
 if(!graph.length||graph.some(x=>Math.abs(x.delta)>3))result.failures.push('Graph checkbox / first line alignment at '+scale);
 await p.screenshot({path:path.join(out,'graph-'+scale+'.png')});
 result.records.push({scale,values,metrics,graph});
 if(!values.length||values.some(v=>v.size!==v.token||v.overflow>1))result.failures.push('Photo typography / clipping at '+scale);
 if(!metrics.control||metrics.control.size!==metrics.token)result.failures.push('Formula command typography at '+scale);
 if(!metrics.footer||metrics.footer.size!==metrics.token)result.failures.push('Dialog footer typography at '+scale);
 await c.close();
 }
 fs.writeFileSync(path.join(out,'control-scale.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result.records.map(x=>({scale:x.scale,rail:x.values[0],formula:x.metrics.control,footer:x.metrics.footer}))),result.failures);
 assert.deepEqual(result.errors,[]);if(mode!=='baseline')assert.deepEqual(result.failures,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
