/* Real Studio import -> native interactive editor -> file round trip, offline. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const html=path.resolve(process.env.QO_TEST_HTML),out=path.resolve(process.env.QO_GEOMETRY_OUT);await fs.mkdir(out,{recursive:true});
 const errors=[],steps=[],browser=await chromium.launch({executablePath:process.env.QO_BROWSER,headless:true});
 try{
  const c=await browser.newContext({viewport:{width:1600,height:1000},colorScheme:'light',offline:true,acceptDownloads:true});const p=await c.newPage();p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.accept());p.setDefaultTimeout(7500);
  await p.goto(pathToFileURL(html).href);await p.locator('.global-bar [data-target=studio]').click();
  const open=async(buffer)=>{const title=JSON.parse(buffer).title;await p.locator('#material-file').setInputFiles({name:'geometry.qmaterial',mimeType:'application/json',buffer:Buffer.from(buffer)});await p.waitForFunction(t=>materialSession.doc?.title===t,title);};
  const ms=k=>p.locator('[data-ms="'+k+'"]'),fig=()=>ms('body').locator('.ms-diagram-object figure'),props=ms('object-properties');
  const dialog=p.locator('dialog').filter({has:p.locator('#qw-visual-stage')});const nativeModel=()=>p.evaluate(()=>structuredClone(materialSession.doc.blocks[0].items.find(o=>o.kind==='diagram').model));
  const select=async i=>{const list=dialog.locator('.qw-objects-section');if(!await list.evaluate(e=>e.open))await list.locator('summary').click();await list.locator('[data-object-select="'+i+'"]').click();};
  const edit=async()=>{await fig().click();await props.locator('[data-science=edit]').click();await dialog.waitFor();};
  const clickApply=()=>dialog.locator('[data-qw-action=visual-apply]').click();
  const fmt=async name=>{
   await fig().click();await props.locator('select').selectOption('png');const dl=p.waitForEvent('download');await props.locator('[data-science=export]').click();await(await dl).saveAs(path.join(out,name+'.png'));
   const buf=await fs.readFile(path.join(out,name+'.png'));assert.equal(buf.readUInt32BE(16),1040);
   const html=await p.evaluate(async()=>{const f=document.createElement('iframe'),r=new Promise(ok=>f.onload=ok);f.srcdoc=materialPrintHTML(materialValidate(materialSession.doc),false);document.body.append(f);try{await r;await materialPreparePrintDocument(f.contentDocument);return '<!doctype html>'+f.contentDocument.documentElement.outerHTML;}finally{f.remove();}});
   const q=await c.newPage();await q.setContent(html);await q.evaluate(()=>document.fonts.ready);await q.pdf({path:path.join(out,name+'.pdf'),format:'A4',printBackground:true,preferCSSPageSize:true});await q.close();
  };
  const readFile=async name=>await fs.readFile('demos/scientific02/geometry/'+name+'.qmaterial','utf8');
  await open(await readFile('Triangle-laboratory'));await fmt('Triangle-laboratory');const old=await nativeModel();await edit();await select(1);
  const handle=dialog.locator('[data-qw-object="1"] [data-qw-vertex="0"]');const box=await handle.boundingBox();assert.ok(box);const x=box.x+box.width/2,y=box.y+box.height/2;
  await p.keyboard.down('Shift');await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+42,y+20,{steps:9});await p.mouse.up();await p.keyboard.up('Shift');
  // Browser edit produced a genuine pointer movement, not an injected coordinate.
  await dialog.locator('[data-construction="median"]').click();await dialog.locator('#qw-triangle-relation').selectOption('incircle');await dialog.locator('[data-construction="choice"]').click();
  await clickApply();const a=await nativeModel(),at=Object.fromEntries(a.map(o=>[o.id,o])),t=at['sw2-triangle'];
  assert.ok(Math.abs(t.vertices[0].x-old[1].vertices[0].x)>5);const [A,B,C]=t.vertices,M=at['sw2-median'],H=at['sw2-altitude'],O=at['sw2-O'];
  assert.ok(Math.abs(M.x-A.x)<1e-8&&Math.abs(M.x2-(B.x+C.x)/2)<1e-8&&Math.abs(H.x2-A.x)<1e-8);const rr=Math.hypot(A.x-O.x,A.y-O.y);
  for(const z of [B,C])assert.ok(Math.abs(Math.hypot(z.x-O.x,z.y-O.y)-rr)<1e-8);assert.ok(a.some(o=>o.construction?.kind==='incircle'));assert.equal(a.length,old.length+2);
  steps.push('Studio: imported triangle, physically dragged A, checked exact median, foot and circle; two inspector additions');
  const dl=p.waitForEvent('download');await ms('export').click();const saved=await fs.readFile(await(await dl).path(),'utf8');const savedDoc=JSON.parse(saved);savedDoc.title+=' · повтор';await open(JSON.stringify(savedDoc));assert.deepEqual(await nativeModel(),a);steps.push('Exported native QMATERIAL, reopened with exact dependencies');
  await open(await readFile('Secant-laboratory'));await fmt('Secant-laboratory');await edit();await select(1);
  const other=dialog.locator('#qw-cross-other');await other.locator('xpath=ancestor::details').locator('summary').click();await other.selectOption('0');await dialog.locator('#qw-cross-branch').selectOption('1');await dialog.locator('[data-construction="intersection"]').click();
  await dialog.locator('#qw-visual-undo').click();await dialog.locator('#qw-visual-redo').click();await clickApply();const sec=await nativeModel();assert.equal(sec.length,6);const pt=sec.at(-1),src=sec[0];assert.ok(Math.abs(Math.hypot(pt.x-(src.x+src.x2)/2,pt.y-(src.y+src.y2)/2)-(src.x2-src.x)/2)<1e-8);steps.push('Secant intersection built from inspector, Undo/Redo, evaluated on the circle');
  await edit();await select(0);const tan=dialog.locator('#qw-tangent-point');await tan.locator('xpath=ancestor::details').locator('summary').click();await tan.selectOption('2');await dialog.locator('[data-construction="tangentAt"]').click();await clickApply();const m=await nativeModel();assert.equal(m.at(-1).construction.kind,'tangentAt');steps.push('Tangent at a linked intersection through native UI');assert.deepEqual(errors,[]);
  console.log(steps.join('; '));await fs.writeFile(path.join(out,'geometry-ui.json'),JSON.stringify({html,steps,errors},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
