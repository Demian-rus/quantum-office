/* DI04: exact autonomous demo starts on genuine Creative with empty catalogue, no modal.
 * All other routes use isolated synthetic data and native application actions. */
'use strict';
const qaField=require('./di05-appearance-field.cjs');

const fs=require('node:fs/promises'),P=require('node:path'),A=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto'),{chromium}=require('playwright');
(async()=>{
 const html=P.resolve(process.argv[2]),dir=P.resolve(process.argv[3]),report={hash:createHash('sha256').update(await fs.readFile(html)).digest('hex'),rows:[],errors:[]};
 await fs.mkdir(dir,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
 const cases=[['stereo','dialog.qw-visual-diagram[open] #qw-object-label'],['ink','[data-bank-ink-mount] iframe'],['library','dialog.qo-sci04-atlas[open]'],['physics','[data-time04-action="play"]'],['arrangement','[data-ill-editor] [data-ill-field="numbered"]'],['studio','[data-ms-object="ui01-photo-1"]'],['studio-catalog','[data-material-id]'],['list','[data-bank-ink]'],['sheet','#formula-input'],['writer','#qx4-reader-page'],['slides','#qo-slide-inspector'],['photo','#qo-photo-canvas'],['work','main'],['diagnostics','main'],['illustrations','[data-il-id]'],['theme','#qo-appearance-menu[open]']];
 async function newPage(viewport={width:1366,height:768}){
   const ctx=await b.newContext({offline:true,viewport}),p=await ctx.newPage(),errors=[];p.setDefaultTimeout(20000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());await p.goto(pathToFileURL(html).href);await p.locator('html[data-qo-demo-ready=true]').waitFor();await p.locator('.d06-creative .dc-cover').waitFor();
   A.equal(await p.locator('dialog[open]').count(),0);A.equal(await p.evaluate(()=>page),'home');return {ctx,p,errors};
 }
 try{
  const {ctx,p,errors}=await newPage({width:1736,height:885});try{
   await p.waitForFunction(()=>document.querySelector('.d06-doc-empty')?.textContent.includes('нет сохранённых'));
   A.equal(await p.locator('.d06-doc-row').count(),0);
   const actions=p.locator('.dc-editors .dc-editor-row,.dc-editors .launcher-inset,.dc-editors .launcher-template-actions button');
   A.equal(await actions.count(),11);
   if(!process.argv.includes('--baseline-control'))A.ok((await actions.evaluateAll(xs=>xs.map(e=>e.checkVisibility()))).every(Boolean),'All eleven actions should be visible at startup');
   await p.screenshot({path:P.join(dir,'startup-empty.png')});
   await p.locator('#qo-di04-shortcuts summary').click();await p.locator('#qo-di04-populate').click();
   await p.waitForFunction(()=>page==='home'&&localStorage.getItem('di04-filled-library')==='1');
   await p.waitForFunction(()=>document.querySelectorAll('.d06-doc-row').length>=4);const more=p.locator('[data-d06-more]');if(await more.isVisible())await more.click();await p.waitForFunction(()=>document.querySelectorAll('.d06-doc-row').length>=5);
   await p.screenshot({path:P.join(dir,'filled.png')});
   const names=await p.locator('.d06-doc-title').allTextContents();A.ok(names.some(x=>x.includes('Измеряем период')));A.ok(names.some(x=>x.includes('Учебная группа')));
   await p.locator('.d06-search input').fill('Измеряем период');await p.waitForFunction(()=>document.querySelectorAll('.d06-doc-row').length===1);await p.screenshot({path:P.join(dir,'filtered.png')});
   await p.locator('.d06-doc-open').click();await p.waitForFunction(()=>page==='writer');A.equal(await p.evaluate(()=>qoWriter.name),'Измеряем период');A.deepEqual(errors,[]);report.rows.push({key:'home-populate-search-open',pass:true,names});
  }catch(e){report.rows.push({key:'home-populate-search-open',pass:false,error:e.message,errors});await p.screenshot({path:P.join(dir,'home-failure.png')}).catch(()=>{});}finally{await ctx.close();}
  if(!process.argv.includes('--home-only'))for(const [key,selector] of cases){
   const {ctx,p,errors}=await newPage();try{
      await p.locator('#qo-di04-shortcuts summary').click();await p.locator('#qo-di04-route').selectOption(key);A.ok((await p.locator('#qo-di04-hint').innerText()).length>15);await p.locator('#qo-di04-open').click();
      await p.locator(selector).first().waitFor({state:'attached'});await p.waitForTimeout(500);
      const targets={sheet:'sheet',writer:'writer',slides:'slides',photo:'photo',work:'work',diagnostics:'diagnostics',illustrations:'illustrations'};
      if(targets[key])A.equal(await p.evaluate(()=>page),targets[key]);
      const sample={sheet:'Учебный пример',writer:'Измеряем период',slides:'Период — время одного полного колебания',photo:'diffraction-demo.png',work:'Движение и силы',diagnostics:'Период маятника',illustrations:'Скорость тележки'}[key];if(sample)await p.waitForFunction(value=>document.body.innerText.includes(value)||Array.from(document.querySelectorAll('input:not([type=hidden])')).some(e=>e.checkVisibility()&&e.value===value),sample);
      if(key==='stereo')A.match(await p.locator('dialog.qw-visual-diagram[open] .qw-selected-settings>h2').innerText(),/Куб/i);
      if(key==='theme'){await (await qaField(p.locator('#qa-choice'))).selectOption('dark'); await p.waitForFunction(()=>document.documentElement.dataset.qoTheme==='dark'); await p.locator('[data-qa=close]').click();} if(key==='list')A.equal(await p.evaluate(async()=>(await qwBankRepository.getStatistics()).count),45);
      A.deepEqual(errors,[]);await p.screenshot({path:P.join(dir,key+'.png')});report.rows.push({key,pass:true});
   }catch(e){report.rows.push({key,pass:false,error:e.message,errors});await p.screenshot({path:P.join(dir,key+'-fail.png')}).catch(()=>{});}finally{await ctx.close();}
  }
 }finally{await b.close();await fs.writeFile(P.join(dir,'routes.json'),JSON.stringify(report,null,2));}
 console.log(JSON.stringify(report.rows));if(report.rows.some(x=>!x.pass))process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
