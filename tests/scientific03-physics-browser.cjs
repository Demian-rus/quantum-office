/* Run only in fresh browser context with explicit offline artifact and evidence directory. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
(async()=>{
 const html=process.env.QO_TEST_HTML,out=process.env.QO_PHYSICS_OUT;if(!html||!out)throw Error('Set QO_TEST_HTML and QO_PHYSICS_OUT');await fs.mkdir(out,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.QO_BROWSER||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true}),checks=[],errors=[];
 try{const c=await b.newContext({offline:true,viewport:{width:1440,height:950},acceptDownloads:true}),p=await c.newPage();p.setDefaultTimeout(7500);p.on('pageerror',err=>errors.push(String(err)));p.on('dialog',d=>d.accept());await p.goto(pathToFileURL(path.resolve(html)).href);
 await p.locator('.global-bar [data-target="studio"]').click();const fig=p.locator('[data-ms="body"] .ms-diagram-object figure'),props=p.locator('[data-ms="object-properties"]'),dialog=p.locator('dialog').filter({has:p.locator('#qw-visual-stage')});
 const model=()=>p.evaluate(()=>materialSession.doc.blocks[0].items.find(o=>o.kind==='diagram').model);
 async function inspector(){const details=dialog.locator('[data-science-panel]');if(!await details.evaluate(el=>el.open))await details.locator('summary').click();return details;}
 async function open(){await fig.click();await props.locator('[data-science=edit]').click();await inspector();}
 const delta={ball03:['angle',55],slope03:['mu',.7],spring03:['time',.8],lever03:['f2',14],block03:['m1',4],lens03:['u',10],tir03:['angle',30],mixed03:['closed',0]};
 for(const [key,[field,newValue]] of Object.entries(delta)){
  const files=await fs.readdir('demos/scientific03/physics'),name=files.find(f=>f.endsWith('-'+key+'.qmaterial')),content=await fs.readFile(path.join('demos/scientific03/physics',name),'utf8'),doc=JSON.parse(content);
  await p.locator('#material-file').setInputFiles({name,mimeType:'application/json',buffer:Buffer.from(content)});await p.waitForFunction(t=>materialSession.doc?.title===t,doc.title);
  await open();assert.equal(await dialog.locator('#qw-science-kind').inputValue(),key);
  const el=dialog.locator('[data-lab-value][data-lab-key="'+field+'"]'),prior=await el.inputValue();assert.notEqual(prior,String(newValue));
  const svg=dialog.locator('#qw-visual-stage svg'),beforeSVG=await svg.innerHTML();
  if(await el.evaluate(e=>e.tagName==='SELECT'))await el.selectOption(String(newValue));else {await el.fill(String(newValue));await el.press('Tab');}
  const afterSVG=await svg.innerHTML();assert.notEqual(afterSVG,beforeSVG,'Live SVG must change '+key);
  await dialog.locator('#qw-visual-undo').click();await inspector();assert.equal(await el.inputValue(),prior);await dialog.locator('#qw-visual-redo').click();await inspector();assert.equal(await el.inputValue(),String(newValue));
  if(key==='slope03'||key==='mixed03')await dialog.screenshot({path:path.join(out,'live-'+key+'.png')});
  await dialog.locator('[data-qw-action=visual-apply]').click();assert.equal((await model())[0].physicsRecipe.parameters[field],newValue);
  const ev=p.waitForEvent('download');await p.locator('[data-ms=export]').click();const saved=JSON.parse(await fs.readFile(await(await ev).path(),'utf8'));saved.title+=' — повтор';
  await p.locator('#material-file').setInputFiles({name:'roundtrip.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(saved))});await p.waitForFunction(t=>materialSession.doc?.title===t,saved.title);await open();assert.equal(await el.inputValue(),String(newValue));await dialog.locator('[data-qw-action=visual-cancel]').click();
  checks.push(key+': editable import, live SVG change, Undo/Redo, export, reimport and restored parameter');console.log(checks.at(-1));
 }
 // Three extra optics/mechanics studies are available directly from the native recipe menu.
 await open();
 for(const [key,field,next] of [['pend03','time',1],['mirror03','distance',18],['prism03','n',1.8]]){
  await inspector();await dialog.locator('#qw-science-kind').selectOption(key);await dialog.locator('#qw-science-apply').click();await inspector();
  const el=dialog.locator('[data-lab-value][data-lab-key="'+field+'"]'),s=dialog.locator('#qw-visual-stage svg'),old=await s.innerHTML();await el.fill(String(next));await el.press('Tab');assert.notEqual(await s.innerHTML(),old);checks.push(key+': opened directly, live SVG change');
 }
 await inspector();await dialog.locator('#qw-science-kind').selectOption('slope03');await dialog.locator('#qw-science-apply').click();
 const geometry=await dialog.locator('#qw-visual-stage svg').textContent();assert.ok(geometry.includes('mg·sin'));assert.ok(geometry.includes('mg·cos'));checks.push('Both weight projections visibly rendered by native SVG');
 await dialog.screenshot({path:path.join(out,'slope-components.png')});
 await inspector();await dialog.locator('#qw-science-kind').selectOption('mixed03');await dialog.locator('#qw-science-apply').click();
 const dc=dialog.locator('[data-qc3-panel]');
 if(process.env.QO_REQUIRE_DC==='1'||await dc.count()){
  assert.match(await dc.innerText(),/2 А; R: 6 Ом/);
  const objectIndex=async suffix=>p.evaluate(s=>qwScientificConstruction('mixed03').findIndex(o=>o.id.endsWith('-'+s)),suffix);
  async function pick(i){const list=dialog.locator('.qw-objects-section');if(!await list.evaluate(e=>e.open))await list.locator('summary').click();await list.locator('[data-object-select="'+i+'"]').click();}
  await pick(await objectIndex('r1'));const rating=dc.locator('[data-qc3-number]');await rating.fill('14');await rating.press('Tab');assert.match(await dc.innerText(),/0,75 А; R: 16 Ом/);
  await pick(await objectIndex('switch'));await dc.locator('[data-qc3-switch]').click();assert.match(await dc.innerText(),/0,6 А; R: 20 Ом/);
  await pick(await objectIndex('wf'));await dialog.locator('#qw-unlink-wire').click();assert.match(await dc.innerText(),/оба конца проводника/);await dialog.locator('#qw-visual-undo').click();assert.match(await dc.innerText(),/0,6 А; R: 20 Ом/);
  await dialog.locator('[data-qw-action=visual-apply]').click();
  const live=await model();assert.equal(live.find(o=>o.id.endsWith('-r1')).electricValue,14);assert.equal(live.find(o=>o.id.endsWith('-switch')).kind,'switchOpen');checks.push('Native terminal solver: editable R1 4→14, 2→0.75 A, connected switch open to 0.6 A, detached wire invalid, Undo restored topology');
  const files=await fs.readdir('demos/scientific03/physics'),name=files.find(f=>f.includes('18-')),doc=JSON.parse(await fs.readFile(path.join('demos/scientific03/physics',name),'utf8')),m=doc.blocks[0].items[1].model;
  const source=m.find(o=>o.kind==='cell');m.push({kind:'wireOrth',id:'native-short',x:10,y:10,x2:30,y2:10,label:'',links:{start:{id:source.id,port:'L'},end:{id:source.id,port:'R'}},bend:55});doc.title+=' — короткое';
  await p.locator('#material-file').setInputFiles({name:'short.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});await p.waitForFunction(t=>materialSession.doc?.title===t,doc.title);await open();assert.match(await dc.innerText(),/Короткое замыкание/);await dialog.screenshot({path:path.join(out,'short-diagnostic.png')});await dialog.locator('[data-qw-action=visual-cancel]').click();checks.push('Native reopened shorted source: explicit diagnostic, no finite false reading');
 }else await dialog.locator('[data-qw-action=visual-cancel]').click();
 assert.deepEqual(errors,[]);await fs.writeFile(path.join(out,'physics-browser.json'),JSON.stringify({html,checks,errors},null,2));
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});