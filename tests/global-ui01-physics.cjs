/* Synthetic Scientific04 teaching materials. No network, owner storage or visible browser. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto'),{chromium}=require('playwright');
(async()=>{
 const html=process.env.QO_TEST_HTML,out=process.env.QO_PHYSICS_OUT,baseline=process.env.QO_TEST_BASELINE==='1',tag=baseline?'before':'after';assert(html&&out,'QO_TEST_HTML + QO_PHYSICS_OUT required');await fs.mkdir(out,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.QO_BROWSER||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true}),checks=[],errors=[];try{
 const c=await b.newContext({offline:true,viewport:{width:1366,height:768},acceptDownloads:true}),p=await c.newPage();p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.accept());await p.goto(pathToFileURL(path.resolve(html)).href);await p.locator('.global-bar [data-target="studio"]').click();
 const d=p.locator('dialog').filter({has:p.locator('#qw-visual-stage')}),bar=d.locator('[data-time04-transport]'),focus=d.locator('[data-qt04-focus]'),seek=bar.locator('[data-time04-seek]'),q=a=>bar.locator('[data-time04-action="'+a+'"]');
 const keys=baseline?['flight04','interference04','rc04']:['flight04','interference04','rc04','fall04','horizontal04','ramp04','pendulum04','oscillator04','orbit04','wave04'];
 for(const key of keys){
  const photo=['flight04','interference04','rc04'].includes(key),doc=JSON.parse(await fs.readFile('demos/scientific04/physics/'+key+'.qmaterial','utf8'));
  await p.locator('#material-file').setInputFiles({name:'physics.qmaterial',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});await p.waitForFunction(t=>materialSession.doc?.title===t,doc.title);
  await p.locator('[data-ms="body"] .ms-diagram-object figure').click();await p.locator('[data-ms="object-properties"] [data-science=edit]').click();await bar.waitFor({state:'visible'});
  const witness=()=>d.locator('#qw-visual-stage svg').innerHTML(),source=await witness(),check={key,nativeSha256:createHash('sha256').update(source).digest('hex'),initialTime:Number(await seek.inputValue())};
  if(baseline){await p.screenshot({path:path.join(out,'before-'+key+'.png')});}
  else{
   if(photo)await p.screenshot({path:path.join(out,'after-'+key+'-editor.png')});await focus.click();
   assert.equal(await focus.getAttribute('aria-pressed'),'true');assert.equal(await witness(),source,'focus must not regenerate authored drawing');assert(await d.locator('.qt04-model svg g').count()>=3,'native model geometry');if(photo)await p.screenshot({path:path.join(out,'after-'+key+'.png')});
   const pane=d.locator('.qt04-presentation'),bounds=()=>pane.evaluate(p=>Object.fromEntries(['.qt04-model','.qt04-trace','.qt04-readings',...Array.from({length:4},(_,i)=>'.qt04-readings>div:nth-child('+(i+1)+') small')].map(s=>{const r=p.querySelector(s).getBoundingClientRect();return [s,[r.x,r.y,r.width,r.height]];})));
   const initial=await bounds(),end=Number(await seek.getAttribute('max')),set=async f=>seek.evaluate((s,x)=>{s.value=String(x);s.dispatchEvent(new Event('input',{bubbles:true}));s.dispatchEvent(new Event('change',{bubbles:true}));},end*f);
   const v1=await pane.locator('[data-qt04-read]').first().textContent();await set(.013);const v2=await pane.locator('[data-qt04-read]').first().textContent();assert.notEqual(v1,v2,'time numeral changes');
   await set(.74);const after=await bounds();for(const k in initial)for(let i=0;i<4;i++)assert(Math.abs(initial[k][i]-after[k][i])<.6,'layout shifted: '+k);check.maxLayoutDelta=Math.max(...Object.keys(initial).flatMap(k=>initial[k].map((v,i)=>Math.abs(v-after[k][i]))));
   await pane.locator('[data-qt04-channel]').selectOption('1');await p.waitForFunction(()=>document.querySelector('[data-qt04-channel]')?.value==='1');
   const par=pane.locator('[data-qt04-param]').first(),old=Number(await par.inputValue()),min=Number(await par.getAttribute('min')),max=Number(await par.getAttribute('max')),step=Number(await par.getAttribute('step')),val=old+step<=max?old+step:Math.max(min,old-step);await par.fill(String(val));await par.press('Enter');assert.equal(Number(await par.inputValue()),val);
   await q('play').click();await p.waitForFunction(()=>document.querySelector('[data-time04-transport]').dataset.playing==='true');await q('pause').click();await q('stop').click();assert.equal(Number(await seek.inputValue()),0);
   await q('step').click();assert(Math.abs(Number(await seek.inputValue())-.1)<.002);await q('back').click();await set(.41);
   if(photo){await p.screenshot({path:path.join(out,'after-'+key+'-live.png')});}
   if(key==='interference04'){
    await p.setViewportSize({width:800,height:640});const width=await pane.evaluate(x=>[x.scrollWidth,x.clientWidth]);assert(width[0]<=width[1]+1,'narrow overflow');await p.screenshot({path:path.join(out,'after-narrow-'+key+'.png')});await p.setViewportSize({width:1366,height:768});check.narrowWidth=width;
   }
   await focus.click();assert.equal(await focus.getAttribute('aria-pressed'),'false');assert(await d.locator('#qw-visual-stage').isVisible());check.channel=await d.locator('[data-lab-key=plot][data-lab-value]').inputValue();assert.equal(check.channel,'1');
  }
  await d.locator('[data-qw-action=visual-cancel]').click();checks.push(check);console.log(tag,key,'OK');
 }
 assert.deepEqual(errors,[]);await fs.writeFile(path.join(out,tag+'-checks.json'),JSON.stringify({html,sha256:createHash('sha256').update(await fs.readFile(html)).digest('hex'),checks,errors},null,2));await c.close();
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
