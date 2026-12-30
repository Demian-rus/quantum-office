/* Real-click isolated INK03 reviewer smoke. Usage: ink03-demo.cjs DEMO.html evidence-dir [baseline] */
'use strict';
const A=require('node:assert/strict'),P=require('node:path'),F=require('node:fs/promises'),{createHash}=require('node:crypto'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const [file,out,mode='candidate']=process.argv.slice(2);
if(!file||!out)throw Error('Usage: ink03-demo.cjs DEMO.html evidence-dir [baseline]');
(async()=>{
 await F.mkdir(out,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 const r={sha:createHash('sha256').update(await F.readFile(file)).digest('hex'),mode,browser:b.version(),routes:[],errors:[],systemDialogs:[]};
 const c=await b.newContext({offline:true,viewport:{width:2048,height:829},deviceScaleFactor:1});
 try{
  await c.addInitScript(()=>{if(window===window.top)window.localStorage.setItem('qo-fake-unscoped-sentinel','untouched');});
  const p=await c.newPage();p.setDefaultTimeout(20000);
  p.on('pageerror',e=>r.errors.push(e.message));p.on('dialog',d=>{r.systemDialogs.push(d.message());d.dismiss();});
  const snap=name=>p.screenshot({path:P.join(out,name+'.png')});
  const f=p.frameLocator('[data-bank-ink-mount] iframe,.qw-ink-dialog iframe').first(),pub=f.frameLocator('#publication'),images=pub.locator('[data-ink-image]');
  const frameReady=async()=>{
   await p.waitForFunction(()=>document.documentElement.dataset.qoDemoReady==='true');
   await pub.locator('.ink-layer').first().waitFor({state:'attached'});
   A.equal(await f.locator('#zoom').inputValue(),'1.47');
   A.equal((await pub.locator('.qw-task-number').first().textContent()).trim(),'1498.');
  };
  const isolation=async()=>p.evaluate(async()=>({sentinel:window.localStorage.getItem('qo-fake-unscoped-sentinel'),databases:(await window.indexedDB.databases()).map(x=>x.name),count:(await qwBankRepository.getStatistics()).count,inkDb:qwBankRepository._db().name,id:globalThis.QuantumOfficeInkHost?.id}));
  const checkedIsolation=async()=>{const v=await isolation();A.equal(v.sentinel,'untouched');A.equal(v.count,1);A.equal(v.id,'ink01-synthetic-01498');A.ok(v.inkDb.startsWith('qo-ink03-demo-v1:'));A.ok(v.databases.every(x=>x.startsWith('qo-ink03-demo-v1:')));return v;};
  await p.goto(pathToFileURL(P.resolve(file)).href);await frameReady();r.isolation=await checkedIsolation();await snap('01-first-open');
  r.routes.push('synthetic #1498 directly open at 147%, isolated storage');
  if(mode==='baseline'){
   r.baselineDirectIds={graph:await f.locator('#ink03-graph').count(),diagram:await f.locator('#ink03-diagram').count()};
  }else{
   // readInk generates tentative bank/generation IDs for a previously unsaved blank sheet; compare the actual durable row and payload, not those session IDs.
   const durable=async()=>createHash('sha256').update(await p.evaluate(async()=>{const id='ink01-synthetic-01498';const record=await qwBankRepository.readInk(id);return JSON.stringify({row:await qwBankRepository.getTask(id),bank:await qwBankRepository._meta('inkBank'),ink:record.ink,resources:record.resources});})).digest('hex');
   const initialDurable=await durable();
   const expected=['pen','pencil','brush','nib','marker','flat','ink03-graph','ink03-diagram'];
   for(const id of expected){
    const button=f.locator('#'+id);A.ok(await button.isVisible(),id+' visible on direct shelf');A.ok(await button.evaluate(n=>{const b=n.getBoundingClientRect(),t=n.ownerDocument.elementFromPoint(b.left+b.width/2,b.top+b.height/2);return !n.disabled&&(t===n||n.contains(t));}),id+' click hit');
   }
   const grid=await pub.locator('.lab-grid').first().boundingBox();A.ok(grid&&grid.y+130<829,'visible writing grid');
   const strokes=pub.locator('.ink-strokes').first().locator(':scope > *');
   const initialStrokes=await strokes.count();
   for(const [i,id] of expected.slice(0,6).entries()){
    const button=f.locator('#'+id);await button.click();A.equal(await button.getAttribute('aria-pressed'),'true',id+' selected with a real click');
    const y=grid.y+25+18*i,x=grid.x+30;await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+55,y+4,{steps:8});await p.mouse.up();
    await p.waitForTimeout(100);
   }
   A.ok(await strokes.count()>=initialStrokes+6,'all six direct tools wrote a stroke');
   const strokeAfterWriting=await strokes.count();await snap('01b-six-strokes');r.routes.push('all six writing tools directly clicked and authored visible strokes');
   const confirm=p.locator('.qw-visual-close-confirm');
   const editor=kind=>p.locator('dialog.qw-visual-'+kind+'[open]');
   const open=async(kind)=>{await f.locator('#ink03-'+kind).click();const d=editor(kind);await d.waitFor({state:'visible'});return d;};
   const x=d=>d.locator('header [data-qw-close]');
   const discard=async()=>{await confirm.waitFor({state:'visible'});await confirm.locator('[data-visual-exit="discard"]').click();};
   const save=async()=>{await confirm.waitFor({state:'visible'});await confirm.locator('[data-visual-exit="save"]').click();};
   const continuation=async()=>{await confirm.waitFor({state:'visible'});await confirm.locator('[data-visual-exit="continue"]').click();await confirm.waitFor({state:'hidden'});};
   const closed=async d=>{await d.waitFor({state:'hidden'});await f.locator('#ink03-graph').waitFor({state:'visible'});};
   const n0=await images.count();
   let d=await open('diagram');await snap('02-diagram-clean');await x(d).click();await closed(d);A.equal(await images.count(),n0);r.routes.push('direct diagram and clean close, no object');
   A.equal(await strokes.count(),strokeAfterWriting,'clean child close preserves unsaved writing');
   d=await open('diagram');
   await d.locator('[data-tool=point]').click();
   const svg=d.locator('#qw-visual-stage > svg');const bb=await svg.boundingBox();await p.mouse.click(bb.x+bb.width*.35,bb.y+bb.height*.35);
   A.ok(await svg.locator('[data-qw-object]').count()>0);await x(d).click();await confirm.waitFor({state:'visible'});await snap('03-diagram-close-options');await continuation();A.ok(await svg.locator('[data-qw-object]').count()>0);
   await x(d).click();await discard();await closed(d);A.equal(await images.count(),n0);r.routes.push('diagram dirty continue retains work; discard no insertion');
   d=await open('diagram');await d.locator('[data-tool=point]').click();const bb2=await d.locator('#qw-visual-stage > svg').boundingBox();await p.mouse.click(bb2.x+bb2.width*.45,bb2.y+bb2.height*.45);await x(d).click();await save();await closed(d);await images.nth(n0).waitFor({state:'attached'});A.equal(await images.count(),n0+1);await snap('04-diagram-applied');r.routes.push('diagram dirty save and exit creates exactly one editable object');
   d=await open('graph');await snap('05-graph-clean');await x(d).click();await closed(d);A.equal(await images.count(),n0+1);r.routes.push('direct graph and clean close, no new object');
   const makeGraph=async()=>{d=await open('graph');const panel=d.locator('[data-qg-panel]');if(!await d.locator('[data-qg-input]').isVisible())await panel.locator('summary').click();await d.locator('[data-qg-input]').fill('x^2+2');};
   await makeGraph();await x(d).click();await confirm.waitFor({state:'visible'});await snap('06-graph-close-options');await continuation();A.equal(await d.locator('[data-qg-input]').inputValue(),'x^2+2');await x(d).click();await discard();await closed(d);A.equal(await images.count(),n0+1);r.routes.push('graph dirty continue preserves expression; discard no insertion');
   await makeGraph();await x(d).click();await save();await closed(d);await images.nth(n0+1).waitFor({state:'attached'});A.equal(await images.count(),n0+2);await snap('07-graph-applied');r.routes.push('graph dirty save and exit creates exactly one editable object');
   A.equal(await durable(),initialDurable,'child Save and exit must not persist the Bank');
   r.routes.push('parent persisted revision unchanged after both child commits');
   // Explicit parent save is a separate transaction. No other tasks exist in this isolated DB.
   await p.locator('[data-qw-action=bank-edit-save]:visible').click();
   await p.waitForFunction(()=>!document.querySelector('[data-bank-ink-mount] iframe'));
   const record=()=>p.evaluate(async()=>{const row=await qwBankRepository.readInk('ink01-synthetic-01498');return row?{count:row.ink.ink.pages.flatMap(s=>s.strokes).filter(o=>o.tool==='image').length,models:row.resources.map(x=>JSON.parse(x.data).model),strokeTools:row.ink.ink.pages.flatMap(s=>s.strokes).filter(o=>o.tool!=='image').map(o=>o.tool)}:null;});
   r.saved=await record();A.equal(r.saved.count,n0+2);A.ok(JSON.stringify(r.saved.models).includes('x^2+2'));A.equal(r.saved.strokeTools.length,6);r.routes.push('explicit Bank save persists both models');
  }
  await p.reload();await frameReady();r.reloaded=await checkedIsolation();if(mode!=='baseline')A.equal(await images.count(),r.saved.count);await snap('08-reloaded');
  r.routes.push('reload no duplicates and same synthetic record');
  A.deepEqual(r.errors,[]);A.deepEqual(r.systemDialogs,[]);r.pass=true;
 }catch(e){r.failure=e.message;await c.pages()[0]?.screenshot({path:P.join(out,'failure.png')}).catch(()=>{});throw e;}
 finally{await c.close();await b.close();await F.writeFile(P.join(out,'result.json'),JSON.stringify(r,null,2));console.log(JSON.stringify(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
