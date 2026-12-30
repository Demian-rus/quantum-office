/* Offline browser acceptance of the stable bundle; disposable synthetic data only. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const artifact=path.resolve(process.argv[2]||'dist/index.html'),out=path.resolve(process.argv[3]),report={artifact,sha256:createHash('sha256').update(fs.readFileSync(artifact)).digest('hex'),checks:[],errors:[]};
let browser;
(async()=>{try{
 fs.mkdirSync(out,{recursive:true});assert.equal(fs.readdirSync(out).length,0,'Choose empty evidence directory');
 browser=await chromium.launch({headless:true,...(process.env.QO_CHROMIUM_PATH?{executablePath:process.env.QO_CHROMIUM_PATH}:{})});report.browser=browser.version();
 const ctx=await browser.newContext({offline:true,serviceWorkers:'block',viewport:{width:1366,height:768},locale:'ru-RU'});const p=await ctx.newPage();p.setDefaultTimeout(7500);p.on('pageerror',e=>report.errors.push(e.message));p.on('dialog',d=>d.accept());await p.goto(pathToFileURL(artifact).href);
 assert.equal(await p.locator('html').getAttribute('data-qo-art-direction'),null);
 const go=async k=>{await p.locator('[data-action=route][data-target="'+k+'"]:visible').first().click();};
 const cat=async()=>{if(await p.locator('[data-ms=to-catalog]:visible').count())await p.locator('[data-ms=to-catalog]:visible').first().click();const shelf=p.locator('.ms-teaching-examples');await shelf.waitFor();if(!await shelf.evaluate(s=>s.open))await shelf.locator('summary').click();};
 const copy=async key=>{await cat();await p.locator('[data-q5-lesson="'+key+'"]').click();await p.locator('.ms-page [data-ms=title]').waitFor();return await p.evaluate(()=>structuredClone(materialSession.doc));};
 await go('studio');await cat();assert.equal(await p.locator('.ms-directory-list [data-material-id]').count(),0);
 const ids=[],exported=[];
 for(const key of ['motion','roots','battery']){
  const d=await copy(key);ids.push(d.id);assert.equal(d.blocks.length,3);const items=d.blocks.flatMap(b=>b.items);assert.equal(items.filter(o=>['graph','diagram'].includes(o.kind)).length,key==='battery'?2:1);
  assert.ok(await p.locator('.ms-page math').count()>=3);assert.equal(await p.locator('.ms-page .qw-formula-error').count(),0);
  const x=p.waitForEvent('download');await p.locator('[data-ms=export]:visible').first().click();const dl=await x;const file=path.join(out,key+'.qmaterial');await dl.saveAs(file);assert.deepEqual(JSON.parse(fs.readFileSync(file,'utf8')),d);exported.push(file);
 }
 assert.equal(new Set(ids).size,3);
 const second=await copy('motion');assert.notEqual(second.id,ids[0]);await cat();assert.equal(await p.locator('.ms-directory-list [data-material-id]').count(),4);
 await p.locator('#material-file').setInputFiles(exported[0]);await p.waitForFunction(id=>materialSession.doc?.id===id&&materialSession.screen==='editor',ids[0]);await cat();assert.equal(await p.locator('.ms-directory-list [data-material-id]').count(),4);
 await p.reload();await go('studio');await cat();assert.equal(await p.locator('.ms-directory-list [data-material-id]').count(),4);report.checks.push('Default UI: no preloaded records; three editable native templates and independent copies; exact exports, idempotent import and reload.');
 await go('diagnostics');await p.evaluate(()=>{qdApplyTemplate(qdWorkingDoc(),'physics8');qdMode='builder';qdPrecision.view='focus';qdBuilder();qdRefresh();});
 const a=p.locator('.qd-focus-side [data-qd-field=answer]:visible').first();await a.fill('EO-SECRET-TEACHER-ANSWER');await a.press('Tab');
 await p.evaluate(()=>{qdStartRun(qdWorkingDoc());qdMode='run';qdRefresh();});const opener=p.locator('[data-qd-action=student-project]:visible').first();await opener.click();const dlg=p.locator('dialog[data-qd-project]');await dlg.waitFor();
 const before=await p.evaluate(()=>JSON.stringify(qdDoc().session)+qdDoc().display.activeId);
 const full=dlg.locator('[data-proj=full]');await full.click();await p.waitForFunction(()=>document.fullscreenElement===document.documentElement);assert.equal(await full.getAttribute('aria-pressed'),'true');
 assert.doesNotMatch(await dlg.innerHTML(),/EO-SECRET/);const onTop=await dlg.evaluate(d=>[[2,2],[innerWidth-3,2],[2,innerHeight-3],[innerWidth-3,innerHeight-3]].every(([x,y])=>d.contains(document.elementFromPoint(x,y))));assert.equal(onTop,true);
 await dlg.locator('[data-proj=next]').click();await p.screenshot({path:path.join(out,'projection-fullscreen.png')});
 await full.click();await p.waitForFunction(()=>!document.fullscreenElement);await full.click();await p.waitForFunction(()=>document.fullscreenElement===document.documentElement);await dlg.locator('[data-proj=close]').click();await p.waitForFunction(()=>!document.fullscreenElement&&!document.querySelector('[data-qd-project]'));
 assert.equal(await opener.evaluate(el=>document.activeElement===el),true);
 await opener.click();await p.evaluate(()=>{document.documentElement.requestFullscreen=()=>Promise.reject(Error('synthetic unavailable'));});await full.click();await dlg.locator('[data-proj-screen-status]').getByText('Полный экран недоступен.',{exact:false}).waitFor();assert.doesNotMatch(await dlg.innerHTML(),/EO-SECRET/);await dlg.locator('[data-proj=close]').click();
 assert.equal(await p.evaluate(()=>JSON.stringify(qdDoc().session)+qdDoc().display.activeId),before);
 report.checks.push('True Fullscreen API entered and exited twice; four corners student-only, no answer, navigation independent of teacher data, focus restoration, denied-fullscreen fallback.');
 assert.deepEqual(report.errors,[]);report.pass=true;await ctx.close();
 }catch(e){report.pass=false;report.error=e.stack||String(e);process.exitCode=1;}finally{if(browser)await browser.close();fs.writeFileSync(path.join(out,'education-stable.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));}})();
