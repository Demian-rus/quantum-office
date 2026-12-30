/* Independent compatibility QA on actual Bank and Studio. All inputs synthetic.
 * --baseline captures genuine PS04 legacy attachment/PNG/PDF from ordinary artifact;
 * --final restores those exact hashes, verifies legacy, actual writing, cancellation, save, reopen and Studio.
 * QO_CHROME_BIN custom installed browser; default headless Edge.
 */
'use strict';
const fs=require('node:fs/promises'),P=require('node:path'),A=require('node:assert/strict'),{createHash}=require('node:crypto'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const {id,seedBank,restoreBank,openBank,setZoom,setScroll}=require('./ink01-fixture.cjs');
const sha=b=>createHash('sha256').update(b).digest('hex');
const digest=v=>sha(JSON.stringify(v));
const pen=(name,color,points,width=.6)=>({id:name,tool:'pen',profile:'adaptive-pen-v1',color,widthMm:width,captureScale:1.47,points});
const oldBook=version=>({version,pages:[{id:'p-legacy-1',grid:true,strokes:[pen('pen-old-a','#174385',[[16,102],[24,109],[31,104],[42,103]],.4),pen('pen-old-dot','#121212',[[50,120]],.6),...(version===3?[{id:'marker-old',tool:'marker',profile:'shared-smooth-centerline-v1',color:'#f9c922',widthMm:3,captureScale:1,opacity:.35,points:[[68,126],[100,126]]},{id:'brush-old',tool:'brush',profile:'brush-v2',color:'#273844',widthMm:1.1,captureScale:1,opacity:.9,angle:0,points:[[20,142],[24,139],[28,143],[39,139]],pressure:[.15,.42,.8,.2]},{id:'shape-old',tool:'shape',shape:'rectangle',color:'#174385',widthMm:.6,fill:null,points:[[114,132],[151,158]]}]:[])]},{id:'p-legacy-2',grid:false,strokes:[pen('pen-old-b','#ba383c',[[35,39],[50,35],[52,42],[39,44]],.6)]}]});
async function launch(){return chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});}
async function fresh(browser,w=1366,h=900){const c=await browser.newContext({offline:true,viewport:{width:w,height:h},acceptDownloads:true}),p=await c.newPage(),errors=[];p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(e.message));return{c,p,errors};}
const snap=p=>p.evaluate(async()=>{const cap=await QuantumOfficeInkHost.captureRecovery();return cap?.record?.ink;});
const stored=p=>p.evaluate(async id=>qwBankRepository.readInk(id),id);
async function createLegacy(p,version){
 await seedBank(p);await p.reload();const {ink}=await openBank(p),row=await stored(p);const frame=p.frames().find(f=>f.parentFrame()===p.mainFrame()&&f.url()==='about:srcdoc');
 A.ok(frame,'Bank embedded Ink frame exists');const inkModel=oldBook(version);
 const saved=await frame.evaluate(async({row,inkModel})=>{const source=InkContract.condition(row.task.task);const proof=await InkPublisher.prepared(source,null,4,row.task.number);return InkContract.attachment({bankId:row.bank,taskId:row.task.id,born:row.task.born,generation:row.task.generation},1,source,proof.layout,inkModel);},{row,inkModel});
 await p.evaluate(async({saved,row})=>qwBankRepository.saveInk(saved,row.task.revision),{saved,row});
 const backup=await p.evaluate(async()=>qwBankRepository.createVerifiedBackup());const check=await stored(p);A.deepEqual(check.ink.ink,inkModel);A.equal(check.ink.sha256,saved.sha256);return backup;
}
async function UIExport(p,ink,out,{format='png',range='current',component='full',grid=true,name}={}){
 await ink.locator('#ink-science-export').click();
 await ink.locator('#ise-format').selectOption(format);await ink.locator('#ise-range').selectOption(range);await ink.locator('#ise-layer').selectOption(component);await ink.locator('#ise-grid').setChecked(grid);if(range==='current')await ink.locator('#ise-page').selectOption('0');
 await ink.locator('#ise-save:not([disabled])').waitFor({timeout:30000});
 const pending=p.waitForEvent('download',{timeout:35000});await ink.locator('#ise-save').click();const dl=await pending;await dl.saveAs(P.join(out,name));
 const bytes=await fs.readFile(P.join(out,name));const stamp={size:bytes.length,sha:sha(bytes)};
 if(format==='png'&&range==='current'){A.ok(bytes.subarray(1,4).toString()==='PNG');stamp.geometry=[bytes.readUInt32BE(16),bytes.readUInt32BE(20)];A.deepEqual(stamp.geometry,[2480,3508]);}
 if(format==='pdf'){A.equal(bytes.subarray(0,4).toString(),'%PDF');stamp.geometry=await p.evaluate(async raw=>{const d=await PDFLib.PDFDocument.load(raw);return d.getPages().map(pg=>[Math.round(pg.getWidth()),Math.round(pg.getHeight())]);},bytes.toString('base64'));A.deepEqual(stamp.geometry,range==='all'?[[595,842],[595,842]]:[[595,842]]);}
 if(await ink.locator('#ise-dialog').isVisible()){const x=ink.locator('#ise-close,[data-ise-close]:visible').first();if(await x.isVisible())await x.click();else await p.keyboard.press('Escape');}
 return stamp;
}
async function draw(p,layer,mm){
 const box=await layer.boundingBox(),points=mm.map(([x,y])=>[box.x+x*box.width/210,box.y+y*box.height/297]);await p.mouse.move(...points[0]);await p.mouse.down();for(const point of points.slice(1))await p.mouse.move(...point,{steps:5});await p.mouse.up();
}
async function studioOpen(p,title='INK01 synthetic Studio'){
 await p.locator('.global-bar [data-target="studio"]').click();const ms=k=>p.locator('[data-ms="'+k+'"]');await ms('new').click();await ms('newtype').selectOption('handwriting');await ms('new-title').fill(title);await ms('create').click();const ink=p.frameLocator('.ms-ink-frame'),sheet=ink.frameLocator('#publication'),layer=sheet.locator('.ink-layer').first();await layer.waitFor();return{ink,sheet,layer,title};
}
async function baseline(file,out){
 await fs.mkdir(out,{recursive:true});const b=await launch(),report={sha:sha(await fs.readFile(file)),rows:[]};try{for(const version of [1,3]){
  const item={version},a=await fresh(b);report.rows.push(item);try{
   await a.p.goto(pathToFileURL(P.resolve(file)).href);const backup=await createLegacy(a.p,version);const filename=P.join(out,'legacy-v'+version+'.json');await fs.writeFile(filename,JSON.stringify(backup));item.backup=sha(await fs.readFile(filename));
  }finally{await a.c.close();}
  const f=await fresh(b);try{const p=f.p;await p.goto(pathToFileURL(P.resolve(file)).href);await restoreBank(p,JSON.parse(await fs.readFile(P.join(out,'legacy-v'+version+'.json'),'utf8')));await p.reload();const {ink,sheet,layer}=await openBank(p);await setZoom(ink,1.47);await setScroll(sheet,512);
   const frozen=await stored(p);item.model=digest(frozen.ink.ink);item.attachment=frozen.ink.sha256;item.source=frozen.ink.sourceHash;A.deepEqual(frozen.ink.ink,oldBook(version));A.equal(await layer.locator('[data-stroke]').count(),oldBook(version).pages[0].strokes.length);await p.screenshot({path:P.join(out,'legacy-v'+version+'.png')});
   item.png=await UIExport(p,ink,out,{name:'legacy-v'+version+'-export.png'});item.pdf=await UIExport(p,ink,out,{format:'pdf',range:'all',name:'legacy-v'+version+'-export.pdf'});
   A.equal((await stored(p)).ink.sha256,item.attachment,'legacy export never rewrites storage');A.deepEqual(f.errors,[]);item.pass=true;
  }finally{await f.c.close();}
 }}finally{await b.close();await fs.writeFile(P.join(out,'legacy-baseline.json'),JSON.stringify(report,null,2));}return report;
}
module.exports={oldBook,createLegacy,studioOpen,snap,stored,UIExport,draw,baseline,fresh,launch,sha,digest};
if(require.main===module&&process.argv[2]==='--baseline')baseline(...process.argv.slice(3)).then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e);process.exitCode=1;});
