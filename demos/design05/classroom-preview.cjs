/* Synthetic class walkthrough: an actual native print frame, slide/author copy isolation
 * and two stock viewports for Diagnostics. Does not read the user's browser profile. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const artifact=path.resolve(process.argv[2]),out=path.resolve(process.argv[3]),url=pathToFileURL(artifact).href;
fs.mkdirSync(out,{recursive:true});
(async()=>{const br=await chromium.launch({headless:true,...(process.env.QO_CHROMIUM_PATH?{executablePath:process.env.QO_CHROMIUM_PATH}:{})});const report={prints:[],diagnostics:[]};try{
 const c=await br.newContext({viewport:{width:1366,height:768},deviceScaleFactor:1,offline:true,serviceWorkers:'block'}),p=await c.newPage();await p.goto(url);await p.locator('[data-action=route][data-target=studio]:visible').first().click();await p.locator('#material-file').waitFor({state:'attached'});
 // Intercept only the operating system's print prompt AFTER the product's print-frame preparation.
 await p.evaluate(()=>{window.qwPrintPreparedFrame=f=>{window.q5Printed='<!doctype html>'+f.contentDocument.documentElement.outerHTML;f.remove();};});
 const paper=await c.newPage();
 for(const file of ['01-motion','02-roots','03-battery']){
  await p.locator('#material-file').setInputFiles(path.join(__dirname,file+'.qmaterial'));await p.locator('.ms-page').waitFor();await p.waitForFunction(t=>materialSession.doc?.title===t,JSON.parse(fs.readFileSync(path.join(__dirname,file+'.qmaterial'),'utf8')).title);
  const menu=p.locator('.ms-export summary');if(!await menu.evaluate(n=>n.parentElement.open))await menu.click();await p.locator('[data-ms=export-mode]').selectOption('clean');await p.locator('[data-ms=print]').click();await p.waitForFunction(()=>!!window.q5Printed);
  const html=await p.evaluate(()=>{const h=window.q5Printed;window.q5Printed=null;return h;});await paper.setContent(html);await paper.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));});
  assert.equal(await paper.locator('main.ms-printed-document>section').count(),3);assert.ok(await paper.locator('math').count()>=3);assert.equal(await paper.locator('aside').count(),0);
  const bytes=await paper.pdf({path:path.join(out,file+'.pdf'),format:'A4',preferCSSPageSize:true,printBackground:true});
  report.prints.push({file,physicalPages:(bytes.toString('latin1').match(new RegExp('/Type'+String.fromCharCode(92)+'s*/Page'+String.fromCharCode(92)+'b','g'))||[]).length,figures:await paper.locator('figure').count(),formulae:await paper.locator('math').count()});
 }
 await p.evaluate(()=>route('diagnostics'));await p.evaluate(()=>{qdApplyTemplate(qdWorkingDoc(),'physics8');qdMode='builder';qdPrecision.view='focus';qdBuilder();qdRefresh();});
 const a=p.locator('.qd-focus-side [data-qd-field=prompt]:visible').first(),b=p.locator('.qd-focus-side [data-qd-field=answer]:visible').first();
 await a.fill('Почему одинаковые массы воды и меди по-разному нагреваются, получив по 1 кДж энергии? Потерь тепла нет.');await b.fill('При одинаковых Q и m изменение температуры обратно пропорционально удельной теплоёмкости: медь нагреется сильнее.');await b.press('Tab');
 for(const [w,h] of [[1366,768],[2047,746]]){await p.setViewportSize({width:w,height:h});const l=await a.boundingBox(),r=await b.boundingBox();assert.ok(l.width>130&&r.width>110);assert.ok(l.x+l.width<=r.x+2&&r.y+r.height<h);await p.screenshot({path:path.join(out,'diagnostics-'+w+'.png')});report.diagnostics.push({width:w,height:h,promptTop:l.y,answerTop:r.y});}
 report.pass=true;console.log(JSON.stringify(report));
 }finally{fs.writeFileSync(path.join(out,'classroom-preview.json'),JSON.stringify(report,null,2));await br.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
