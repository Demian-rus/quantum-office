/* Every 3D tile, not internal app model injection. A brand new offline browser context. */
const A=require('node:assert/strict'),fs=require('node:fs/promises'),P=require('node:path'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto'),{chromium}=require('playwright');
const kinds=['solidCube','solidBox','solidPyramid','solidCylinder','solidCone','solidSphere','solidTriPrism','solidTetrahedron','solidHexPrism','solidPyramidFrustum','solidConeFrustum','solidHemisphere','solidRegularPrism','solidRegularPyramid','solidOctahedron','solidObliquePrism'];
(async()=>{const [fname,out]=process.argv.slice(2);if(!fname||!out)throw Error('Usage: HTML EVIDENCE dir');await fs.mkdir(out,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true}),r={sha:createHash('sha256').update(await fs.readFile(fname)).digest('hex'),browser:b.version(),placed:[],errors:[]};
 const c=await b.newContext({offline:true,viewport:{width:1600,height:940}}),p=await c.newPage();p.setDefaultTimeout(7500);p.on('pageerror',e=>r.errors.push(e.message));
 try{await p.goto(pathToFileURL(P.resolve(fname)).href);const studio=p.locator('.global-bar [data-target="studio"]');await studio.click();const M=k=>p.locator('[data-ms="'+k+'"]');await M('new').click();await M('newtype').selectOption('handwriting');await M('new-title').fill('Стереометрия · синтетический образец');await M('create').click();
 const ink=p.frameLocator('.ms-ink-frame'),sheet=ink.frameLocator('#publication'),layer=sheet.locator('.ink-layer').first();await layer.waitFor();const L=s=>ink.locator(s);
 const gid=await p.evaluate(()=>materialSession.doc.id);
 for(const [i,kind] of kinds.entries()){
  await L('[data-ink01-insert]').first().click();await L('[data-ink01-category="3d"]').click();
  const tile=L('[data-ink01-entry="3d:'+kind+'"]').first();if(!await tile.count()){const show=L('section').filter({hasText:'Призмы'}).getByRole('button',{name:/Показать все/});await show.first().click();}
  await tile.click();const rect=await layer.boundingBox(),vb=await layer.evaluate(e=>{const box=e.viewBox.baseVal;return [box.width,box.height];});
  const x=14+(i%4)*24,y=19+Math.floor(i/4)*24,s=16,a=[rect.x+x*rect.width/vb[0],rect.y+y*rect.height/vb[1]],z=[rect.x+(x+s)*rect.width/vb[0],rect.y+(y+s)*rect.height/vb[1]];
  await p.mouse.move(...a);await p.mouse.down();await p.mouse.move(...z,{steps:7});await p.mouse.up();
  await sheet.locator('g[data-stroke]>g[data-ink-solid="'+kind+'"]:first-child').waitFor({timeout:3000});r.placed.push(kind);
 }
 A.deepEqual(r.placed,kinds);const captures=async()=>sheet.locator('g[data-stroke]>g[data-ink-solid]:first-child').evaluateAll(ns=>ns.map(n=>n.outerHTML));const original=await captures();await p.screenshot({path:P.join(out,'all-16.png')});await L('#back').click();await p.locator('[data-material-id="'+gid+'"]').waitFor();await p.reload();await studio.click();await p.locator('[data-material-id="'+gid+'"]').first().click();
 await layer.waitFor();const reopened=await sheet.locator('g[data-stroke]>g[data-ink-solid]:first-child').evaluateAll(ns=>ns.map(n=>n.getAttribute('data-ink-solid')));A.deepEqual(reopened,kinds);
 r.reopened=reopened;const cold=await captures();A.deepEqual(cold,original,'geometry, projection, position and drawing remain byte-identical across cold reopen');r.exactDrawings=cold.map(s=>createHash('sha256').update(s).digest('hex'));
 const target=sheet.locator('g[data-stroke]>g[data-ink-solid="solidObliquePrism"]:first-child');await L('#select').click();const point=await target.locator('path').first().evaluate(path=>{const dot=path.getPointAtLength(path.getTotalLength()*.55).matrixTransform(path.getScreenCTM()),r=path.closest('.ink-layer').getBoundingClientRect();return {x:dot.x-r.x,y:dot.y-r.y}});await layer.click({position:point,force:true});
 const inspector=L('[data-ink-solid-properties="solidObliquePrism"]'),num=inspector.locator('[data-ink-solid="n"]');await num.fill('7');await num.press('Enter');const change=await captures();
 A.deepEqual(change.slice(0,15),cold.slice(0,15));A.notEqual(change[15],cold[15]);r.coldEdit='n:4→7, first fifteen drawings unchanged';
 A.deepEqual(r.errors,[]);r.pass=true;console.log('PASS 16 real Studio tiles / pointer drag / save / reopen');
 }catch(e){r.error=e.stack;await p.screenshot({path:P.join(out,'failure.png')}).catch(()=>{});throw e;}finally{await fs.writeFile(P.join(out,'result.json'),JSON.stringify(r,null,2));await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
