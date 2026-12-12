const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
async function run(){
 const out=path.resolve('evidence/science-021');fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch();
 const p=await browser.newPage({offline:true,colorScheme:'light',viewport:{width:1540,height:960}});
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 p.on('dialog',d=>d.accept());p.setDefaultTimeout(5000);
 const l=s=>p.locator(s),click=s=>l(s).click(),stage=l('#qw-visual-stage svg');
 const apply=()=>click('[data-qw-action=visual-apply]'),studio=()=>click('.global-bar [data-target=studio]');
 const select=i=>click('[data-object-select="'+i+'"]'),shot=name=>p.screenshot({path:path.join(out,name+'.png')});
 const set=async(s,v)=>{await l(s).fill(String(v));await l(s).press('Tab')};
 const field=(k,v)=>set('[data-solid='+k+']',v);
 const at=(x,y)=>stage.evaluate((el,[x,y])=>{const q=new DOMPoint(x,y).matrixTransform(el.getScreenCTM());return [q.x,q.y]},[x,y]);
 const drag=async(a,b)=>{await p.mouse.move(...a);await p.mouse.down();await p.mouse.move(...b,{steps:5});await p.mouse.up()};
 const edit=async()=>{await click('[data-bank-live-figure] figure');await click('[data-ill-action=edit]');await stage.waitFor()};
 const count=()=>stage.locator('[data-qw-object]').count();
 const kinds=['solidCube','solidBox','solidPyramid','solidCylinder','solidCone','solidSphere'];
 try{
  await p.goto(pathToFileURL(path.resolve('Quantum-Office.html')).href);await studio();
  const doc=await p.evaluate(()=>{
   const d=materialNew('lecture');d.title='Пространственные фигуры';
   d.blocks=[{...materialBlock(),title:'Многогранники и тела вращения',items:[{
    id:materialId(),kind:'diagram',width:92,align:'center',caption:'',
    model:qwValidateDiagram([{kind:'line',x:10,y:20,x2:70,y2:20,label:''}])
   }]}];return d;
  });
  await l('#material-file').setInputFiles({name:'demo.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
  const fig=l('.ms-diagram-object figure');await fig.dblclick();await select(0);await click('#qw-visual-delete');
  await l('#qw-snap-geometry').uncheck();
  for(const [i,k] of kinds.entries()){
   await click('[data-tool='+k+']');
   const x=88+i%3*172,y=i<3?82:238,r=[73,79,77,72,75,58][i];
   await drag(await at(x-r,y-r),await at(x+r,y+r));assert.equal(await count(),i+1);
  }
  await l('[data-tool=solidCube]').evaluate(el=>el.closest('details').scrollIntoView({block:'center'}));
  await p.mouse.click(...await at(5,160));await shot('all');
  await select(1);await field('length',7);await field('width',4);await field('height',4.5);
  await l('#qw-visual-properties').evaluate(el=>el.scrollTop=0);await shot('settings');
  const edges=()=>stage.locator('[data-qw-object="1"] [stroke-dasharray]').evaluateAll(es=>es.map(e=>e.getAttribute('d')));
  const before=await edges();assert.equal(before.length,3);
  await field('azimuth',-40);await field('elevation',-30);assert.notDeepEqual(await edges(),before);
  await shot('orientation');await click('[data-solid=hidden]');assert.deepEqual(await edges(),[]);
  await click('[data-solid=hidden]');await field('azimuth',28);await field('elevation',20);
  await select(3);await field('radius',2.1);await field('height',4.3);
  await select(4);await field('radius',2.3);await field('height',4.6);
  await select(0);await click('#qw-visual-copy');assert.equal(await count(),7);
  await select(6);await click('[data-style-key=stroke][data-style-color="#2563eb"]');await set('[data-style=width]',3);
  await set('#qw-block-rotation',15);await field('size',100);
  const h=await stage.locator('[data-solid-resize]').boundingBox();
  await drag([h.x+5,h.y+5],[h.x+13,h.y+13]);
  assert.ok(Number(await l('[data-solid=size]').inputValue())>100);
  await click('#qw-visual-delete');assert.equal(await count(),6);
  await click('#qw-visual-undo');assert.equal(await count(),7);await select(6);
  assert.equal(await l('[data-style=width]').inputValue(),'3');assert.equal(await l('#qw-block-rotation').inputValue(),'15');
  await click('#qw-visual-redo');assert.equal(await count(),6);
  await drag(await at(432,238),await at(434,235));await apply();await p.evaluate(()=>materialFlush());
  const read=()=>p.evaluate(()=>materialSession.doc.blocks[0].items[0].model);
  const saved=await read();assert.deepEqual(saved.map(o=>o.kind),kinds);assert.equal(saved[1].solid.length,7);
  assert.ok((saved[5].x+saved[5].x2)/2>433);
  await p.reload();await studio();await click('[data-material-id="'+doc.id+'"]');await fig.dblclick();
  await select(4);assert.equal(await l('[data-solid=radius]').inputValue(),'2.3');await apply();
  assert.deepEqual(await read(),saved);await fig.click();
  for(const format of ['svg','png']){
   await l('.ms-science-actions select').selectOption(format==='png'?'transparent':format);
   const download=p.waitForEvent('download');await click('[data-science=export]');
   await (await download).saveAs(path.join(out,'solids.'+format));
  }
  const svg=fs.readFileSync(path.join(out,'solids.svg'),'utf8');
  assert.match(svg,/background:\s*transparent/);
  const alpha=await p.evaluate(async url=>{
   const im=new Image();im.src=url;await im.decode();const canvas=document.createElement('canvas');
   canvas.width=im.width;canvas.height=im.height;const ctx=canvas.getContext('2d');ctx.drawImage(im,0,0);
   const data=ctx.getImageData(0,0,im.width,im.height).data;
   return [data[3],data.some((a,i)=>i%4===3&&a===255)];
  },'data:image/png;base64,'+fs.readFileSync(path.join(out,'solids.png')).toString('base64'));
  assert.deepEqual(alpha,[0,true]);assert.match(svg,/stroke-dasharray/);assert.doesNotMatch(svg,/<image|data-solid-resize/);
  console.log('Studio edit, reopen, SVG and PNG downloaded');
  await p.evaluate(async diagram=>{
   const r=await qwBankOpen(),task=qwTask('diagram');
   Object.assign(task,{prompt:'Назовите изображённые тела. Какие из них являются многогранниками? Объясните, что обозначают штриховые линии.',figure:'diagram',diagram,position:'below',figureWidthMode:'manual',figureWidth:470});
   await r.createTask({id:'solids',subject:'math',grade:'10',topic:'Стереометрия',task});route('bank');
  },saved);
  await click('[data-bank-edit=solids]');await edit();await select(2);await field('height',5.5);await apply();
  await click('[data-qw-action=bank-edit-save]');await l('[data-bank-edit=solids]').waitFor();
  await p.reload();await p.evaluate(()=>route('bank'));
  const bank=()=>p.evaluate(async()=>(await (await qwBankOpen()).getTask('solids')).task.diagram);
  const original=await bank();assert.equal(original[2].solid.height,5.5);
  await p.evaluate(async()=>{
   const r=await qwBankOpen(),record=await r.getTask('solids'),file=await r.exportBank();
   const invalid=structuredClone(file);invalid.items[0].task.diagram[0].solid.elevation=200;
   invalid.checksum=bankHash(JSON.stringify(invalid.items));
   await r.deleteTask(record.id,record.revision);
   let rejected=false;try{await r.importBank(invalid)}catch{rejected=true}
   if(!rejected||(await r.exportBank()).items.length)throw Error('Damaged projection accepted');
   await r.importBank(JSON.parse(JSON.stringify(file)));route('bank');
  });
  assert.deepEqual(await bank(),original);
  await click('[data-bank-add=solids]');await p.waitForFunction(()=>qwDoc.tasks.at(-1)?.source?.id==='solids');
  assert.deepEqual(await p.evaluate(()=>qwValidate(JSON.parse(JSON.stringify(qwDoc))).tasks.at(-1).diagram),original);
  await edit();await select(0);await field('azimuth',31);await apply();
  await p.waitForFunction(()=>qwDoc.tasks.at(-1).diagram[0].solid.azimuth===31);
  assert.deepEqual(await bank(),original);
  const paper=await browser.newPage({offline:true});
  for(const orientation of ['portrait','landscape']){
   const html=await p.evaluate(orientation=>qwPrintDocumentHTML({...qwDoc,layout:'booklet',printSettings:{...qwPrintSettings(),profile:'exam',orientation}},false,{format:'booklet'}),orientation);
   await paper.setContent(html);await paper.evaluate(()=>window.qwPrintReady);
   assert.equal(await paper.evaluate(()=>window.__qwPrintError||''),'');
   assert.ok(await paper.locator('figure svg path[stroke-dasharray]').count()>=10);
   await paper.pdf({preferCSSPageSize:true,printBackground:true,path:path.join(out,orientation+'.pdf')});
  }
  assert.deepEqual(errors,[]);console.log('PASS bank reopen, independent builder edit, both print layouts');
 }catch(e){await shot('debug');throw e}finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
