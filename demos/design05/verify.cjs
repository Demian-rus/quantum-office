/* node demos/design05/verify.cjs <standalone html> <evidence directory>
   Optional WRITE_Q5_EXAMPLES=1 refreshes the three synthetic native files in this folder.
   Runs only with a fresh disposable browser context, offline; never opens an owner profile. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const artifact=path.resolve(process.argv[2]),out=path.resolve(process.argv[3]),url=pathToFileURL(artifact).href;
fs.mkdirSync(out,{recursive:true});
const browserOpts={headless:true,...(process.env.QO_CHROMIUM_PATH?{executablePath:process.env.QO_CHROMIUM_PATH}:{})},state={artifact,checks:[],errors:[],files:[]};
let browser;
(async()=>{try{
 browser=await chromium.launch(browserOpts);state.browser=browser.version();
 const vp=(process.env.Q5_VIEWPORT||'1366x768').split('x').map(Number);state.viewport=vp;
 const context=()=>browser.newContext({viewport:{width:vp[0],height:vp[1]},deviceScaleFactor:1,locale:'ru-RU',serviceWorkers:'block',offline:true});
 const c=await context();const page=await c.newPage();const init=async p=>{p.setDefaultTimeout(7500);p.on('pageerror',e=>state.errors.push(e.message));p.on('dialog',d=>d.accept());await p.goto(url);await p.locator('[data-action=route][data-target=studio]:visible').first().click();await p.locator('.ms-directory-main,.ms-editor').first().waitFor();};
 await init(page);const cat=async p=>{if(await p.locator('[data-ms=to-catalog]:visible').count())await p.locator('[data-ms=to-catalog]:visible').first().click();await p.locator('[data-q5-lessons]').waitFor();};
 await cat(page);await page.locator('[data-q5-lesson=motion]').waitFor();assert.equal(await page.locator('.ms-directory-list [data-material-id]').count(),0);
 await page.screenshot({path:path.join(out,'01-creative-shelf.png')});
 const copy=async key=>{await cat(page);const shelf=page.locator('[data-q5-lessons]');if(!await shelf.evaluate(el=>el.open))await shelf.locator('summary').click();await page.locator('[data-q5-lesson='+key+']').click();await page.locator('.ms-page [data-ms=title]').waitFor();return await page.evaluate(()=>structuredClone(materialSession.doc));};
 const shot=async n=>page.screenshot({path:path.join(out,n+'.png'),animations:'disabled'});
 const ids=[],byKey={};
 for(const [key,file] of [['motion','01-motion.qmaterial'],['roots','02-roots.qmaterial'],['battery','03-battery.qmaterial']]){
  const doc=await copy(key);ids.push(doc.id);assert.equal(doc.blocks.length,3);const items=doc.blocks.flatMap(x=>x.items);assert.ok(items.some(x=>x.kind==='graph'));assert.ok(items.some(x=>x.source?.includes('$$')));
  const figures=page.locator('.ms-page .ms-graph-object figure,.ms-page .ms-diagram-object figure');
  await figures.first().waitFor();
  const ribbon=page.locator('.q5-typeset');await ribbon.waitFor();if(await ribbon.getAttribute('aria-expanded')==='false'){await ribbon.click();}await page.locator('.ms-tools [data-ms=font]:visible').waitFor();
  await ribbon.focus();await page.keyboard.press('Enter');assert.equal(await ribbon.getAttribute('aria-expanded'),'false');assert.ok(await ribbon.evaluate(el=>document.activeElement===el));assert.ok(await page.locator('.ms-editor [data-ms-quick=graph]:visible').count());
  const geom=await page.locator('.ms-page').evaluate(el=>({paper:el.getBoundingClientRect().width,container:el.parentNode.getBoundingClientRect().width,w:innerWidth,zoom:getComputedStyle(el).zoom,view:el.closest('.material-studio').dataset.pageWidth}));assert.ok(geom.paper<=(geom.view==='compact'?770:1060)+2,'bounded authored sheet');assert.ok(geom.container-geom.paper>=14,'visible side margins');(state.sheets??=[]).push(geom);
  const formulae=await page.locator('.ms-page math').allTextContents();assert.ok(formulae.length>=3,'math renders each sample');assert.ok(formulae.every(z=>!/mathcal|\\\\|text\{/i.test(z)),'unsupported notation in rendered formula: '+formulae.join(' / '));(state.formulaText??={})[key]=formulae;
  const maths=await page.locator('.ms-page math,.ms-page .qw-rich-equation,.ms-page .katex').count();
  const bad=await page.locator('.ms-page .qw-formula-error').count();assert.equal(bad,0,'formula error '+key);
  await page.locator('[data-ms=title]').evaluate(t=>t.blur());await shot('02-'+key+'-document');
  const pending=page.waitForEvent('download');await page.locator('[data-ms=export]:visible').first().click();const dl=await pending;await dl.saveAs(path.join(out,file));const bytes=fs.readFileSync(path.join(out,file));assert.deepEqual(JSON.parse(bytes),doc);byKey[key]={bytes,name:file,doc};
  // Click on an actual editable native figure; title/width/caption are ordinary controls.
  const real=page.locator('.ms-graph-object figure').first();await real.click();const width=page.locator('[data-science=width]');await width.waitFor();await width.fill('69');await width.press('Tab');await page.waitForFunction(()=>materialSession.doc.blocks.flatMap(b=>b.items).find(o=>o.kind==='graph')?.width===69);
  await shot('03-'+key+'-native-inspector');
  const next=doc.title+' · семинар';const title=page.locator('[data-ms=title]');await title.fill(next);await title.press('Tab');
  await cat(page);await page.locator('[data-material-id="'+doc.id+'"]').first().click();await page.waitForFunction(t=>materialSession.doc?.title===t,next);
  await page.reload();await page.locator('[data-action=route][data-target=studio]:visible').first().click();if(!await page.locator('[data-ms=title]:visible').count()){await page.locator('[data-material-id="'+doc.id+'"]').first().click();}
  await page.waitForFunction(v=>materialSession.doc?.id===v[0]&&materialSession.doc.title===v[1]&&materialSession.doc.blocks.flatMap(b=>b.items).find(o=>o.kind==='graph').width===69,[doc.id,next]);
  state.checks.push(key+': new template, native figure edits, save, reopen, reload, exact QMATERIAL export');state.files.push({key,title:doc.title,blocks:3,nativeFigures:items.filter(i=>['graph','diagram'].includes(i.kind)).length,mathMarkupCount:maths});
 }
 // Repeat on the same action: a fresh document, not a destructive update of the first.
 const dup=await copy('motion');assert.ok(!ids.includes(dup.id));await cat(page);assert.equal(await page.locator('.ms-directory-list [data-material-id]').count(),4);await c.close();
 const c2=await context();const p=await c2.newPage();await init(p);await cat(p);
 for(const [key,{bytes,doc,name}] of Object.entries(byKey)){
  await p.locator('#material-file').setInputFiles({name,mimeType:'application/json',buffer:bytes});await p.waitForFunction(id=>materialSession.doc?.id===id&&materialSession.screen==='editor',doc.id);assert.deepEqual(await p.evaluate(()=>structuredClone(materialSession.doc)),doc);
  // Import again into same context: idempotent and no duplicate.
  await cat(p);await p.locator('#material-file').setInputFiles({name,mimeType:'application/json',buffer:bytes});await p.waitForFunction(id=>materialSession.doc?.id===id&&materialSession.screen==='editor',doc.id);await cat(p);
  assert.equal(await p.locator('.ms-directory-list [data-material-id="'+doc.id+'"]').count(),1);state.checks.push(key+': fresh-profile import, identical object model, repeated import no duplicate');
 }
 await p.evaluate(async()=>{
  await qwBankOpen();const ks=['motion','roots','battery'],prompts=['Используя график проекции скорости, определите путь тележки от 0 до 5 с. Объясните, почему этот путь не равен модулю перемещения.','При каком значении параметра a два различных корня уравнения (x − 1)² − 1 = a находятся друг от друга на расстоянии 6?','В первом опыте ток равен 0,4 А и клеммное напряжение 3,9 В; во втором ток 0,8 А и напряжение 3,3 В. Найдите внутреннее сопротивление источника.'];
  const items=ks.map((k,i)=>{const d=qoDesign05TeachingMaterial(k),task=qwTask('graph'),g=d.blocks.flatMap(b=>b.items).find(o=>o.kind==='graph');Object.assign(task,{title:d.title,prompt:prompts[i],graph:g.model,answer:['6,5 м','8','1,5 Ом'][i]});return {id:'q5-lab-'+k,task,subject:i===1?'math':'physics',grade:i===2?'10':'9',topic:d.topic,origin:'original'};});await qwBankRepository.importBank({format:'quantum-work-bank',version:1,items});
  for(const k of ks){const d=qoDesign05TeachingMaterial(k);for(const item of d.blocks.flatMap(b=>b.items).filter(o=>['graph','diagram'].includes(o.kind))){const rec=qoIllustrationDocument(item.kind,item.model,{title:d.title+(k==='battery'?(item.kind==='diagram'?' · схема':' · график'):''),topic:d.topic,tags:d.tags});await materialStore('put',{id:rec.id,revision:0,doc:rec});}}
 });
 const go=async k=>{const el=p.locator('[data-action=route][data-target="'+k+'"]:visible').first();if(await el.count())await el.click();else await p.evaluate(k=>route(k),k);};
 await go('bank');await p.locator('[data-bank-entry="q5-lab-motion"] [data-bank-view]').click();await p.locator('.qw-bank-preview-toolbar:visible').waitFor();await p.screenshot({path:path.join(out,'04-taskbank-populated.png'),animations:'disabled'});
 await go('illustrations');let card=p.locator('[data-il-id]').first();await card.waitFor();await card.locator('[data-il-select]').check();await p.locator('.qo-il-card img').first().waitFor();await p.screenshot({path:path.join(out,'05-illustrations-populated.png'),animations:'disabled'});
 state.checks.push('Both catalogs populated with classroom tasks and native figures; real preview and selection reachable');assert.deepEqual(state.errors,[]);await c2.close();
 if(process.env.WRITE_Q5_EXAMPLES==='1')for(const {bytes,name} of Object.values(byKey)){fs.writeFileSync(path.join(__dirname,name),bytes);}
 state.pass=true;
}catch(e){state.error=e.stack||String(e);process.exitCode=1;}finally{if(browser)await browser.close();fs.writeFileSync(path.join(out,'studio-materials.json'),JSON.stringify(state,null,2));console.log(JSON.stringify(state));}})();