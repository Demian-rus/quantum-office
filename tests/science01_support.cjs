const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const baseline=process.argv.includes('--before'),out='evidence/science-01';fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch();
 try{
  const p=await browser.newPage({offline:true,colorScheme:'light',viewport:{width:980,height:680}});
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  const items=[[65,75,220,75],[350,35,350,125],[65,220,240,157],[410,240,292,240,32]].map(([x,y,x2,y2,rotation])=>({kind:'ground',x,y,x2,y2,label:'',...(rotation?{rotation}:{})}));
  const svg=await p.evaluate(items=>qwDiagramSVG(qwValidateDiagram(items)),items);
  await p.setContent('<style>body{margin:0;display:grid;place-items:center;height:100vh;background:#f0f3f5}figure{padding:24px;width:78%;margin:0;border:1px solid #cdd7db;background:white}figcaption{font:600 20px system-ui;color:#243630}svg{display:block;width:100%}</style><figure><figcaption>Опоры и направление штрихов</figcaption>'+svg+'</figure>');
  await p.locator('figure').screenshot({path:out+'/support-'+(baseline?'before':'after')+'.png'});
  for(const zoom of [.75,1,1.5]){
   await p.locator('svg').evaluate((n,z)=>n.style.zoom=z,zoom);
   const groups=await p.locator('[data-qw-label-owner]').evaluateAll(nodes=>nodes.map(g=>[...g.querySelectorAll('line')].map(n=>n.getAttribute('stroke'))));
   assert.equal(groups.length,4);for(const [line,...hatches] of groups){assert.ok(hatches.length>3);assert.ok(hatches.every(c=>baseline?c!==line:c===line));}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
