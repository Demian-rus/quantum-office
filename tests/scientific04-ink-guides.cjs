/* Four independent first-use routes, always detached synthetic offline Bank instances. */
'use strict';
const A=require('node:assert/strict'),P=require('node:path'),fs=require('node:fs/promises'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
(async()=>{
 const [file,out,...routes]=process.argv.slice(2),browser=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'});
 const reports=[];try{await fs.mkdir(out,{recursive:true});
 for(const route of routes.length?routes:['library','physics','stereo','export']){
 const ctx=await browser.newContext({offline:true,viewport:{width:1440,height:940},acceptDownloads:true});const p=await ctx.newPage();p.setDefaultTimeout(9500);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());await p.goto(pathToFileURL(P.resolve(file)).href);
 const fr=p.frameLocator('[data-bank-ink-mount] iframe'),at=x=>fr.locator(x),layer=fr.frameLocator('#publication').locator('.ink-layer').first(),diag=p.locator('dialog.qw-visual-dialog[open]'),go=async()=>diag.locator('[data-qw-action=visual-apply]').click(),step=async s=>at('#ink-science-coach[data-step="'+s+'"]').waitFor({state:'attached'});
 const value=(el,v)=>el.evaluate((e,value)=>{e.value=String(value);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));},v);let before,after;
 try{
 await p.locator('html[data-qo-demo-ready=true]').waitFor();await p.locator('#qo-demo-try-'+route).click();await step(0);
 if(route==='library'){
  const atlas=p.locator('.qo-sci04-atlas[open]');await atlas.locator('[data-qa-preview="sw03-01-inscribed-triangle"]').click();await atlas.locator('[data-qa-action=choose]').click();await step(1);await at('#ink-bank-edit-science').click();await diag.waitFor();const art=diag.locator('#qw-science-art');const opt=await art.locator('option').evaluateAll(ns=>ns.find(n=>n.value&&n.value!==(n.parentElement.value))?.value);await art.selectOption(opt);await go();await step('done');
 }else if(route==='export'){
  await layer.waitFor();await layer.evaluate(el=>{const fire=(type,x,y)=>{const a=new DOMPoint(x,y).matrixTransform(el.getScreenCTM());el.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,isPrimary:true,button:0,buttons:type==='pointerup'?0:1,pressure:.5,pointerType:'pen',pointerId:56,clientX:a.x,clientY:a.y}));};fire('pointerdown',48,152);fire('pointermove',60,158);fire('pointermove',73,165);fire('pointerup',73,165);});await step(1);
  await at('#ink-science-export').click();await at('#ise-format').selectOption('png');await at('#ise-layer').selectOption('solution');await at('#ise-save:not([disabled])').waitFor();const dl=p.waitForEvent('download');await at('#ise-save').click();const blob=await fs.readFile(await(await dl).path());A.equal(blob.toString('hex',0,8),'89504e470d0a1a0a');A.equal(blob.readUInt32BE(16),2480);await step('done');
 }else{
  const nums=route==='physics'?24:37;const read=()=>p.evaluate(async n=>{const rows=await qwBankRepository.listTasks();const meta=(rows.items||rows).find(x=>x.number===n);const r=await qwBankRepository.readInk(meta.id);return {ids:r.ink.ink.pages.flatMap(p=>p.strokes.map(o=>o.id)),payload:r.resources.map(e=>JSON.parse(e.data))};},nums);
  // Inspect the mounted sheet, not a reconstruction; existing objects must not duplicate.
  before=await layer.locator('[data-ink-image]').count();A(before>0);
  if(route==='physics'){
   const name=await diag.locator('#qw-visual-stage').textContent();A.match(name,/паден/i,'#24 starts its own free fall, not projectile');await diag.locator('[data-time04-action=play]').click();await step(1);await p.waitForTimeout(500);await diag.locator('[data-time04-action=pause]').click();await step(2);
  }else{
   const svg=diag.locator('#qw-visual-stage svg').first();const solid=svg.locator('[data-qw-object]').first();await solid.click({position:{x:50,y:45},force:true});const box=diag.locator('[data-solid=section]');if(!await box.count()){if(!(await diag.locator('.qw-objects-section').evaluate(el=>el.open)))await diag.locator('.qw-objects-section summary').click();await diag.locator('[data-object-select]').filter({hasText:/Куб/}).first().click();}await box.check();await step(1);await value(diag.locator('[data-solid=sectionOffset]'),12);await step(2);
  }
  await go();await step('done');after=await layer.locator('[data-ink-image]').count();A.equal(after,before,'edits existing demo model, no duplicated vector');
 }
 A.deepEqual(errors,[]);reports.push({route,before,after,ok:true,errors});console.log(JSON.stringify(reports.at(-1)));
 }catch(e){await p.screenshot({path:P.join(out,'route-debug-'+route+'.png')});console.error('ROUTE',route,'guide:',await at('#ink-science-coach').textContent().catch(()=>''),'Ink:',await at('#message').textContent().catch(()=>''),'errors:',errors);throw e;}finally{await ctx.close();}
 }
 await fs.writeFile(P.join(out,'guided-'+(routes.join('-')||'all')+'.json'),JSON.stringify(reports,null,2));
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
