/* Exact offline DI02 entry and compact, dismissible route selector. */
'use strict';
const fs=require('node:fs/promises'),P=require('node:path'),A=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto'),{chromium}=require('playwright');
(async()=>{
 const html=P.resolve(process.argv[2]),dir=P.resolve(process.argv[3]),report={hash:createHash('sha256').update(await fs.readFile(html)).digest('hex'),rows:[],errors:[]};
 await fs.mkdir(dir,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
 const cases=[['stereo','dialog.qw-visual-diagram[open] #qw-object-label'],['ink','[data-bank-ink-mount] iframe'],['library','dialog.qo-sci04-atlas[open]'],['physics','[data-time04-action="play"]'],['arrangement','[data-ill-editor] [data-ill-field="numbered"]'],['studio','[data-ms-object="ui01-photo-1"]'],['studio-catalog','[data-material-id]'],['list','[data-bank-ink]'],['sheet','#formula-input'],['writer','#qx4-reader-page'],['slides','#qo-slide-inspector'],['photo','#qo-photo-canvas'],['work','main'],['diagnostics','main'],['illustrations','[data-il-id]']];
 try{
  for(const [key,selector] of cases){
   const ctx=await b.newContext({offline:true,viewport:{width:1366,height:768}}),p=await ctx.newPage(),errors=[];p.setDefaultTimeout(16000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
   try{
    await p.goto(pathToFileURL(html).href);await p.locator('html[data-qo-demo-ready=true]').waitFor();const d=p.locator('dialog.qw-visual-diagram[open]');await d.locator('#qw-object-label').waitFor();
    A.match(await d.locator('.qw-selected-settings>h2').innerText(),/Куб/i);A.equal(await p.locator('#qo-demo-try[open],#qo-demo-gallery[open]').count(),0);
    A.match(await p.locator('body').innerText(),/00037/);
    if(key==='stereo')await p.screenshot({path:P.join(dir,'startup-selected-cube.png')});
    else{
      await d.locator('[data-qw-action=visual-cancel]').click();await d.waitFor({state:'hidden'});
      const back=p.locator('[data-qw-action=bank-edit-back]');if(await back.isVisible())await back.click();
      await p.locator('.global-bar [data-target="home"]').first().click();await p.locator('#qo-di02-shortcuts summary').click();await p.locator('#qo-di02-route').selectOption(key);await p.locator('#qo-di02-open').click();
      await p.locator(selector).first().waitFor({state:'attached'});await p.waitForTimeout(600);
      const current=await p.evaluate(()=>page);
      const targets={sheet:'sheet',writer:'writer',slides:'slides',photo:'photo',work:'work',diagnostics:'diagnostics',illustrations:'illustrations'};
      if(targets[key])A.equal(current,targets[key]);
      const sample={sheet:'Учебный пример',writer:'Измеряем период',slides:'Период — время одного полного колебания',photo:'diffraction-demo.png',work:'Движение и силы',diagnostics:'Период маятника',illustrations:'Скорость тележки'}[key];if(sample)await p.waitForFunction(value=>document.body.innerText.includes(value)||Array.from(document.querySelectorAll('input:not([type=hidden])')).some(e=>e.checkVisibility()&&e.value===value),sample);
      if(key==='list')A.equal(await p.evaluate(async()=>(await qwBankRepository.getStatistics()).count),45);
      await p.screenshot({path:P.join(dir,key+'.png')});
    }
    A.deepEqual(errors,[]);report.rows.push({key,pass:true});
   }catch(e){report.rows.push({key,pass:false,error:e.message,errors});await p.screenshot({path:P.join(dir,key+'-fail.png')}).catch(()=>{});}
   finally{await ctx.close();}
  }
 }finally{await b.close();await fs.writeFile(P.join(dir,'routes.json'),JSON.stringify(report,null,2));}
 console.log(JSON.stringify(report.rows));if(report.rows.some(x=>!x.pass))process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
