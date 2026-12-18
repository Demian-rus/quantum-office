const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs');
const assert=require('node:assert/strict');
const out='evidence/formula-typeproof/';
const demo='evidence/formula-readability/Quantum-Office-FORMULA-QUALITY-01.2.html';
async function sample(b,file,tag){
 const p=await b.newPage({offline:true,viewport:{width:1540,height:1090}});
 p.setDefaultTimeout(7500);
 const cdp=await p.context().newCDPSession(p);
 await cdp.send('DOM.enable');await cdp.send('CSS.enable');
 const fonts=async selector=>{
  const root=(await cdp.send('DOM.getDocument',{depth:-1,pierce:true})).root;
  const {nodeIds}=await cdp.send('DOM.querySelectorAll',{nodeId:root.nodeId,selector});
  const result=[];
  for(const nodeId of nodeIds){
   const {node}=await cdp.send('DOM.describeNode',{nodeId,depth:3,pierce:true});
   const ids=[nodeId];
   for(const shadow of node.shadowRoots||[])for(const el of shadow.children||[])if(el.nodeId)ids.push(el.nodeId);
   const usage=[];
   for(const id of ids){
    usage.push(...(await cdp.send('CSS.getPlatformFontsForNode',{nodeId:id})).fonts);
    if(usage.length)break; // Chromium may also expose the same input through its shadow tree.
   }
   result.push({markup:(await cdp.send('DOM.getOuterHTML',{nodeId})).outerHTML,usage});
  }
  return result;
 };
 await p.goto(pathToFileURL(path.resolve(file)).href);
 await p.locator('[data-material-id]').filter({hasText:'Размер формул'}).first().click();
 await p.locator('[data-ms-text] math').first().waitFor();
 await p.evaluate(()=>document.fonts.ready);
 const screen=()=>p.screenshot({path:out+tag+'-Studio.png'});
 await screen();
 const selector='[data-ms-text] math :is(mi,mn,mo,mtext)';
 const all=await fonts(selector);
 const detail=await p.locator(selector).evaluateAll(ns=>ns.filter(n=>['x','+','α','g'].includes(n.textContent)).map(n=>{
  const s=getComputedStyle(n),r=n.getBoundingClientRect();
  const parents=[];for(let a=n;a;a=a.parentElement){const css=getComputedStyle(a);if(css.transform!=='none'||css.filter!=='none'||css.textShadow!=='none')parents.push([a.tagName,css.transform,css.filter,css.textShadow])}
  return {char:n.textContent,weight:s.fontWeight,style:s.fontStyle,stroke:s.webkitTextStrokeWidth,parents,px:parseFloat(s.fontSize),x:r.x,y:r.y};
 }));
 const region=await p.locator('[data-ms-text]').first().boundingBox();
 await p.screenshot({path:out+tag+'-Excerpt.png',clip:{x:Math.floor(region.x)-12,y:Math.floor(region.y)-45,width:630,height:844}});
 const eq=p.locator('.qw-equation-editor');
 await p.evaluate(()=>qwEquationEditor('x+g=α+1',()=>{},false,()=>{},undefined,'',{mode:'inline',size:100}));
 await eq.waitFor();
 await p.evaluate(()=>document.fonts.ready);
 const visual=await fonts('[data-eq-build] input'),preview=await fonts('[data-eq-preview] :is(mi,mo,mn)');
 await eq.screenshot({path:out+tag+'-Glyphs.png'});
 const families=items=>[...new Set(items.flatMap(r=>r.usage.map(f=>f.familyName)))];
 console.log(tag,'Studio',families(all),'Fields',families(visual),'Preview',families(preview));
 fs.writeFileSync(out+tag+'-fonts.json',JSON.stringify({all,detail,visual,preview},null,2));
 if(tag==='After'){
  assert.deepEqual(families(all),['STIX Two Math']);
  assert.deepEqual(families(preview),['STIX Two Math']);
  assert.deepEqual(families(visual).sort(),['QO STIX Input','STIX Two Math']);
  const runs=visual.flatMap(v=>v.usage);
  assert.equal(runs.filter(f=>f.familyName==='QO STIX Input').reduce((n,f)=>n+f.glyphCount,0),3);
  assert.equal(runs.filter(f=>f.familyName==='STIX Two Math').reduce((n,f)=>n+f.glyphCount,0),4);
  assert.ok(detail.every(s=>s.weight==='400'&&s.parents.length===0&&s.stroke==='0px'));
  assert.ok(preview.length===7&&preview.every(s=>s.usage.length===1&&s.usage[0].glyphCount===1));
  assert.deepEqual(await p.locator('[data-eq-build] input').first().inputValue(),'x+g=α+1');
 }
 await p.locator('[data-eq-cancel]').click();
 await p.close();
}
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch();
 try{
  if(process.argv[2])await sample(b,process.argv[2],'Before');
  await sample(b,demo,'After');
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
