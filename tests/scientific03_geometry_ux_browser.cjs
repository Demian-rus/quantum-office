/* Offline Studio native dialog, pointer actions and real editable QMATERIAL round trip.
 * node tests/scientific03_geometry_ux_browser.cjs HTML [--stereo] */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.QO_BROWSER||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
 const c=await b.newContext({offline:true,viewport:{width:1600,height:1000},acceptDownloads:true}),p=await c.newPage(),errors=[];p.setDefaultTimeout(5000);
 p.on('pageerror',e=>{errors.push(e.message);console.error('pageerror',e.message)});p.on('dialog',d=>d.accept());
 try{
 const html=path.resolve(process.argv[2]);await p.goto(pathToFileURL(html).href);await p.locator('.global-bar [data-target=studio]').click();
 const ms=k=>p.locator('[data-ms="'+k+'"]'),d=p.locator('dialog').filter({has:p.locator('#qw-visual-stage')}),stage=d.locator('#qw-visual-stage'),g=key=>d.locator(key),btn=k=>g('[data-q3-tool="'+k+'"]'),src=()=>p.evaluate(()=>structuredClone(materialSession.doc.blocks.flatMap(b=>b.items).find(o=>o.kind==='diagram').model));
 const pick=async i=>{const list=g('.qw-objects-section');if(!await list.evaluate(e=>e.open))await list.locator('summary').click();await list.locator('[data-object-select="'+i+'"]').click();};
 const edit=async()=>{await ms('body').locator('.ms-diagram-object figure').click();await ms('object-properties').locator('[data-science=edit]').click();await d.waitFor();};
 const commit=async()=>{await g('[data-qw-action=visual-apply]').click();await d.waitFor({state:'hidden'});};
 const screen=async(x,y)=>stage.locator('svg').first().evaluate((svg,[x,y])=>{const q=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM());return{x:q.x,y:q.y}},[x,y]);
 const tap=async(x,y)=>{const a=await screen(x,y);await p.mouse.click(a.x,a.y);};
 const pull=async(x,y,X,Y)=>{const a=await screen(x,y),z=await screen(X,Y);await p.mouse.move(a.x,a.y);await p.mouse.down();await p.mouse.move(z.x,z.y,{steps:10});await p.mouse.up();};
 const load=async(name,body)=>{const doc=JSON.parse(body);await p.locator('#material-file').setInputFiles({name,mimeType:'application/json',buffer:Buffer.from(body)});await p.waitForFunction(t=>materialSession.doc?.title===t,doc.title);};
 await ms('new').click();await ms('newtype').selectOption('mini');await ms('new-title').fill('Лабораторный чертёж');await ms('new-title').press('Enter');
 const gap=ms('body').locator('.ms-gap').first();await gap.locator('summary').click();await gap.locator('[data-insert-here=diagram]').click();
 assert.equal(await stage.locator('[data-qw-object]').count(),0);
 await btn('circleRadius').click();await tap(260,155);await tap(350,155);
 assert.equal(await stage.locator('[data-qw-object]').count(),2,await g('#qw-visual-state').textContent());
 await btn('triangle3').click();await tap(350,155);await tap(260,65);await tap(206,227);
 assert.equal(await stage.locator('[data-qw-object]').count(),6,await g('#qw-visual-state').textContent());
 console.log('Blank canvas: 1 center + 1 radius circle + 3 constrained points + triangle');
 assert.equal(await g('[data-q3-jump]').count(),3);
 await d.locator('[data-q3-measure]').check();await g('[data-q3-unit]').selectOption('см');await g('[data-q3-scale]').fill('10');await g('[data-q3-scale]').press('Tab');
 await pick(1);const radius=g('[data-q3-param="radius"]');await radius.fill('76');await radius.press('Tab');await g('#qw-visual-undo').click();await g('#qw-visual-redo').click();
 await commit();const initial=await src(),[center,circle,A,B,C,T]=initial;assert.equal(circle.construction.radius,76);assert.equal(T.construction.kind,'triangle3');assert.deepEqual(T.measurement,{unit:'см',pxPerUnit:10});
 assert.ok([A,B,C].every(v=>v.construction?.kind==='onCircle'&&v.construction.reference===circle.id));
 const exact=(m,r)=>{const [center,circle,...rest]=m,tri=rest.find(o=>o.construction?.kind==='triangle3');for(const pt of rest.filter(p=>p.construction?.kind==='onCircle'))assert.ok(Math.abs(Math.hypot(pt.x-center.x,pt.y-center.y)-r)<1e-6);for(let i=0;i<3;i++){const pt=m.find(v=>v.id===['reference','other','third'].map(k=>tri.construction[k])[i]);assert.ok(Math.hypot(pt.x-tri.vertices[i].x,pt.y-tri.vertices[i].y)<1e-6);}};
 exact(initial,76);await edit();await pick(2);await g('[data-q3-fixed]').check();await pull(A.x,A.y,A.x-20,A.y+40);await commit();let locked=await src();assert.equal(locked[2].construction.t,A.construction.t);
 await edit();await pick(2);await g('[data-q3-fixed]').uncheck();await pull(A.x,A.y,A.x-20,A.y+40);await commit();let moved=await src();assert.ok(Math.abs(moved[2].construction.t-A.construction.t)>.05);exact(moved,76);
 console.log('Inspector links + radius and unit/scale, Undo/Redo, fixed point and physically dragging on the circle');
 const dl=p.waitForEvent('download');await ms('export').click();const round=JSON.parse(await fs.readFile(await(await dl).path(),'utf8'));round.title+=' · новое открытие';await load('round.qmaterial',JSON.stringify(round));assert.deepEqual(await src(),moved);
 if(process.argv.includes('--stereo')){
  await edit();await pick(1);const grip=g('[data-q3-radius-handle]'),gr=await grip.boundingBox();const px=gr.x+gr.width/2,py=gr.y+gr.height/2;await p.mouse.move(px,py);await p.mouse.down();await p.mouse.move(px+24,py,{steps:8});await p.mouse.up();await commit();const r=await src();assert.ok(r[1].construction.radius>76);exact(r,r[1].construction.radius);
  await load('section.qmaterial',await fs.readFile('demos/scientific03/stereo/20-plane-section.qmaterial','utf8'));await edit();await pick(0);
  assert.equal(await stage.locator('[data-solid-section]').getAttribute('data-solid-section'),'6');
  if(process.env.QO_STEREO_SHOT)await stage.screenshot({path:process.env.QO_STEREO_SHOT});
  const field=key=>g('[data-solid="'+key+'"]'),set=async(k,n)=>{await field(k).fill(n);await field(k).press('Tab');};
  await set('sectionOffset','60');assert.equal(await stage.locator('[data-solid-section]').getAttribute('data-solid-section'),'3');let pts=await stage.locator('[data-solid-section]').getAttribute('points');await set('azimuth','95');assert.notEqual(await stage.locator('[data-solid-section]').getAttribute('points'),pts);await set('sectionOffset','100');assert.equal(await stage.locator('[data-solid-section]').getAttribute('data-solid-section'),'1');
  await commit();assert.equal((await src())[0].solid.sectionOffset,100);
  await load('diag.qmaterial',await fs.readFile('demos/scientific03/stereo/19-space-diagonals.qmaterial','utf8'));await edit();await pick(0);assert.equal(await stage.locator('[data-solid-diagonal]').getAttribute('data-solid-diagonal'),'0:6');assert.match(await d.locator('#qw-visual-properties').textContent(),/Длина диагонали: 7 ед/);
  await field('diagonal').selectOption('1:7');await field('vertexNames').uncheck();await commit();assert.equal((await src())[0].solid.diagonal,'1:7');assert.equal((await src())[0].solid.vertexNames,false);
  console.log('Actual SVG scene paths: cube hexagon → triangle → point, changing camera and body diagonal. Drag radius grip ✓');
 }
 assert.deepEqual(errors,[]);console.log('PASS',html);
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});