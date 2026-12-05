const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const edge=process.argv.includes('--edge');
 const browser=await chromium.launch(edge?{channel:'msedge'}:{});
 try{
  const source=path.resolve(process.env.QO_PRINT_INPUT_DIR||'evidence/studio-03');
  const out=path.resolve(process.env.QO_TEST_OUTPUT_DIR||(edge?path.join(source,'edge'):source)),docPath=path.join(source,'energy.qmaterial');
  const doc=JSON.parse(fs.readFileSync(docPath,'utf8'));
  fs.mkdirSync(out,{recursive:true});
  const p=await browser.newPage({offline:true,colorScheme:'light'});await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  await p.locator('.global-bar [data-target=studio]').click();await p.locator('#material-file').setInputFiles(docPath);
  const menu=p.locator('.ms-export summary');
  const paper=await browser.newPage({offline:true});const printOpts={preferCSSPageSize:true,format:'A4',printBackground:true,displayHeaderFooter:true};
  // Exercise the toolbar, frame generation and readiness checks. Capture the prepared frame at print().
  await p.evaluate(()=>{window.qwPrintPreparedFrame=frame=>{window.printPayload='<!doctype html>'+frame.contentDocument.documentElement.outerHTML;frame.remove();};});
  for(const mode of ['full','clean']){
   await menu.click();await p.locator('[data-ms=export-mode]').selectOption(mode);await p.locator('[data-ms=print]').click();
   await p.waitForFunction(()=>Boolean(window.printPayload));
   const html=await p.evaluate(()=>{const html=window.printPayload;window.printPayload=null;return html;});
   await paper.setContent(html);await paper.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));});
   assert.equal(await paper.locator('figure svg').count(),4);assert.equal(await paper.locator('figure img').count(),1);
   assert.equal(await paper.locator('aside').count(),mode==='full'?1:0);assert.equal((await paper.locator('body').innerText()).includes('02:10–03:10'),mode==='full');
   assert.ok(await paper.locator('math').count()>=2);assert.equal(await paper.locator('table').count(),1);
   await paper.pdf({...printOpts,path:out+'/energy-'+mode+'.pdf'});
   if(mode==='full'){
    await paper.addStyleTag({content:'@page{size:A4;margin:18mm}'});await paper.pdf({...printOpts,path:out+'/margin-control.pdf'});
   }
   if(await menu.evaluate(n=>n.parentElement.open))await menu.click();
  }
  assert.deepEqual(await p.evaluate(()=>materialSession.doc),doc);
  for(const type of ['lecture','post']){
   const html=await p.evaluate(type=>materialPrintHTML({...materialSession.doc,type},true),type);
   await paper.setContent(html);
   await paper.evaluate(await p.evaluate(()=>'(async()=>{'+[qwAlignSVGText,qwMeasureSVGInk,materialPreparePrintDocument].map(f=>f.toString()).join('\n')+'\nawait materialPreparePrintDocument(document);})()'));
   await paper.pdf({...printOpts,path:out+'/'+type+'-check.pdf'});
  }
  console.log('PASS export controls, full/clean HTML and immutable source; generated actual PDFs with headers enabled');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
