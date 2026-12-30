/* Independently replay the PS04 owner routes on the ordinary standalone. Real browser inputs.
 * QO_HTML, QO_CHROME, QO_QA_OUT; optional PS04_BASELINE=1 records baseline RED instead of throwing.
 * Synthetic files and ephemeral contexts only. No disk reads outside provided fixture/build paths. */
const {fs,path,assert,source,out,hash,launch,fresh,waitPaint,goPhoto}=require('./ps01-qa-harness.cjs');
const {at}=require('./ps01-qa-cover.cjs');
const snap=async(p)=>{await waitPaint(p);await p.waitForTimeout(140);await waitPaint(p);return p.evaluate(()=>{
 const stage=document.querySelector('#qs-stage'),paper=document.querySelector('#qo-photo-canvas');
 const r=e=>{const b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom].map(v=>Math.round(v*10)/10);};
 const a=r(paper),s=r(stage),view=[Math.max(s[0],0),Math.max(s[1],0),Math.min(s[2],innerWidth),Math.min(s[3],innerHeight)];
 const cornerHits=[[a[0]+3,a[1]+3],[a[2]-3,a[1]+3],[a[0]+3,a[3]-3],[a[2]-3,a[3]-3]].map(([x,y])=>{const el=document.elementFromPoint(x,y);return el===paper?'paper':el?.tagName+'.'+(el?.className||'');});return {actual:[paper.width,paper.height],cornerHits,paper:a,stage:s,zoom:qoPhotoZoom,margin:[a[0]-view[0],a[1]-view[1],view[2]-a[2],view[3]-a[3]].map(v=>Math.round(v*10)/10),rulers:document.querySelector('[data-action=photo-rulers]')?.getAttribute('aria-pressed')};});};
const click=(p,s)=>p.locator(s+':visible').first().click();
async function smallDialog(p){const ok=p.locator('dialog[open] [value=ok]:visible').first();if(await ok.isVisible())await ok.click();}
async function preset(p,id){const el=p.locator('[data-ps03-format="'+id+'"]:visible').first();await el.click();await smallDialog(p);await p.locator('#qo-photo-canvas').waitFor({state:'visible'});}
async function stock(p){await click(p,'[data-ps-template=kitchen]');const copy=p.locator('dialog[open] button[value=copy]:visible').first();if(await copy.isVisible())await copy.click();await p.locator('#qo-photo-canvas').waitFor({state:'visible'});await p.evaluate(()=>document.fonts.ready);await waitPaint(p);}
async function panelState(p){return p.evaluate(()=>{
 const sc=document.querySelector('.qs-sidebar-scroll'),rail=document.querySelector('.qs-rail-btn[data-panel=text]');const r=rail?.getBoundingClientRect();
 return {tab:document.querySelector('[data-ps02-tab]')?.value??null,query:document.querySelector('[data-ps02-search]')?.value??null,filter:document.querySelector('[data-ps-type-group]')?.value??null,scroll:sc?.scrollTop??null,scrollMax:sc?sc.scrollHeight-sc.clientHeight:null,selection:qoPhotoSelection().map(o=>o.id),layers:psCurrentPage().strokes.length,pressed:rail?.getAttribute('aria-pressed'),title:rail?.title,focus:document.activeElement===rail,hit:!!r&&rail.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};});}
async function run(){
 fs.mkdirSync(out,{recursive:true});const b=await launch(),report={ordinary:source,sha:hash(fs.readFileSync(source)),engine:b.version(),offline:'HTTP/S blocked in every temporary context',checks:[],profiles:[],errors:[]};
 const check=(id,bool,detail)=>report.checks.push({id,pass:!!bool,detail});
 try{const widths=(process.env.PS04_WIDTHS||'1366,1100,1101,1024,2048,1920,2560').split(',').map(Number);
 for(const width of widths){const v={width,height:width===2048?745:width>=1920?1080:768},rr={width,...v};report.profiles.push(rr);
 for(const kind of ['cold','after','text']){const c=await fresh(b,v),p=c.p;p.setDefaultTimeout(7500);try{await goPhoto(p);
 if(kind==='text'){await stock(p);const obj=await p.evaluate(()=>psCurrentPage().strokes.find(s=>s.tool==='text'&&/кухне/i.test(s.text)));assert.ok(obj,'editable heading missing');
 let pt=await at(p,obj,.25,.35);await p.mouse.click(pt.x,pt.y);let target=await panelState(p);if(!target.selection.includes(obj.id)){const fit=p.locator('[data-action=photo-fit]:visible').first();if(await fit.count())await fit.click();await waitPaint(p);pt=await at(p,obj,.25,.35);await p.mouse.click(pt.x,pt.y);target=await panelState(p);}check(width+':literal-title-hit',target.selection.includes(obj.id),{pt,selected:target.selection,target:obj.id});
 const rail=p.locator('.qs-rail-btn[data-panel=text]:visible').first();if(await rail.getAttribute('aria-pressed')!=='true')await rail.click();let tabs=p.locator('select[data-ps02-tab]:visible');await tabs.selectOption('fonts');
 const filter=p.locator('select[data-ps-type-group]:visible').first(),opts=await filter.locator('option').evaluateAll(es=>es.map(e=>({label:e.textContent,val:e.value})));const preferred=opts.find(o=>o.val==='all');await filter.selectOption(preferred.val);await p.locator('[data-ps02-search]:visible').first().fill('a');
 await waitPaint(p);const sc=p.locator('.qs-sidebar-scroll:visible').first(),sbox=await sc.boundingBox();await p.mouse.move(sbox.x+sbox.width*.7,sbox.y+sbox.height*.65);await p.mouse.wheel(0,320);await p.waitForTimeout(200);
 const before=await panelState(p);check(width+':nontrivial-filter-scroll',before.scroll>35&&before.query==='a'&&before.filter===preferred.val,before);
 await click(p,'[data-action=photo-toggle-left]');await waitPaint(p);const closed=await panelState(p);
 check(width+':rail-close-target',closed.focus&&closed.hit,closed);check(width+':closed-text-hint',/открыть.+текст/i.test(closed.title||''),closed.title);
 if(width===1366)await p.screenshot({path:path.join(out,'text-closed.png')});
 await rail.click();await waitPaint(p);await p.waitForTimeout(100);const after=await panelState(p);rr.text={before,closed,after};
 check(width+':one-click-reopen',before.tab==='fonts'&&after.tab===before.tab&&after.query===before.query&&after.filter===before.filter&&Math.abs(after.scroll-before.scroll)<=2&&after.selection.includes(obj.id)&&after.layers===before.layers,{before,after});
 if(width===1366)await p.screenshot({path:path.join(out,'text-reopen.png')});
 }else{if(kind==='after'){await preset(p,0);await p.locator('[data-action=photo-zoom-in]:visible').first().click({clickCount:3});await waitPaint(p);rr.landscapeManual=await snap(p);await click(p,'[data-ps-act=gallery]');}
 await preset(p,2);const first=await snap(p);check(width+':'+kind+':story-first',first.actual.join()==='1080,1920'&&first.margin.every(m=>m>=4)&&first.cornerHits.every(s=>s==='paper'),first);check(width+':'+kind+':rulers-off',first.rulers==='false',first.rulers);
 if(kind==='after'&&width===1366)await p.screenshot({path:path.join(out,'story-after-manual-first.png')});
 await click(p,'[data-action=photo-fit]');const fit=await snap(p);check(width+':'+kind+':story-fit',fit.margin.every(m=>m>=4)&&fit.cornerHits.every(s=>s==='paper'),fit);
 if(kind==='after'){await p.setViewportSize({width:Math.max(800,width-61),height:Math.max(540,v.height-133)});const shrunk=await snap(p);check(width+':fit-window-resize',shrunk.margin.every(m=>m>=4)&&shrunk.cornerHits.every(s=>s==='paper')&&shrunk.zoom<fit.zoom,{fit,shrunk});await p.setViewportSize(v);await waitPaint(p);}const toggle=p.locator('.qs-rail-btn[data-panel=text]:visible').first();await toggle.click();const toggled=await snap(p);check(width+':'+kind+':fit-panel-change',toggled.margin.every(m=>m>=4)&&toggled.cornerHits.every(s=>s==='paper'),toggled);
 await click(p,'[data-action=photo-zoom-in]');const manual=await snap(p);await toggle.click();const manualReturned=await snap(p);check(width+':'+kind+':manual-no-reset',Math.abs(manual.zoom-manualReturned.zoom)<.0001,{manual:manual.zoom,after:manualReturned.zoom});rr[kind]={first,fit,toggled,manual,manualReturned};
 }}catch(e){report.errors.push({width,kind,error:e.message});if(report.errors.length<4)await p.screenshot({path:path.join(out,'failure-'+width+'-'+kind+'.png')}).catch(()=>{});}finally{check(width+':'+kind+':no-js-or-network',!c.errors.length&&!c.network.length,{js:c.errors,network:c.network});await c.ctx.close();fs.writeFileSync(path.join(out,'independent-ui.json'),JSON.stringify(report,null,2));}}
 }}finally{await b.close();report.complete=!report.errors.length;report.passed=report.complete&&report.checks.every(v=>v.pass);fs.writeFileSync(path.join(out,'independent-ui.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({passed:report.passed,count:report.checks.length,failed:report.checks.filter(v=>!v.pass).map(v=>v.id),errors:report.errors}));}if(!report.passed&&!process.env.PS04_BASELINE)process.exitCode=1;
}
run().catch(e=>{console.error(e);process.exitCode=1;});
