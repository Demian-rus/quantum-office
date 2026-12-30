// Exercise the application's MathML renderer. A local comparison face is never shipped.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs');
const out='evidence/formula-typeproof/';
const samples=[
 'x y g a v m', 'α β γ Δ μ ρ ω','0 1 2 3 4 5 6 7 8 9','a+b−c=d×e÷f',
 '\\tg α=\\frac{\\sin α}{\\cos α}',
 '\\sqrt{1+\\frac{1}{\\sqrt{1+x^2}}}',
 '\\vec{v}_{0x}+\\vec{a}t, x^{2}'
];
async function proof(){
 fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch();
 try{
  const c=await b.newContext({offline:true,viewport:{width:720,height:920},deviceScaleFactor:2}),p=await c.newPage();
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);
  const cdp=await c.newCDPSession(p);
  await cdp.send('DOM.enable');await cdp.send('CSS.enable');
  const faces=process.argv.slice(2);
  if(!faces.length)faces.push('Cambria Math');
  for(const name of faces){
   const file=name.endsWith('.woff2')?fs.readFileSync(name,'base64'):null;
   const label=path.basename(name,'.woff2').split('-')[0];
   await p.evaluate(async({name,file,samples})=>{
    qwStudyFonts();
    if(file){const face=new FontFace('Compare'+file.length,'url(data:font/woff2;base64,'+file+')');await face.load();document.fonts.add(face);name=face.family}
    const area=document.createElement('article');
    area.id='proof';document.body.replaceChildren(area);
    area.style.cssText='position:fixed;inset:0 auto auto 0;background:white;color:#142a35;padding:0 12px;width:340px;font:24px/1.1 serif';
    for(const s of samples){
     const row=document.createElement('div');
     row.style.cssText='text-align:center;align-content:center;height:48px';
     row.innerHTML=qwRichMath(s,false,true,null,3);
     if(row.querySelector('mfrac'))row.style.height='96px';
     const m=row.querySelector('math');if(!m)throw Error(s);
     m.style.fontFamily='"'+name+'"';m.style.fontSize='24px';
     area.append(row);
    }
    await document.fonts.ready;
   },{name,file,samples});
   const root=(await cdp.send('DOM.getDocument')).root.nodeId;
   const {nodeIds}=await cdp.send('DOM.querySelectorAll',{nodeId:root,selector:'#proof :is(mi,mn,mo,mtext)'});
   const fonts=[];
   for(const nodeId of nodeIds){
    const {fonts:used}=await cdp.send('CSS.getPlatformFontsForNode',{nodeId});
    fonts.push([ (await cdp.send('DOM.getOuterHTML',{nodeId})).outerHTML,used]);
   }
   const families=[...new Set(fonts.flatMap(([,fs])=>fs.map(f=>f.familyName)))];
   console.log(label,JSON.stringify(families));
   if(name==='Cambria Math'&&!families.includes(name)){console.log('Cambria Math unavailable on this host');continue}
   fs.writeFileSync(out+label+'.json',JSON.stringify(fonts,null,2));
   await p.locator('#proof').screenshot({path:out+label+'.png'});
  }
 }finally{await b.close()}
}
proof().catch(e=>{console.error(e);process.exitCode=1});
