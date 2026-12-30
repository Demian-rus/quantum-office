/* Real isolated editor, no live database or desktop session. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
(async()=>{
 const html=process.env.QO_TEST_HTML,out=process.env.QO_PHYSICS_OUT;if(!html||!out)throw Error('Set explicit disposable input HTML and evidence directory');await fs.mkdir(out,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.QO_BROWSER||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true}),checks=[],errors=[];
 try{const c=await b.newContext({offline:true,viewport:{width:1366,height:850},acceptDownloads:true}),p=await c.newPage();p.setDefaultTimeout(7500);p.on('pageerror',err=>{errors.push(String(err));console.error('pageerror',err.message)});p.on('dialog',d=>d.accept());await p.goto(pathToFileURL(path.resolve(html)).href);
 await p.locator('.global-bar [data-target="studio"]').click();const fig=p.locator('[data-ms="body"] .ms-diagram-object figure'),props=p.locator('[data-ms="object-properties"]'),dialog=p.locator('dialog').filter({has:p.locator('#qw-visual-stage')}),svg=dialog.locator('#qw-visual-stage svg'),bar=dialog.locator('[data-time04-transport]'),seek=bar.locator('[data-time04-seek]'),button=a=>bar.locator('[data-time04-action="'+a+'"]'),selector=dialog.locator('#qw-science-kind'),details=dialog.locator('[data-science-panel]');
 async function inspect(){if(!await details.evaluate(e=>e.open))await details.locator('summary').click();}
 async function open(){await fig.click();await props.locator('[data-science=edit]').click();await bar.waitFor({state:'visible'});}
 const time=async()=>Number(await seek.inputValue());
 const importer=async(doc)=>{await p.locator('#material-file').setInputFiles({name:'physics.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});await p.waitForFunction(t=>materialSession.doc?.title===t,doc.title)};
 const material=async(k)=>JSON.parse(await fs.readFile(path.join('demos/scientific04/physics',k+'.qmaterial'),'utf8'));
 for(const key of (process.env.QO_PHYSICS_KEYS||'flight04,fall04,horizontal04,ramp04,pendulum04,oscillator04,orbit04,wave04,interference04,rc04').split(',')){
  const doc=await material(key);await importer(doc);await open();await inspect();assert.equal(await selector.inputValue(),key);const end=Number(await seek.getAttribute('max')),start=await time();assert.ok(start>0&&start<end);
  if(key==='flight04'){
   const measures=await bar.evaluate(async bar=>{const b=a=>bar.querySelector('[data-time04-action="'+a+'"]'),slider=bar.querySelector('[data-time04-seek]'),speed=bar.querySelector('[data-time04-speed]'),result=[];
    for(const n of [.5,2]){b('stop').click();speed.value=String(n);speed.dispatchEvent(new Event('change',{bubbles:true}));const start=performance.now();b('play').click();await new Promise(r=>setTimeout(r,160));const before=performance.now();b('pause').click();result.push({rate:n,measured:Number(slider.value)/((before-start)/1000)});}
    return result;
   });for(const m of measures)assert.ok(Math.abs(m.measured-m.rate)<.09*m.rate,JSON.stringify(m));
   await seek.evaluate((el,v)=>{el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));},end-.03);
   await button('play').click();await p.waitForFunction(()=>document.querySelector('[data-time04-transport]').dataset.playing==='false');assert.ok(Math.abs((await time())-end)<.002);
   await seek.evaluate((el,v)=>{el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));},start);
   checks.push({clockRates:measures,endClamped:true});
  }
  await bar.locator('[data-time04-speed]').selectOption('0.5');await button('play').click();
  await p.waitForFunction(t=>Number(document.querySelector('[data-time04-seek]').value)>t+.035,start);await button('pause').click();const held=await time(),first=await svg.innerHTML();await p.waitForTimeout(100);assert.equal(await time(),held);assert.equal(await svg.innerHTML(),first);
  await button('back').click();assert.ok(Math.abs((await time())-Math.max(0,held-.1))<.002);await button('step').click();assert.ok(Math.abs((await time())-held)<.002||held<.1);
  await button('stop').click();assert.equal(await time(),0);await dialog.locator('#qw-visual-undo').click();assert.ok(await time()>0);await dialog.locator('#qw-visual-redo').click();assert.equal(await time(),0);
  await seek.evaluate((el,target)=>{el.value=String(target);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));},.6*end);
  await inspect();const plot=dialog.locator('[data-lab-key=plot][data-lab-value]');await plot.selectOption('1');await p.waitForFunction(()=>document.querySelector('[data-time04-seek]')?.value>0);await inspect();
  if(key==='interference04'||key==='flight04')console.log('label flags',await svg.locator('[data-label-conflict="true"]').evaluateAll(els=>els.map(e=>({text:e.textContent,outer:e.outerHTML.slice(0,320)}))));
  if(key==='interference04'||key==='flight04')await dialog.screenshot({path:path.join(out,'time-'+key+'.png')});
  await dialog.locator('[data-qw-action=visual-apply]').click();
  const got=await p.evaluate(()=>materialSession.doc.blocks[0].items.find(o=>o.kind==='diagram').model[0].physicsRecipe);assert.equal(got.key,key);assert.ok(Math.abs(got.parameters.phase-.6)<1e-5);assert.equal(got.parameters.plot,1);
  const event=p.waitForEvent('download');await p.locator('[data-ms=export]').click();const round=JSON.parse(await fs.readFile(await(await event).path(),'utf8'));round.title+=' / повтор';await importer(round);await open();assert.ok(Math.abs((await time())/Number(await seek.getAttribute('max'))-.6)<1e-5);await button('reset').click();assert.equal(await time(),0);assert.equal(await bar.locator('[data-time04-speed]').inputValue(),'1');await inspect();assert.equal(await plot.inputValue(),'0');await dialog.locator('[data-qw-action=visual-cancel]').click();checks.push(key+': play/pause, measured time, step both ways, stop, Undo/Redo, physical seek, channels, persisted export/reopen/reset and discard');console.log(checks.at(-1));
 }
 assert.deepEqual(errors,[]);await fs.writeFile(path.join(out,'physics-time-browser.json'),JSON.stringify({html,checks,errors},null,2));await c.close();
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
