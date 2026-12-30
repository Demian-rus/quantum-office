const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const baseline=process.argv.includes('--baseline'),out='evidence/studio-03-final',browser=await chromium.launch();
 try{
  const p=await browser.newPage({offline:true,colorScheme:'light'});await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  await p.locator('.global-bar [data-target=studio]').click();await p.locator('#material-file').setInputFiles(path.resolve('evidence/studio-03/energy.qmaterial'));
  await p.locator('.ms-page').waitFor();
  await p.evaluate(()=>{window.qwPrintPreparedFrame=frame=>{frame.dataset.prepared='yes';};});
  await p.locator('.ms-export summary').click();await p.locator('[data-ms=export-mode]').selectOption('full');await p.locator('[data-ms=print]').click();
  const frame=p.locator('iframe[data-prepared]');await frame.waitFor({state:'attached'});
  const metrics=await frame.evaluate(frame=>{
   const d=frame.contentDocument,w=frame.contentWindow,mm=96/25.4,figures=[];
   for(const f of d.querySelectorAll('figure')){
    const art=f.querySelector('img,svg'),v=art.viewBox?.baseVal;
    const rect=art.getBoundingClientRect();
    const ink=v?qwMeasureSVGInk(art):null;
    figures.push({caption:f.textContent.trim().slice(-60),widthMm:rect.width/mm,heightMm:rect.height/mm,
     viewport:v?[v.x,v.y,v.width,v.height]:null,ink,figureBreak:w.getComputedStyle(f).breakInside});
   }
   return {figures,font:w.getComputedStyle(d.body).fontSize,sectionBreak:w.getComputedStyle(d.querySelector('section')).breakInside};
  });
  fs.writeFileSync(path.join(out,baseline?'before.json':'after.json'),JSON.stringify(metrics,null,2));
  if(!baseline){
   const b=JSON.parse(fs.readFileSync(out+'/before.json'));assert.equal(metrics.font,b.font);
   metrics.figures.forEach((f,i)=>{
    const old=b.figures[i];assert.ok(Math.abs(f.widthMm-old.widthMm)<.1);
    if(!f.ink){assert.equal(f.heightMm,old.heightMm);return;}
    assert.ok(f.viewport[1]<=f.ink.y+1&&f.viewport[1]+f.viewport[3]>=f.ink.y+f.ink.height-1);
    assert.ok(f.heightMm<old.heightMm);
   });
  }
  console.log(metrics.figures.map(f=>[Math.round(f.widthMm),Math.round(f.heightMm),f.ink&&Math.round(f.ink.height)]),metrics.font,metrics.sectionBreak);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
