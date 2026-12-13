/* Every QWORK layout uses plain text ordinals, not framed markers. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),{chromium}=require('playwright');
(async()=>{
 const html=await fs.readFile('Quantum-Office.html'),server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const browser=await chromium.launch();
 try{
  const p=await browser.newPage({viewport:{width:1450,height:1000}});await p.goto('http://127.0.0.1:'+server.address().port);
  const out='evidence/product-quality01';await fs.mkdir(out,{recursive:true});
  for(const format of ['booklet','compact','practice','worksheet','exam','answers']){
   const markup=await p.evaluate(format=>{const tasks=[1,2,3].map(i=>({...qwTask('short'),prompt:'Тело прошло '+i+' м. Определите путь.',answer:String(i)}));return qwPrintDocumentHTML({...qwProject(),layout:format==='answers'?'booklet':format,tasks},false,{format});},format);
   const preview=await browser.newPage({viewport:{width:1000,height:1200}});await preview.setContent(markup);await preview.waitForFunction(()=>document.body.dataset.qwLayoutReady==='true');
   const verify=()=>Array.from(document.querySelectorAll('.qw-print-number')).filter(n=>n.getBoundingClientRect().width>0).map(n=>{const s=getComputedStyle(n);return {text:n.textContent,weight:s.fontWeight,border:[s.borderTopWidth,s.borderRightWidth,s.borderBottomWidth,s.borderLeftWidth],radius:s.borderRadius,background:s.backgroundColor,shadow:s.boxShadow};});
   for(const media of ['screen','print']){
    await preview.emulateMedia({media});const actual=await preview.evaluate(verify);assert.deepEqual(actual.map(n=>n.text),['1.','2.','3.'],format+' '+media);
    for(const n of actual){assert.equal(n.weight,'700');assert.deepEqual(n.border,['0px','0px','0px','0px']);assert.equal(n.radius,'0px');assert.equal(n.background,'rgba(0, 0, 0, 0)');assert.equal(n.shadow,'none');}
   }
   await preview.pdf({path:out+'/numbering-'+format+'.pdf',preferCSSPageSize:true,printBackground:true});await preview.close();
  }
  console.log('PASS plain bold ordinal: every layout, screen and print');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
