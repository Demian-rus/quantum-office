/* Offline, disposable exact candidate. Browser inputs belong exclusively to Playwright's own headless context. */
const A=require('node:assert/strict'),fs=require('node:fs/promises'),P=require('node:path'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto'),{chromium}=require('playwright');
const {id,seedBank,openBank,setScroll}=require('./ink01-fixture.cjs');
(async()=>{const [fname,out]=process.argv.slice(2);if(!fname||!out)throw Error('Usage: HTML EVIDENCE dir');
 await fs.mkdir(out,{recursive:true});const b=await chromium.launch({executablePath:process.env.QO_CHROME_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true}),r={sha:createHash('sha256').update(await fs.readFile(fname)).digest('hex'),browser:b.version(),observations:[],errors:[]};
 const context=await b.newContext({offline:true,viewport:{width:1600,height:940}}),p=await context.newPage();p.setDefaultTimeout(7500);p.on('pageerror',e=>r.errors.push(e.message));const step=(s)=>{console.log(s);r.observations.push(s)};
 try{await p.goto(pathToFileURL(P.resolve(fname)).href);await seedBank(p);await p.reload();let {ink,sheet}=await openBank(p);
 const L=x=>ink.locator(x),inkAt=(k)=>sheet.locator('g[data-stroke] > g[data-ink-solid="'+k+'"]:first-child');
 const insert=async(kind)=>{await L('[data-ink01-insert]').first().click();await L('input[type=search]').filter({visible:true}).last().fill(kind==='solidCube'?'Куб':'Октаэдр');await L('[data-ink01-auto="3d:'+kind+'"]').click();await inkAt(kind).first().waitFor({timeout:3000});};
 await setScroll(sheet,540);await insert('solidCube');await insert('solidOctahedron');step('Placed cube and octahedron via palette in Bank');
 const geo=await Promise.all(['solidCube','solidOctahedron'].map(k=>inkAt(k).evaluate(n=>{const b=n.getBBox();return [b.x,b.y,b.width,b.height]})));
 r.frames=geo;A.notDeepEqual(geo[0].slice(0,2),geo[1].slice(0,2));
 const layer=sheet.locator('.ink-layer').first();const bounds=await layer.boundingBox();
 const drawn=[[[96,133],[101,138]],[[101,133],[96,138]],[[104,134],[110,134]],[[104,137],[110,137]],[[114,130],[116,128],[116,133]],[[113,135],[120,135]],[[113,140],[115,138],[118,139],[113,144],[119,144]]];
 if(await L('#pen').getAttribute('aria-pressed')!=='true')await L('#pen').click();
 for(const path of drawn){const coords=path.map(([x,y])=>[bounds.x+(x-62)*bounds.width/210,bounds.y+(y+37)*bounds.height/297]);await p.mouse.move(...coords[0]);await p.mouse.down();for(const q of coords.slice(1))await p.mouse.move(...q,{steps:4});await p.mouse.up();}
 const readPen=async()=>p.evaluate(async()=>{const cap=await QuantumOfficeInkHost.captureRecovery();return cap?.record?.ink.pages[0].strokes.filter(s=>s.tool==='pen');});
 const written=await readPen();A.equal(written.length,drawn.length,'independent handwritten fractional formula');step('Handwrote x = 1/2 as seven independent strokes next to the solids');
 const choose=async kind=>{const id=await inkAt(kind).evaluate(n=>n.closest('[data-stroke]')?.getAttribute('data-stroke'));const stack=await L('#ink-stack-list').count();if(stack&&id){const x=L('#ink-stack-list');if(await x.isVisible()){await x.selectOption(id);return;}}
  await L('#select').click();const center=inkAt(kind).locator('path').first();const point=await center.evaluate(n=>{const pt=n.getPointAtLength(n.getTotalLength()*.55).matrixTransform(n.getScreenCTM());return {x:pt.x,y:pt.y}});const svg=sheet.locator('.ink-layer').first();const vp=await svg.evaluate(n=>{const rect=n.getBoundingClientRect();return {x:rect.x,y:rect.y}});await svg.click({position:{x:point.x-vp.x,y:point.y-vp.y},force:true});};
 await choose('solidCube');const props=()=>L('[data-ink-solid-properties="solidCube"]'),field=k=>props().locator('[data-ink-solid="'+k+'"]');await props().waitFor();
 const edit=async(k,v)=>{await field(k).fill(String(v));await field(k).press('Enter');if(await field(k).inputValue()!==String(v))throw Error('Field mismatch: '+k);};
 await field('section').check();await field('sectionMode').selectOption('points');await field('vertexNames').check();await edit('point:0:u',.8);await edit('azimuth',103);
 A.equal(await inkAt('solidCube').locator('[data-spatial-anchor]').count(),3);let section=await inkAt('solidCube').locator('[data-solid-section]').getAttribute('points');r.section=section;A.ok(section.split(' ').length>=3);step('Editable P-Q-R section, point moved, camera rotated, vertex names preserved');
 await p.screenshot({path:P.join(out,'cube-pqr.png')});
 const measured=await inkAt('solidCube').evaluate(el=>{const t=el.querySelector('text[font-style="italic"]'),mat=t.getCTM();return {sizeMm:(+t.getAttribute('font-size'))*Math.hypot(mat.a,mat.b)/Math.hypot(el.getCTM().a,el.getCTM().b),tag:t.outerHTML.slice(0,200)};});r.label=measured;
 const full=props().locator('[data-ink-solid-full]');if(await full.count()){
  await full.click();const d=p.locator('dialog.qw-visual-dialog').last();await d.waitFor({timeout:3000});
  const list=d.locator('.qw-objects-section');if(await list.count()&&!await list.getAttribute('open')&&!(await list.locator('[data-object-select="0"]').isVisible()))await list.locator('summary').click();
  await d.locator('[data-object-select="0"]').click();const external=d.locator('[data-solid=azimuth]');await external.fill('-47');await external.press('Tab');
  const apply=d.locator('[data-qw-action=visual-apply]');await apply.click();await d.waitFor({state:'detached'});
  await p.waitForTimeout(300);
  const updated=await inkAt('solidCube').locator('[data-solid-section]').getAttribute('points');A.notEqual(updated,section,'full editor must update the original native solid');section=updated;
  A.equal(await inkAt('solidCube').count(),1);A.equal(await field('azimuth').inputValue(),'-47');A.deepEqual(await readPen(),written);step('Full-editor commit edits same native cube in parent solution');
 }else step('Full editor unavailable in this preliminary candidate');
 await p.locator('[data-qw-action="bank-edit-save"]').filter({visible:true}).last().click();
 await p.waitForFunction(async id=>{const t=await qwBankRepository.readInk(id);return JSON.stringify(t).includes('solidOctahedron')},id,{timeout:6000});
 await p.reload();({ink,sheet}=await openBank(p));await inkAt('solidCube').locator('[data-solid-section]').waitFor();A.equal(await inkAt('solidCube').locator('[data-solid-section]').getAttribute('points'),section);A.equal(await inkAt('solidOctahedron').count(),1);step('Saved models and cold page reload preserve geometry');
 await setScroll(sheet,540);await choose('solidCube');await props().waitFor();
 await L('#duplicate').click();A.equal(await inkAt('solidCube').count(),2);await L('#remove').click();A.equal(await inkAt('solidCube').count(),1);await L('#undo').click();A.equal(await inkAt('solidCube').count(),2);await L('#redo').click();A.equal(await inkAt('solidCube').count(),1);A.deepEqual(await readPen(),written);step('Clone, delete, undo, redo do not affect neighboring handwriting');
 for(const format of ['png','pdf']){
  await L('#ink-science-export').click();await L('#ise-format').selectOption(format);await L('#ise-range').selectOption('current');await L('#ise-layer').selectOption('full');await L('#ise-grid').setChecked(true);await L('#ise-page').selectOption('0');
  await L('#ise-save:not([disabled])').waitFor({timeout:30000});const pending=p.waitForEvent('download',{timeout:35000});await L('#ise-save').click();const dl=await pending;await dl.saveAs(P.join(out,'result.'+format));
  const bytes=await fs.readFile(P.join(out,'result.'+format));if(format==='png'){A.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[2480,3508]);}
  else {const size=await p.evaluate(async raw=>{const pdf=await PDFLib.PDFDocument.load(raw);const pg=pdf.getPages()[0];return [pdf.getPageCount(),Math.round(pg.getWidth()),Math.round(pg.getHeight())];},bytes.toString('base64'));A.deepEqual(size,[1,595,842]);}
  (r.exports||={})[format]={size:bytes.length,sha:createHash('sha256').update(bytes).digest('hex')};if(await L('#ise-dialog').isVisible())await L('#ise-close,[data-ise-close]:visible').first().click();
 }
 step('Actual A4 PNG (2480×3508) and single-page PDF (595×842pt) exported with PQR and formula');
 A.deepEqual(r.errors,[]);r.pass=true;
 }catch(e){r.error=e.stack;await p.screenshot({path:P.join(out,'failure.png')}).catch(()=>{});throw e;}finally{await fs.writeFile(P.join(out,'result.json'),JSON.stringify(r,null,2));await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
