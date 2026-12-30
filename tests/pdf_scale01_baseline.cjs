/* Actual Office preview + exact prepared vector DOM + Chromium PDF; no PDF merging. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path'),{execFileSync}=require('node:child_process'),{chromium}=require('playwright'),{seed,setWork}=require('./pdf_scale01_fixture.cjs');
const n=Number(process.argv[2]),paired=n*4/5,out='evidence/pdf-scale/'+n;
if(![100,500].includes(n))throw Error('Unexpected workload');
function rss(){
 const rows=execFileSync('ps',['-eo','pid=,ppid=,rss='],{encoding:'utf8'}).trim().split('\n').map(l=>l.trim().split(/\s+/).map(Number));
 const ids=new Set([process.pid]);for(let k=0;k<rows.length;k++){let changed=false;for(const [pid,parent] of rows)if(ids.has(parent)&&!ids.has(pid)){ids.add(pid);changed=true;}if(!changed)break;}
 return rows.filter(([pid])=>ids.has(pid)).reduce((s,r)=>s+r[2]*1024,0);
}
async function measure(work){
 let peak=rss(),start=performance.now();const tick=setInterval(()=>{try{peak=Math.max(peak,rss());}catch{}},200);
 try{const value=await work();return {value,seconds:(performance.now()-start)/1000,peakRssBytes:Math.max(peak,rss())};}finally{clearInterval(tick);}
}
async function sourceProof(p,source){assert.equal(await p.evaluate(()=>InkContract.digest(qwDoc)),source.digest,'source QWORK mutated');}
async function pulse(p){await p.evaluate(()=>{window.__scalePulse={max:0,last:performance.now(),ticks:0};window.__scaleTimer=setInterval(()=>{const q=window.__scalePulse,t=performance.now();q.max=Math.max(q.max,t-q.last);q.last=t;q.ticks++;},50);});}
async function stopPulse(p){return p.evaluate(()=>{clearInterval(window.__scaleTimer);const q=window.__scalePulse;q.max=Math.max(q.max,performance.now()-q.last);return {maxTimerGapMs:q.max,ticks:q.ticks};});}
(async()=>{
 await fs.mkdir(out,{recursive:true});
 const stock=await fs.readFile('Quantum-Office-Storage-Integration.html');
 const server=http.createServer((q,s)=>{s.setHeader('Content-Type','text/html; charset=utf-8');s.end(stock);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']});const context=await browser.newContext({viewport:{width:1450,height:1000}}),p=await context.newPage();p.setDefaultTimeout(600000);
 const result={targetPages:n,pairedTasks:paired,runner:process.env.RUNNER_OS||process.platform,rssScope:'test Node process and descendants, sum RSS includes shared mappings',measurements:[]};
 const save=()=>fs.writeFile(out+'/report.json',JSON.stringify(result,null,2));
 try{
  await p.goto(origin+'/stock');const seeded=await measure(()=>seed(p,n));result.fixture={...seeded.value,seconds:seeded.seconds,peakRssBytes:seeded.peakRssBytes};await save();
  async function one(label,count,teacher,expectedPages){
   const source=await setWork(p,count);await pulse(p);const startRss=rss();
   const layout=await measure(async()=>{
    if(teacher){
     await p.evaluate(async()=>{globalThis.scaleReady=null;globalThis.scaleError=null;await qwOpenInk({work:structuredClone(qwDoc),publicationPreview:true,onPublicationReady:(doc,warnings)=>{globalThis.scaleReady={warnings,at:performance.now()};},onPublicationError:e=>globalThis.scaleError=e.message});});
     await p.waitForFunction(()=>window.scaleReady||window.scaleError,null,{timeout:600000});
     const status=await p.evaluate(()=>({ready:window.scaleReady,error:window.scaleError}));if(status.error)throw Error(status.error);assert.deepEqual(status.ready.warnings,[]);
     return p.frameLocator('.qw-ink-dialog iframe').frameLocator('#publication').locator('html').evaluate(el=>({pages:el.querySelectorAll('main>.qw-print-page').length,ink:el.querySelectorAll('.ink-layer > :not(.lab-grid)').length}));
    }
    await p.evaluate(()=>qwPreview());await p.locator('#qw-pages[aria-busy=false]').waitFor();
    const message=await p.locator('#qw-page-count').innerText();if(message.startsWith('Ошибка:'))throw Error(message);
    return p.frameLocator('#qw-print-preview-frame').locator('html').evaluate(el=>({pages:el.querySelectorAll('main>.qw-print-page').length,ink:el.querySelectorAll('.ink-layer').length}));
   });
   const responsiveness=await stopPulse(p);assert.equal(layout.value.pages,expectedPages,label+' exact page count');if(teacher)assert.ok(layout.value.ink>0);else assert.equal(layout.value.ink,0);
   const frame=teacher?p.frameLocator('.qw-ink-dialog iframe').frameLocator('#publication'):p.frameLocator('#qw-print-preview-frame');
   const captured=await frame.locator('html').evaluate(el=>{
    const doc=el.ownerDocument,w=doc.defaultView;
    const marks=[...el.querySelectorAll('.qw-task-number,.qw-print-number')].filter(e=>e.getBoundingClientRect().width>0&&w.getComputedStyle(e.closest('.qw-task-heading')||e).visibility!=='hidden').map(e=>({label:e.textContent.trim(),border:w.getComputedStyle(e).borderTopWidth,bg:w.getComputedStyle(e).backgroundColor,weight:w.getComputedStyle(e).fontWeight}));
    const tokens=el.innerText.match(/QX\d{6}/g)||[],copy=el.cloneNode(true);copy.querySelectorAll('script').forEach(e=>e.remove());
    return {html:copy.outerHTML,marks,tokens,forbidden:/DO_NOT_PRINT_/.test(el.innerText),math:el.querySelectorAll('math').length,figures:el.querySelectorAll('figure svg').length,tables:el.querySelectorAll('table').length,rasters:el.querySelectorAll('figure img').length};
   });
   assert.deepEqual(captured.tokens,Array.from({length:count},(_,i)=>'QX'+String(i+1).padStart(6,'0')));
   assert.equal(captured.forbidden,false);assert.equal(captured.marks.length,count);
   captured.marks.forEach((x,i)=>{assert.match(x.label,new RegExp('^'+(i+1)+'\\.'));assert.equal(x.border,'0px');assert.equal(x.bg,'rgba(0, 0, 0, 0)');assert.ok(Number(x.weight)>=600);});
   for(const k of ['math','figures','tables','rasters'])assert.ok(captured[k]>0,label+' missing '+k);
   const tab=await context.newPage();const transfer=await measure(async()=>{await tab.setContent('<!doctype html>'+captured.html,{timeout:600000});await tab.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(x=>x.decode()));});});
   const file=path.join(out,label+'.pdf');const printed=await measure(async()=>{await tab.pdf({path:file,preferCSSPageSize:true,printBackground:true,timeout:600000});});
   await tab.close();const bytes=(await fs.stat(file)).size;
   await sourceProof(p,source);
   if(teacher)await p.evaluate(()=>QuantumOfficeInkHost.close());else await p.locator('#qw-dialog [data-qw-close]').click();
   const row={label,tasks:count,pages:expectedPages,layoutSeconds:layout.seconds,layoutPeakRssBytes:layout.peakRssBytes,startRssBytes:startRss,transferSeconds:transfer.seconds,transferPeakRssBytes:transfer.peakRssBytes,pdfSeconds:printed.seconds,pdfPeakRssBytes:printed.peakRssBytes,pdfBytes:bytes,domBytes:Buffer.byteLength(captured.html),...responsiveness,inkObjects:layout.value.ink,math:captured.math,figures:captured.figures,tables:captured.tables,rasters:captured.rasters,sourceUnchanged:true};
   result.measurements.push(row);await save();console.log('PDF_SCALE_RESULT',JSON.stringify(row));
  }
  await one('student-full',n,false,n);await one('student-paired',paired,false,paired);await one('teacher-paired',paired,true,n);
  const source=await setWork(p,paired);await p.evaluate(()=>qwPreview());await p.locator('#qw-print-preview-frame[data-ready]').waitFor();await p.locator('[data-publication-mode=teacher]').click();
  await p.locator('#qw-page-count').filter({hasText:'Рукописные решения'}).waitFor();
  const cancel=await measure(async()=>{await p.locator('[data-qw-action=preview-cancel]').click();await p.locator('#qw-page-count').filter({hasText:'Подготовка отменена'}).waitFor();});
  await sourceProof(p,source);assert.equal(await p.locator('[data-qw-action=preview-pdf]').isDisabled(),true);await p.locator('#qw-dialog [data-qw-close]').click();
  result.cancel={seconds:cancel.seconds,sourceUnchanged:true,cooperativeCancellation:true,scope:'actual teacher preparation'};
  if(n===100){
   const pairSource=await setWork(p,5);const pair=await p.evaluate(async()=>{
    const old=qwPrintPreparedFrame,events=[],printed=[];qwPrintPreparedFrame=frame=>{printed.push({title:frame.contentDocument.title,ink:frame.contentDocument.querySelectorAll('.ink-layer').length,tokens:frame.contentDocument.body.innerText.match(/QX\d{6}/g)});frame.contentWindow.dispatchEvent(new Event('afterprint'));};
    try{await new Promise((resolve,reject)=>{qwOpenInk({work:structuredClone(qwDoc),publicationModes:['student','teacher'],preparation:{signal:new AbortController().signal,report:(stage,done,total)=>events.push({stage,done,total})},onClose:resolve,onPublicationError:reject}).catch(reject);});return {printed,teacherStarts:events.filter(e=>e.stage==='Рукописные решения'&&e.done===0).length,teacherFinishes:events.filter(e=>e.stage==='Рукописные решения'&&e.done===e.total).length};}finally{qwPrintPreparedFrame=old;}
   });
   assert.equal(pair.teacherStarts,1);assert.equal(pair.teacherFinishes,1);assert.equal(pair.printed.length,2);assert.equal(pair.printed[0].ink,0);assert.equal(pair.printed[1].ink,7);assert.deepEqual(pair.printed[0].tokens,pair.printed[1].tokens);await sourceProof(p,pairSource);result.pair=pair;console.log('PASS pair teacher prepared once',JSON.stringify(pair));
  }
  if(n===500){
   await setWork(p,n);const over=await p.evaluate(async()=>{const q=structuredClone(qwDoc.tasks.at(-1));q.id=crypto.randomUUID();q.prompt='Дополнительная страница';q.source=null;q.pageBreak=true;qwDoc.tasks.push(q);return InkContract.digest(qwDoc);});
   await p.evaluate(()=>qwPreview());await p.locator('#qw-pages[aria-busy=false]').waitFor();assert.match(await p.locator('#qw-page-count').innerText(),/500 страниц/);assert.equal(await p.locator('[data-qw-action=preview-pdf]').isDisabled(),true);await sourceProof(p,{digest:over});await p.locator('#qw-dialog [data-qw-close]').click();
   await setWork(p,paired);const teacherOver=await p.evaluate(async()=>{const q=qwTask('short');q.prompt='Дополнительная страница без рукописи';q.pageBreak=true;qwDoc.tasks.push(q);return InkContract.digest(qwDoc);});
   await p.evaluate(()=>qwPreview());await p.locator('#qw-print-preview-frame[data-ready]').waitFor();await p.locator('[data-publication-mode=teacher]').click();await p.locator('#qw-pages[aria-busy=false]').waitFor();assert.match(await p.locator('#qw-page-count').innerText(),/500 страниц/);assert.equal(await p.locator('[data-qw-action=preview-pdf]').isDisabled(),true);await sourceProof(p,{digest:teacherOver});await p.locator('#qw-dialog [data-qw-close]').click();
   result.boundary={student501Refused:true,teacher501Refused:true};
  }
  await save();
 }catch(e){result.failure=String(e.stack||e);await save();throw e;}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1);});
