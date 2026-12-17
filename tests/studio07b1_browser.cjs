// Isolated file:// run against the exact artifact offered for acceptance.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const out='evidence/studio07b1/',url=pathToFileURL(path.resolve(out+'Quantum-Office-STUDIO-07B.1.html')).href;
(async()=>{
 const b=await chromium.launch();
 const ctx=await b.newContext({offline:true,viewport:{width:1600,height:1000}});
 await ctx.addInitScript(()=>{window.print=()=>{}});
 const p=await ctx.newPage(),errors=[];
 p.setDefaultTimeout(7500);p.on('pageerror',e=>{errors.push(e.message);console.error(e)});p.on('dialog',d=>d.accept());
 const ink=p.frameLocator('.ms-ink-frame'),sheet=ink.frameLocator('#publication'),layer=sheet.locator('.ink-layer').first();
 const btn=id=>ink.locator('#'+id),click=id=>btn(id).click(),opt=(id,value)=>btn(id).selectOption({value});
 const shot=name=>p.screenshot({path:out+name+'.png'});
 const model=()=>p.evaluate(()=>structuredClone(materialSession.doc.blocks[0].items[0].model));
 const saved=()=>p.waitForFunction(()=>!materialSession.pending&&!materialSession.dirty&&!materialSession.error&&!materialInkBusy());
 const open=async()=>{await p.locator('[data-material-id]').filter({hasText:'Скорость и путь'}).click();await layer.waitFor();await saved()};
 const drag=async(x,y,u,v,proof=false)=>{
  const box=await layer.boundingBox(),k=box.width/297;
  await p.mouse.move(box.x+x*k,box.y+y*k);await p.mouse.down();
  await p.mouse.move(box.x+u*k,box.y+v*k,{steps:10});
  const preview=proof&&await layer.evaluate(async el=>{
   await new Promise(resolve=>el.ownerDocument.defaultView.requestAnimationFrame(resolve));
   return el.querySelector('.ink-preview path').getAttribute('d');
  });
  await p.mouse.up();
  if(proof)assert.equal(await layer.locator('.ink-strokes > g').last().locator('path').getAttribute('d'),preview);
 };
 async function comparison(){
  const cases=await p.evaluate(()=>{
   const points=[],pressure=[];
   for(let i=0;i<=300;i++){
    const t=i/300,x=8+t*144+6*Math.sin(t*8*Math.PI),y=27+16*Math.sin(t*8*Math.PI+.4);
    points.push([x+.29*Math.sin(i*2.7),y+.32*Math.cos(i*2.2)]);
    pressure.push(.54+.32*Math.cos(t*7*Math.PI)+.12*Math.sin(i*2.5));
   }
   return ['brush','nib'].map(tool=>[1,2].map(n=>{
    const s={id:'proof',tool,widthMm:5,color:tool==='brush'?'#135b9b':'#087b66',opacity:1,profile:tool+'-v'+n,angle:38,captureScale:4,points,pressure};
    const a=QuantumInk.strokeSVG(s),c=QuantumInk.publishStroke(JSON.parse(JSON.stringify(s)));
    if(a!==c)throw Error('Replay mismatch');return '<svg viewBox="0 0 160 54">'+a+'</svg>';
   }));
  });
  const tab=await ctx.newPage();await tab.setViewportSize({width:1550,height:800});
  await tab.setContent('<meta charset="utf-8"><style>body{margin:38px;background:#f2f6f7;color:#213948;font:20px Arial}h1{font-size:30px}main{display:grid;grid-template-columns:1fr 1fr;gap:14px}article{background:white;border-radius:12px;padding:16px}svg{display:block;width:100%}b{color:#17694f}</style><h1>Quantum Ink · одна траектория и один профиль нажима</h1><main>'+cases.map((row,i)=>row.map((svg,j)=>'<article><b>'+(i?'Каллиграфическое перо':'Кисть')+'</b> · '+(j?'07B.1 · v2':'07B · v1')+svg+'</article>').join('')).join('')+'</main>');
  await tab.screenshot({path:out+'Brush-Nib.png',fullPage:true});await tab.close();
 }
 async function pdf(clean){
  await opt('ink-export','pdf');
  const doc=ink.frameLocator('#measure');
  await doc.locator('section').nth(2).waitFor({state:'attached'});
  assert.equal(await doc.locator('.ink-paper').count(),clean?0:3);
  assert.equal(await doc.locator('.paper-handles').count(),0);
  const tab=await ctx.newPage();await tab.setContent(await doc.locator('html').evaluate(el=>el.outerHTML));
  const bytes=await tab.pdf({path:out+(clean?'Clean':'Notebook')+'.pdf',preferCSSPageSize:true,printBackground:true});
  await tab.close();
  const dims=await p.evaluate(async data=>{
   const pdf=await PDFLib.PDFDocument.load(Uint8Array.from(atob(data),c=>c.charCodeAt(0)));
   return pdf.getPages().map(p=>[p.getWidth(),p.getHeight()].map(n=>Math.round(n*25.4/72)));
  },bytes.toString('base64'));
  console.log('PDF millimetres',dims);
  assert.equal(dims.length,3);
  // Measuring MediaBox alone cannot detect Chromium shrinking content on
  // mixed formats. Check the right and bottom ink extrema of each fixture.
  for(const [j,[w,h]] of dims.entries()){
   const ppm=require('node:child_process').execFileSync('pdftoppm',
    ['-singlefile','-f',String(j+1),'-scale-to','900',out+(clean?'Clean':'Notebook')+'.pdf'],{maxBuffer:4000000});
   const [header,x,y]=/^P6\s+(\d+)\s+(\d+)\s+255\s/.exec(ppm.subarray(0,64).toString('ascii'));
   let right=0,bottom=0;
   for(let i=header.length;i<ppm.length;i+=3){
    if(Math.min(ppm[i],ppm[i+1],ppm[i+2])>=145)continue;
    const pixel=(i-header.length)/3;
    right=Math.max(right,pixel%x);bottom=Math.floor(pixel/x);
   }
   const mm=[right*w/x,bottom*h/y];
   console.log('Ink extents (mm)',j+1,mm);
   const target=[[283,181],[116,174],[396,273]][j];
   assert.ok(mm.every((v,k)=>Math.abs(v-target[k])<2));
  }
  [[297,210],[148,210],[420,297]].forEach((pair,i)=>pair.forEach((v,j)=>assert.ok(Math.abs(dims[i][j]-v)<=1)));
 }
 async function png(name,w,h){
  const [dl]=await Promise.all([p.waitForEvent('download'),opt('ink-export','png')]);
  const file=out+name+'.png';await dl.saveAs(file);const data=fs.readFileSync(file);
  assert.equal(data.readUInt32BE(16),Math.round(w*300/25.4));assert.equal(data.readUInt32BE(20),Math.round(h*300/25.4));
 }
 try{
  await p.goto(url);await comparison();await open();
  const original=await model();
  assert.equal(original.pages[0].sheet.regions.length,3);await shot('Combined');
  const archive=await p.evaluate(async()=>{
   const raw=await materialMakeArchive(),a=await materialReadArchive(new Blob([raw]));
   if(a.documents.length!==4)throw Error('Catalog roundtrip');return raw;
  });
  fs.writeFileSync(out+'Studio-07B.1.qmcatalog',archive);
  await click('shape');await ink.locator('[data-kind=polygon]').click();await btn('filled').check();await opt('pro-paint','cross');
  for(const [width,height,theme,zoom] of [[1280,600,'light',1],[1366,660,'dark',1.25],[1024,580,'light',1.1]]){
   await p.setViewportSize({width,height});await p.locator('.qo-theme-toggle').click();await p.locator('[data-appearance-theme='+theme+']').click();await p.keyboard.press('Escape');
   await ink.locator('body').evaluate((el,z)=>el.style.zoom=z,zoom);await p.waitForTimeout(350);
   if(!await btn('options').isVisible())await click('dismiss');
   const panel=btn('options'),head=ink.locator('.property-head');
   await panel.evaluate(el=>el.scrollTop=0);const pos=await head.boundingBox(),sheetY=(await layer.boundingBox()).y;
   if(width===1280)await shot('Panel-shapes');
   await panel.hover();await p.mouse.wheel(0,2000);await p.waitForTimeout(400);
   const report=await panel.evaluate(el=>[el.scrollTop,el.scrollHeight-el.clientHeight,el.scrollWidth-el.clientWidth]);
   console.log('Panel',width,height,zoom,theme,report);
   assert.equal(report[2],0);assert.ok(report[0]>0&&Math.abs(report[0]-report[1])<3);
   assert.ok(Math.abs((await layer.boundingBox()).y-sheetY)<1);
   assert.ok(Math.abs((await head.boundingBox()).y-pos.y)<1);
   const last=await btn('pro-hatchWidth').boundingBox();
   assert.ok(last.y+last.height<=height+1);await shot('Panel-'+width);
  }
  await ink.locator('body').evaluate(el=>el.style.zoom=1);
  await p.setViewportSize({width:1600,height:1000});await click('pen');await opt('page','0');
  await pdf(false);
  await click('sheet-settings');await btn('paper-print').uncheck();await click('paper-apply');
  await pdf(true);await png('Clean',297,210);await click('undo');assert.deepEqual(await model(),original);
  await png('Page-A4',297,210);
  await opt('page','1');await png('Page-A5',148,210);await opt('page','2');await png('Page-A3',420,297);await opt('page','0');
  await click('sheet-settings');await ink.locator('[data-paper=grid]').click();await shot('Paper-settings');
  await opt('paper-format','A5');await click('paper-apply');await ink.getByText(/станет слишком мал/).waitFor();
  assert.deepEqual(await model(),original);await click('paper-dismiss');
  await click('sheet-settings');await opt('paper-scope','selected');
  await ink.locator('#paper-pages input[value="1"]').check();await ink.locator('[data-paper=dots]').click();
  await btn('paper-step').fill('6');await click('paper-apply');await saved();
  assert.deepEqual((await model()).pages.map(p=>p.sheet.style.step),[6,6,5]);
  await click('undo');assert.deepEqual(await model(),original);
  await click('sheet-settings');await opt('paper-scope','all');await ink.locator('[data-paper=ruled]').click();await click('paper-apply');
  assert.ok((await model()).pages.every(p=>p.sheet.style.kind==='ruled'));await click('undo');
  await click('sheet-settings');await opt('paper-scope','default');await opt('paper-format','A3');await opt('paper-orientation','portrait');
  await ink.locator('[data-paper=color]').click();await click('paper-apply');await click('add');
  assert.equal((await model()).pages.at(-1).sheet.format,'A3');assert.equal((await model()).pages.at(-1).sheet.orientation,'portrait');
  await click('undo');await click('undo');await opt('page','0');
  await click('paper-mode');await click('region-new');await ink.locator('[data-paper=ruled]').click();await click('paper-apply');
  await drag(36,38,95,58);
  const region=async()=>(await model()).pages[0].sheet.regions.at(-1);
  assert.equal((await region()).style.kind,'ruled');const first=await region();
  await drag(48,47,55,49);assert.ok((await region()).x>first.x+5);
  const handle=await layer.locator('[data-corner=se]').boundingBox();
  await p.mouse.move(handle.x+5,handle.y+5);await p.mouse.down();await p.mouse.move(handle.x+45,handle.y+11);await p.mouse.up();
  assert.ok((await region()).width>first.width+4);
  await click('region-style');await ink.locator('[data-paper=grid]').click();await click('paper-apply');
  assert.equal((await region()).style.kind,'grid');await click('region-copy');assert.equal((await model()).pages[0].sheet.regions.length,5);
  await click('region-delete');await click('region-undo');assert.equal((await model()).pages[0].sheet.regions.length,5);
  await click('region-redo');assert.equal((await model()).pages[0].sheet.regions.length,4);await drag(48,47,48,47);await shot('Region-edit');
  await click('region-close');await click('brush');await drag(47,54,93,55,true);await click('nib');await drag(47,56,93,57,true);
  const edited=await model();assert.deepEqual(edited.pages[0].strokes.slice(-2).map(s=>s.profile),['brush-v2','nib-v2']);
  await saved();await click('back');await open();assert.deepEqual(await model(),edited);
  await click('sheet-settings');await btn('paper-print').uncheck();await click('paper-apply');
  await saved();await click('back');await open();
  assert.equal((await model()).printPaper,false);
  assert.equal((await model()).pages[0].sheet.regions.length,4);
  assert.deepEqual(errors,[]);console.log('PASS Studio 07B.1');
 }catch(e){console.log((await p.locator('body').innerText()).slice(-400));await shot('Failure');throw e}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
